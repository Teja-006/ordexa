
"""Instagram Studio: content drafts, owner approval and optional Meta publishing."""

import json
import re
from datetime import datetime, timezone
from secrets import compare_digest

import httpx
from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, Header
from pydantic import BaseModel, ConfigDict, Field, HttpUrl
from pydantic import field_validator

from app.core.config import get_settings
from app.core.security import current_user
from app.database import mongo

import time

import cloudinary.utils


router = APIRouter(
    prefix="/studio",
    tags=["instagram-studio"],
    dependencies=[Depends(current_user)],
)

# This router is intentionally separate: external cron services must not
# need a mobile-user JWT. It is protected by CRON_SECRET instead.
scheduler_router = APIRouter(
    prefix="/studio/scheduler",
    tags=["instagram-studio-scheduler"],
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


def _out(doc, user=None):
    """Return a JSON-safe draft without exposing database user identifiers."""
    result = _serialize(doc)
    result["id"] = str(result.pop("_id"))
    result.pop("owner_id", None)
    if user is not None:
        result["is_mine"] = doc.get("owner_id") == user.get("_id")
    return result


def _can_manage_post(doc: dict, user: dict) -> bool:
    return _is_owner(user) or doc.get("owner_id") == user.get("_id")


def _parse_schedule(value: datetime) -> datetime:
    if value.tzinfo is None:
        raise HTTPException(422, "scheduled_at must include a timezone")
    result = value.astimezone(timezone.utc)
    if result <= _now():
        raise HTTPException(422, "Schedule time must be in the future")
    return result


class ScheduleIn(BaseModel):
    scheduled_at: datetime

    @field_validator("scheduled_at")
    @classmethod
    def require_timezone(cls, value):
        if value.tzinfo is None:
            raise ValueError("scheduled_at must include a timezone")
        return value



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
    image_public_ids: list[str] = Field(default_factory=list, max_length=10)


class DraftUpdate(BaseModel):
    caption: str = Field(min_length=1, max_length=2200)
    hashtags: list[str] = Field(default_factory=list, max_length=30)
    image_urls: list[HttpUrl] = Field(default_factory=list, max_length=10)
    image_public_ids: list[str] = Field(default_factory=list, max_length=10)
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
        "image_public_ids": body.image_public_ids,
        "post_type": "CAROUSEL" if len(body.image_urls) > 1 else "IMAGE",
        "status": "DRAFT",
        "approved_at": None,
        "published_at": None,
        "scheduled_at": None,
        "scheduled_by": None,
        "schedule_updated_at": None,
        "last_publish_error": None,
        "created_at": now,
        "updated_at": now,
    }

    result = await mongo.get_db()["studio_drafts"].insert_one(doc)
    doc["_id"] = result.inserted_id

    return _out(doc, user)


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

    return {"items": [_out(doc, user) for doc in rows]}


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

    return _out(doc, user)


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

    return _out(doc, user)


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

    return _out(doc, user)


async def _publish_claimed(db, doc: dict) -> dict:
    """Publish a document already atomically moved to PUBLISHING."""
    settings = get_settings()
    if not settings.instagram_user_id or not settings.instagram_access_token.get_secret_value():
        await db.update_one(
            {"_id": doc["_id"], "status": "PUBLISHING"},
            {
                "$set": {
                    "status": "APPROVED",
                    "last_publish_error": "Instagram publishing is not configured",
                    "updated_at": _now(),
                },
                "$unset": {"scheduled_at": ""},
            },
        )
        raise HTTPException(503, "Instagram publishing is not configured")
    urls = doc.get("image_urls", [])
    if not urls or any(not str(url).startswith("https://") for url in urls):
        await db.update_one(
            {"_id": doc["_id"], "status": "PUBLISHING"},
            {"$set": {"status": "APPROVED", "last_publish_error": "Public HTTPS image URLs are required", "updated_at": _now()}, "$unset": {"scheduled_at": ""}},
        )
        raise HTTPException(422, "Publishing requires publicly accessible HTTPS image URLs")

    base = f"https://graph.facebook.com/{settings.instagram_graph_version}/{settings.instagram_user_id}"
    token = settings.instagram_access_token.get_secret_value()
    caption = doc["caption"] + (
        "\\n\\n" + " ".join("#" + tag for tag in doc.get("hashtags", []))
        if doc.get("hashtags") else ""
    )

    try:
        async with httpx.AsyncClient(timeout=45) as client:
            if len(urls) == 1:
                response = await client.post(
                    f"{base}/media",
                    data={"image_url": urls[0], "caption": caption, "access_token": token},
                )
                response.raise_for_status()
                creation_id = response.json()["id"]
            else:
                children = []
                for url in urls:
                    response = await client.post(
                        f"{base}/media",
                        data={"image_url": url, "is_carousel_item": "true", "access_token": token},
                    )
                    response.raise_for_status()
                    children.append(response.json()["id"])
                response = await client.post(
                    f"{base}/media",
                    data={"media_type": "CAROUSEL", "children": ",".join(children), "caption": caption, "access_token": token},
                )
                response.raise_for_status()
                creation_id = response.json()["id"]

            response = await client.post(
                f"{base}/media_publish",
                data={"creation_id": creation_id, "access_token": token},
            )
            response.raise_for_status()
            published = response.json()

        await db.update_one(
            {"_id": doc["_id"], "status": "PUBLISHING"},
            {"$set": {
                "status": "PUBLISHED",
                "published_at": _now(),
                "meta_media_id": published.get("id"),
                "updated_at": _now(),
                "last_publish_error": None,
            }, "$unset": {"scheduled_at": ""}},
        )
        return {"status": "PUBLISHED", "media_id": published.get("id")}
    except HTTPException:
        raise
    except Exception as exc:
        # Return to APPROVED so a user can retry; don't let the cron job
        # repeatedly retry a failed item every minute.
        await db.update_one(
            {"_id": doc["_id"], "status": "PUBLISHING"},
            {"$set": {
                "status": "APPROVED",
                "last_publish_error": "Instagram publishing failed. Check Meta permissions, token and media URL.",
                "updated_at": _now(),
            }, "$unset": {"scheduled_at": ""}},
        )
        raise HTTPException(
            502,
            "Instagram publishing failed. Check Meta permissions, token and media URL.",
        ) from exc


@router.post("/drafts/{draft_id}/publish")
async def publish(draft_id: str, user: dict = Depends(current_user)):
    settings = get_settings()
    db = mongo.get_db()["studio_drafts"]
    query = {"_id": _id(draft_id)}
    if not _is_owner(user):
        query["owner_id"] = user["_id"]
    doc = await db.find_one(query)
    if not doc:
        raise HTTPException(404, "Draft not found")
    if doc.get("status") not in ("APPROVED", "SCHEDULED"):
        raise HTTPException(409, "Owner approval is required before publishing")
    if not settings.instagram_user_id or not settings.instagram_access_token.get_secret_value():
        raise HTTPException(503, "Instagram publishing is not configured. Connect the professional Instagram account first.")

    claimed = await db.find_one_and_update(
        {"_id": doc["_id"], "status": doc["status"]},
        {"$set": {"status": "PUBLISHING", "updated_at": _now()}},
        return_document=True,
    )
    if not claimed:
        raise HTTPException(409, "This post is already being published or its status changed")
    return await _publish_claimed(db, claimed)


@router.post("/drafts/{draft_id}/schedule")
async def schedule_draft(
    draft_id: str,
    body: ScheduleIn,
    user: dict = Depends(current_user),
):
    db = mongo.get_db()["studio_drafts"]
    query = {"_id": _id(draft_id)}
    if not _is_owner(user):
        query["owner_id"] = user["_id"]
    doc = await db.find_one(query)
    if not doc:
        raise HTTPException(404, "Draft not found")
    if doc.get("status") not in ("APPROVED", "SCHEDULED"):
        raise HTTPException(409, "Only owner-approved posts can be scheduled")

    scheduled_at = _parse_schedule(body.scheduled_at)
    updated = await db.find_one_and_update(
        {"_id": doc["_id"], "status": doc["status"]},
        {"$set": {
            "status": "SCHEDULED",
            "scheduled_at": scheduled_at,
            "scheduled_by": user["_id"],
            "schedule_updated_at": _now(),
            "updated_at": _now(),
            "last_publish_error": None,
        }},
        return_document=True,
    )
    if not updated:
        raise HTTPException(409, "Post status changed. Refresh and try again.")
    return _out(updated, user)


@router.post("/drafts/{draft_id}/cancel-schedule")
async def cancel_schedule(draft_id: str, user: dict = Depends(current_user)):
    db = mongo.get_db()["studio_drafts"]
    query = {"_id": _id(draft_id), "status": "SCHEDULED"}
    if not _is_owner(user):
        query["owner_id"] = user["_id"]
    updated = await db.find_one_and_update(
        query,
        {"$set": {"status": "APPROVED", "updated_at": _now()}, "$unset": {"scheduled_at": "", "scheduled_by": ""}},
        return_document=True,
    )
    if not updated:
        raise HTTPException(409, "Scheduled post not found or no longer scheduled")
    return _out(updated, user)


@router.get("/instagram/status")
async def instagram_status(user: dict = Depends(current_user)):
    settings = get_settings()
    token = settings.instagram_access_token.get_secret_value()
    if not settings.instagram_user_id or not token:
        return {"connected": False, "username": None, "message": "Instagram credentials are not configured"}
    try:
        async with httpx.AsyncClient(timeout=12) as client:
            response = await client.get(
                f"https://graph.facebook.com/{settings.instagram_graph_version}/{settings.instagram_user_id}",
                params={"fields": "id,username", "access_token": token},
            )
            response.raise_for_status()
            data = response.json()
        return {"connected": True, "username": data.get("username"), "message": "Instagram account connected"}
    except Exception:
        return {"connected": False, "username": None, "message": "Instagram credentials could not be verified. Check token, account ID and Meta permissions."}


@scheduler_router.post("/run-due")
async def run_due_posts(x_cron_secret: str | None = Header(default=None, alias="X-Cron-Secret")):
    settings = get_settings()
    expected = settings.cron_secret.get_secret_value()
    if not expected or not x_cron_secret or not compare_digest(x_cron_secret, expected):
        raise HTTPException(401, "Invalid scheduler credentials")

    db = mongo.get_db()["studio_drafts"]
    now = _now()
    due = await db.find(
        {"status": "SCHEDULED", "scheduled_at": {"$lte": now}}
    ).sort("scheduled_at", 1).limit(20).to_list()

    published = 0
    failed = 0
    for item in due:
        claimed = await db.find_one_and_update(
            {"_id": item["_id"], "status": "SCHEDULED", "scheduled_at": {"$lte": now}},
            {"$set": {"status": "PUBLISHING", "updated_at": _now()}},
            return_document=True,
        )
        if not claimed:
            continue
        try:
            await _publish_claimed(db, claimed)
            published += 1
        except Exception:
            failed += 1
    return {"checked": len(due), "published": published, "failed": failed}


@router.post("/upload-signature")
async def create_upload_signature(
    user: dict = Depends(current_user),
):
    """Generate a short-lived signature for a direct mobile upload."""

    settings = get_settings()
    cloud_name = settings.cloudinary_cloud_name.strip()
    api_key = settings.cloudinary_api_key.strip()
    api_secret = settings.cloudinary_api_secret.get_secret_value().strip()

    if not cloud_name or not api_key or not api_secret:
        raise HTTPException(
            status_code=503,
            detail="Cloudinary is not configured",
        )

    timestamp = int(time.time())
    folder = "ordexa/instagram"

    params = {
        "timestamp": timestamp,
        "folder": folder,
    }

    signature = cloudinary.utils.api_sign_request(
        params,
        api_secret,
    )

    return {
        "cloud_name": cloud_name,
        "api_key": api_key,
        "timestamp": timestamp,
        "folder": folder,
        "signature": signature,
    }