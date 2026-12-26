
"""Instagram Studio: content drafts, owner approval and optional Meta publishing."""

import json
import re
from datetime import datetime, timezone

import httpx
from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field, HttpUrl

from app.core.config import get_settings
from app.core.security import current_user
from app.database import mongo


router = APIRouter(
    prefix="/studio",
    tags=["instagram-studio"],
    dependencies=[Depends(current_user)],
)


def _now():
    return datetime.now(timezone.utc)


def _id(value: str) -> ObjectId:
    if not ObjectId.is_valid(value):
        raise HTTPException(404, "Studio draft not found")
    return ObjectId(value)


def _serialize(value):
    """Convert MongoDB values into JSON-safe values."""
    if isinstance(value, ObjectId):
        return str(value)

    if isinstance(value, dict):
        return {
            key: _serialize(item)
            for key, item in value.items()
        }

    if isinstance(value, list):
        return [_serialize(item) for item in value]

    return value


def _out(doc):
    """Return a JSON-safe draft without exposing its owner_id."""
    result = _serialize(doc)
    result["id"] = str(result.pop("_id"))
    result.pop("owner_id", None)
    return result


def _is_owner(user: dict) -> bool:
    return user.get("role") == "owner"


class GenerateIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    product_name: str = Field(min_length=2, max_length=120)
    details: str = Field(default="", max_length=1500)
    tone: str = Field(
        default="elegant",
        pattern="^(elegant|festive|minimal|promotional)$",
    )
    language: str = Field(default="English", max_length=30)
    image_urls: list[HttpUrl] = Field(default_factory=list, max_length=10)


class DraftUpdate(BaseModel):
    caption: str = Field(min_length=1, max_length=2200)
    hashtags: list[str] = Field(default_factory=list, max_length=30)
    image_urls: list[HttpUrl] = Field(default_factory=list, max_length=10)
    post_type: str = Field(default="IMAGE", pattern="^(IMAGE|CAROUSEL)$")


async def _gemini(prompt: str) -> dict:
    settings = get_settings()
    key = settings.gemini_api_key.get_secret_value()

    if not key:
        raise HTTPException(503, "Gemini is not configured")

    url = (
        "https://generativelanguage.googleapis.com/v1beta/models/"
        f"{settings.gemini_model}:generateContent"
    )

    try:
        async with httpx.AsyncClient(timeout=45) as client:
            response = await client.post(
                url,
                json={
                    "contents": [{"parts": [{"text": prompt}]}],
                    "generationConfig": {
                        "responseMimeType": "application/json",
                        "temperature": 0.6,
                    },
                },
                headers={"x-goog-api-key": key},
            )

        if response.status_code in (401, 403):
            raise HTTPException(
                502,
                "Gemini credentials or permissions are invalid",
            )

        if response.status_code == 429:
            raise HTTPException(
                503,
                "Gemini quota reached; try later",
            )

        response.raise_for_status()
        data = response.json()
        raw = data["candidates"][0]["content"]["parts"][0]["text"]
        result = json.loads(raw)

        if (
            not isinstance(result, dict)
            or not isinstance(result.get("caption"), str)
            or not isinstance(result.get("hashtags"), list)
        ):
            raise ValueError("Invalid Gemini response")

        return result

    except HTTPException:
        raise
    except (
        httpx.HTTPError,
        KeyError,
        IndexError,
        ValueError,
        TypeError,
    ) as exc:
        raise HTTPException(
            502,
            "Could not generate Instagram content",
        ) from exc


@router.post("/generate", status_code=201)
async def generate(
    body: GenerateIn,
    user: dict = Depends(current_user),
):
    prompt = (
        "Create Instagram marketing content for an Indian tailoring/fabric shop. "
        "Return JSON only: {caption:string, hashtags:string[], story_text:string}. "
        "Do not invent discounts, prices, fabric claims, stock or guarantees. "
        "Use only supplied facts. Keep hashtags relevant. "
        f"Language: {body.language}. "
        f"Tone: {body.tone}. "
        f"Product: {body.product_name}. "
        f"Details: {body.details}"
    )

    generated = await _gemini(prompt)

    now = _now()

    doc = {
        "owner_id": user["_id"],
        "product_name": body.product_name,
        "details": body.details,
        "caption": generated["caption"][:2200],
        "hashtags": [
            re.sub(
                r"[^A-Za-z0-9_]",
                "",
                str(tag).lstrip("#"),
            )
            for tag in generated["hashtags"][:30]
        ],
        "story_text": str(generated.get("story_text", ""))[:500],
        "image_urls": [str(url) for url in body.image_urls],
        "post_type": "IMAGE",
        "status": "DRAFT",
        "approved_at": None,
        "published_at": None,
        "created_at": now,
        "updated_at": now,
    }

    result = await mongo.get_db()["studio_drafts"].insert_one(doc)
    doc["_id"] = result.inserted_id

    return _out(doc)


@router.get("/drafts")
async def drafts(user: dict = Depends(current_user)):
    db = mongo.get_db()["studio_drafts"]

    # Owner sees every user's drafts.
    # Other roles see only their own drafts.
    query = (
        {}
        if _is_owner(user)
        else {"owner_id": user["_id"]}
    )

    rows = await (
        db.find(query)
        .sort("created_at", -1)
        .limit(100)
        .to_list()
    )

    return {"items": [_out(doc) for doc in rows]}


@router.patch("/drafts/{draft_id}")
async def update_draft(
    draft_id: str,
    body: DraftUpdate,
    user: dict = Depends(current_user),
):
    db = mongo.get_db()["studio_drafts"]

    doc = await db.find_one_and_update(
        {
            "_id": _id(draft_id),
            "owner_id": user["_id"],
            "status": "DRAFT",
        },
        {
            "$set": {
                **body.model_dump(mode="json"),
                "updated_at": _now(),
            }
        },
        return_document=True,
    )

    if not doc:
        raise HTTPException(
            404,
            "Draft not found or no longer editable",
        )

    return _out(doc)


@router.post("/drafts/{draft_id}/approve")
async def approve(
    draft_id: str,
    user: dict = Depends(current_user),
):
    if not _is_owner(user):
        raise HTTPException(
            403,
            "Only the owner can approve drafts",
        )

    db = mongo.get_db()["studio_drafts"]

    doc = await db.find_one_and_update(
        {
            "_id": _id(draft_id),
            "status": "DRAFT",
        },
        {
            "$set": {
                "status": "APPROVED",
                "approved_at": _now(),
                "updated_at": _now(),
                "approved_by": user["_id"],
            }
        },
        return_document=True,
    )

    if not doc:
        raise HTTPException(
            409,
            "Draft cannot be approved",
        )

    return _out(doc)


@router.post("/drafts/{draft_id}/reject")
async def reject(
    draft_id: str,
    user: dict = Depends(current_user),
):
    if not _is_owner(user):
        raise HTTPException(
            403,
            "Only the owner can reject drafts",
        )

    db = mongo.get_db()["studio_drafts"]

    doc = await db.find_one_and_update(
        {
            "_id": _id(draft_id),
            "status": "DRAFT",
        },
        {
            "$set": {
                "status": "REJECTED",
                "updated_at": _now(),
                "rejected_by": user["_id"],
            }
        },
        return_document=True,
    )

    if not doc:
        raise HTTPException(
            409,
            "Draft cannot be rejected",
        )

    return _out(doc)


@router.post("/drafts/{draft_id}/publish")
async def publish(
    draft_id: str,
    user: dict = Depends(current_user),
):
    settings = get_settings()
    db = mongo.get_db()["studio_drafts"]

    query = {"_id": _id(draft_id)}

    # Non-owner users can publish only their own approved drafts.
    if not _is_owner(user):
        query["owner_id"] = user["_id"]

    doc = await db.find_one(query)

    if not doc:
        raise HTTPException(404, "Draft not found")

    if doc.get("status") != "APPROVED":
        raise HTTPException(
            409,
            "Owner approval is required before publishing",
        )

    if (
        not settings.instagram_user_id
        or not settings.instagram_access_token.get_secret_value()
    ):
        raise HTTPException(
            503,
            "Instagram publishing is not configured. "
            "Connect the professional Instagram account first.",
        )

    urls = doc.get("image_urls", [])

    if not urls or any(not url.startswith("https://") for url in urls):
        raise HTTPException(
            422,
            "Publishing requires publicly accessible HTTPS image URLs",
        )

    claimed = await db.find_one_and_update(
        {
            "_id": doc["_id"],
            "status": "APPROVED",
        },
        {
            "$set": {
                "status": "PUBLISHING",
                "updated_at": _now(),
            }
        },
    )

    if not claimed:
        raise HTTPException(
            409,
            "This draft is already being published or is no longer approved",
        )

    base = (
        f"https://graph.facebook.com/"
        f"{settings.instagram_graph_version}/"
        f"{settings.instagram_user_id}"
    )

    token = settings.instagram_access_token.get_secret_value()

    caption = doc["caption"] + (
        "\n\n" + " ".join(
            "#" + tag for tag in doc.get("hashtags", [])
        )
        if doc.get("hashtags")
        else ""
    )

    try:
        async with httpx.AsyncClient(timeout=45) as client:
            if len(urls) == 1:
                response = await client.post(
                    f"{base}/media",
                    data={
                        "image_url": urls[0],
                        "caption": caption,
                        "access_token": token,
                    },
                )
                response.raise_for_status()
                creation_id = response.json()["id"]

            else:
                children = []

                for url in urls:
                    response = await client.post(
                        f"{base}/media",
                        data={
                            "image_url": url,
                            "is_carousel_item": "true",
                            "access_token": token,
                        },
                    )
                    response.raise_for_status()
                    children.append(response.json()["id"])

                response = await client.post(
                    f"{base}/media",
                    data={
                        "media_type": "CAROUSEL",
                        "children": ",".join(children),
                        "caption": caption,
                        "access_token": token,
                    },
                )
                response.raise_for_status()
                creation_id = response.json()["id"]

            response = await client.post(
                f"{base}/media_publish",
                data={
                    "creation_id": creation_id,
                    "access_token": token,
                },
            )
            response.raise_for_status()
            published = response.json()

        await db.update_one(
            {
                "_id": doc["_id"],
                "status": "PUBLISHING",
            },
            {
                "$set": {
                    "status": "PUBLISHED",
                    "published_at": _now(),
                    "meta_media_id": published.get("id"),
                    "updated_at": _now(),
                }
            },
        )

        return {
            "status": "PUBLISHED",
            "media_id": published.get("id"),
        }

    except Exception as exc:
        await db.update_one(
            {
                "_id": doc["_id"],
                "status": "PUBLISHING",
            },
            {
                "$set": {
                    "status": "APPROVED",
                    "updated_at": _now(),
                }
            },
        )

        raise HTTPException(
            502,
            "Instagram publishing failed. "
            "Check Meta permissions, token and media URL.",
        ) from exc
