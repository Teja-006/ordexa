"""Instagram Studio: content drafts, owner approval and optional Meta publishing."""
import re
from datetime import datetime, timezone
from urllib.parse import urlencode
import httpx
from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field, HttpUrl
from app.core.config import get_settings
from app.core.security import current_user
from app.database import mongo

router = APIRouter(prefix="/studio", tags=["instagram-studio"], dependencies=[Depends(current_user)])

def _now(): return datetime.now(timezone.utc)
def _id(value: str) -> ObjectId:
    if not ObjectId.is_valid(value): raise HTTPException(404, "Studio draft not found")
    return ObjectId(value)
def _out(doc):
    doc["id"] = str(doc.pop("_id"))
    doc.pop("owner_id", None)
    return doc

class GenerateIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    product_name: str = Field(min_length=2, max_length=120)
    details: str = Field(default="", max_length=1500)
    tone: str = Field(default="elegant", pattern="^(elegant|festive|minimal|promotional)$")
    language: str = Field(default="English", max_length=30)
    image_urls: list[HttpUrl] = Field(default_factory=list, max_length=10)

class DraftUpdate(BaseModel):
    caption: str = Field(min_length=1, max_length=2200)
    hashtags: list[str] = Field(default_factory=list, max_length=30)
    image_urls: list[HttpUrl] = Field(default_factory=list, max_length=10)
    post_type: str = Field(default="IMAGE", pattern="^(IMAGE|CAROUSEL)$")

async def _gemini(prompt: str) -> dict:
    s=get_settings(); key=s.gemini_api_key.get_secret_value()
    if not key: raise HTTPException(503,"Gemini is not configured")
    url=f"https://generativelanguage.googleapis.com/v1beta/models/{s.gemini_model}:generateContent"
    try:
        async with httpx.AsyncClient(timeout=45) as client:
            r=await client.post(url,json={"contents":[{"parts":[{"text":prompt}]}],"generationConfig":{"responseMimeType":"application/json","temperature":0.6}},headers={"x-goog-api-key":key})
        if r.status_code in (401,403): raise HTTPException(502,"Gemini credentials or permissions are invalid")
        if r.status_code==429: raise HTTPException(503,"Gemini quota reached; try later")
        r.raise_for_status(); data=r.json(); raw=data["candidates"][0]["content"]["parts"][0]["text"]
        import json
        result=json.loads(raw)
        if not isinstance(result,dict) or not isinstance(result.get("caption"),str) or not isinstance(result.get("hashtags"),list): raise ValueError()
        return result
    except HTTPException: raise
    except (httpx.HTTPError,KeyError,IndexError,ValueError,TypeError) as e: raise HTTPException(502,"Could not generate Instagram content") from e

@router.post("/generate",status_code=201)
async def generate(body: GenerateIn,user:dict=Depends(current_user)):
    prompt=("Create Instagram marketing content for an Indian tailoring/fabric shop. Return JSON only: {caption:string, hashtags:string[], story_text:string}. "
            "Do not invent discounts, prices, fabric claims, stock or guarantees. Use only supplied facts. Keep hashtags relevant. "
            f"Language: {body.language}. Tone: {body.tone}. Product: {body.product_name}. Details: {body.details}")
    generated=await _gemini(prompt)
    doc={"owner_id":user["_id"],"product_name":body.product_name,"details":body.details,
         "caption":generated["caption"][:2200],"hashtags":[re.sub(r"[^A-Za-z0-9_]","",str(x).lstrip("#")) for x in generated["hashtags"][:30]],
         "story_text":str(generated.get("story_text",""))[:500],"image_urls":[str(x) for x in body.image_urls],
         "post_type":"IMAGE","status":"DRAFT","approved_at":None,"published_at":None,"created_at":_now(),"updated_at":_now()}
    result=await mongo.get_db()["studio_drafts"].insert_one(doc);doc["_id"]=result.inserted_id
    return _out(doc)

@router.get("/drafts")
async def drafts(user:dict=Depends(current_user)):
    rows=await mongo.get_db()["studio_drafts"].find({"owner_id":user["_id"]}).sort("created_at",-1).limit(100).to_list()
    return {"items":[_out(x) for x in rows]}

@router.patch("/drafts/{draft_id}")
async def update_draft(draft_id:str,body:DraftUpdate,user:dict=Depends(current_user)):
    oid=_id(draft_id); db=mongo.get_db()["studio_drafts"]
    doc=await db.find_one_and_update({"_id":oid,"owner_id":user["_id"],"status":"DRAFT"},
        {"$set":{**body.model_dump(mode="json"),"updated_at":_now()}},return_document=True)
    if not doc: raise HTTPException(404,"Draft not found or no longer editable")
    return _out(doc)

@router.post("/drafts/{draft_id}/approve")
async def approve(draft_id:str,user:dict=Depends(current_user)):
    db=mongo.get_db()["studio_drafts"]
    doc=await db.find_one_and_update({"_id":_id(draft_id),"owner_id":user["_id"],"status":"DRAFT"},
        {"$set":{"status":"APPROVED","approved_at":_now(),"updated_at":_now()}},return_document=True)
    if not doc: raise HTTPException(409,"Draft cannot be approved")
    return _out(doc)

@router.post("/drafts/{draft_id}/publish")
async def publish(draft_id:str,user:dict=Depends(current_user)):
    s=get_settings(); db=mongo.get_db()["studio_drafts"]
    doc=await db.find_one({"_id":_id(draft_id),"owner_id":user["_id"]})
    if not doc: raise HTTPException(404,"Draft not found")
    if doc.get("status")!="APPROVED": raise HTTPException(409,"Owner approval is required before publishing")
    if not s.instagram_user_id or not s.instagram_access_token.get_secret_value():
        raise HTTPException(503,"Instagram publishing is not configured. Connect the professional Instagram account first.")
    urls=doc.get("image_urls",[])
    if not urls or any(not u.startswith("https://") for u in urls): raise HTTPException(422,"Publishing requires publicly accessible HTTPS image URLs")
    claimed=await db.find_one_and_update({"_id":doc["_id"],"owner_id":user["_id"],"status":"APPROVED"},{"$set":{"status":"PUBLISHING","updated_at":_now()}})
    if not claimed: raise HTTPException(409,"This draft is already being published or is no longer approved")
    base=f"https://graph.facebook.com/{s.instagram_graph_version}/{s.instagram_user_id}"
    token=s.instagram_access_token.get_secret_value()
    caption=doc["caption"] + ("\n\n" + " ".join("#"+h for h in doc.get("hashtags",[])) if doc.get("hashtags") else "")
    try:
        async with httpx.AsyncClient(timeout=45) as client:
            if len(urls)==1:
                r=await client.post(f"{base}/media",data={"image_url":urls[0],"caption":caption,"access_token":token})
                r.raise_for_status(); creation=r.json()["id"]
            else:
                children=[]
                for url in urls:
                    r=await client.post(f"{base}/media",data={"image_url":url,"is_carousel_item":"true","access_token":token});r.raise_for_status();children.append(r.json()["id"])
                r=await client.post(f"{base}/media",data={"media_type":"CAROUSEL","children":",".join(children),"caption":caption,"access_token":token});r.raise_for_status();creation=r.json()["id"]
            r=await client.post(f"{base}/media_publish",data={"creation_id":creation,"access_token":token});r.raise_for_status();published=r.json()
        await db.update_one({"_id":doc["_id"],"status":"APPROVED"},{"$set":{"status":"PUBLISHED","published_at":_now(),"meta_media_id":published.get("id"),"updated_at":_now()}})
        return {"status":"PUBLISHED","media_id":published.get("id")}
    except Exception as e:
        await db.update_one({"_id":doc["_id"],"status":"PUBLISHING"},{"$set":{"status":"APPROVED","updated_at":_now()}})
        raise HTTPException(502,"Instagram publishing failed. Check Meta permissions, token and media URL.") from e
