import secrets
from datetime import datetime
import httpx
from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel, Field
from pymongo.errors import DuplicateKeyError
from app.core.config import get_settings
from app.core.security import current_user
from app.database import mongo
from app.services import dashboard

router=APIRouter(tags=["notifications"])
class Device(BaseModel):
    token:str=Field(pattern=r"^Expo(nent)?PushToken\[.+\]$",max_length=200)
class Prefs(BaseModel):
    daily_enabled:bool=True
    daily_time:str=Field("09:00",pattern=r"^([01]\d|2[0-3]):[0-5]\d$")

@router.post("/devices",status_code=204)
async def register(body:Device,user:dict=Depends(current_user)):
    await mongo.get_db()["users"].update_one({"_id":user["_id"]},{"$addToSet":{"push_tokens":body.token}})

@router.get("/notifications")
async def overview(user:dict=Depends(current_user)):
    rows=await mongo.get_db()["notifications"].find({"user_id":user["_id"]}).sort("created_at",-1).limit(30).to_list()
    return {"prefs":Prefs(**user.get("prefs",{})),"history":[{"id":str(x["_id"]),"body":x["body"],"created_at":x["created_at"]} for x in rows]}

@router.put("/notifications/prefs",status_code=204)
async def save_prefs(body:Prefs,user:dict=Depends(current_user)):
    await mongo.get_db()["users"].update_one({"_id":user["_id"]},{"$set":{"prefs":body.model_dump()}})

@router.post("/jobs/daily-summary")
async def daily_summary(x_cron_secret:str=Header(default="")):
    secret=get_settings().cron_secret.get_secret_value()
    if not secret or not secrets.compare_digest(x_cron_secret,secret): raise HTTPException(401,"Not allowed")
    db=mongo.get_db(); local=datetime.now(dashboard.IST)
    users=await db["users"].find({"push_tokens":{"$exists":True,"$ne":[]}}).to_list()
    sent=0; skipped=0
    for user in users:
        prefs=Prefs(**user.get("prefs",{}))
        if not prefs.daily_enabled or f"{local:%H:%M}"<prefs.daily_time:
            skipped+=1;continue
        key=f"daily-{local:%Y-%m-%d}-{user['_id']}"
        try:
            await db["notifications"].insert_one({"_id":key,"user_id":user["_id"],"body":"Daily shop summary is ready.","created_at":local})
        except DuplicateKeyError:
            skipped+=1;continue
        data=await dashboard.build("today",None,None); summary=data["summary"]; priorities=data["priorities"]
        body=(f"Due today: {summary['due_today']}\nReady: {summary['ready_orders']}\nIn production: {summary['in_production']}\n"
              f"Overdue: {summary['overdue']}\nAt stitching: {priorities['at_stitching']['count']}\n"
              f"Pending payments: ₹{data['money']['pending_paise']/100:,.0f}")
        await db["notifications"].update_one({"_id":key},{"$set":{"body":body}})
        tokens=user.get("push_tokens",[])
        try:
            async with httpx.AsyncClient(timeout=20) as client:
                for offset in range(0,len(tokens),100):
                    batch=tokens[offset:offset+100]
                    response=await client.post("https://exp.host/--/api/v2/push/send",json=[{"to":t,"title":"Sri Vrindavan Daily Report","body":body,"channelId":"default"} for t in batch])
                    response.raise_for_status(); tickets=response.json().get("data",[])
                    dead=[t for t,ticket in zip(batch,tickets) if ticket.get("details",{}).get("error")=="DeviceNotRegistered"]
                    if dead: await db["users"].update_one({"_id":user["_id"]},{"$pullAll":{"push_tokens":dead}})
                    if any(ticket.get("status")=="ok" for ticket in tickets): sent+=1
        except httpx.HTTPError:
            # Leave history for diagnosis; next scheduler run will not duplicate-send automatically.
            await db["notifications"].update_one({"_id":key},{"$set":{"delivery_error":"Expo request failed"}})
    return {"sent_users":sent,"skipped_users":skipped}
