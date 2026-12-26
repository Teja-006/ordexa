import logging
from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException
from pymongo import ReturnDocument
from app.core.security import create_token, current_user, hasher, verify_password
from app.database import mongo
from app.schemas.auth import LoginRequest, TokenResponse, UserResponse, ProfileUpdate

router = APIRouter(prefix="/auth", tags=["auth"])
log = logging.getLogger(__name__)
MAX_ATTEMPTS, LOCK_MINUTES = 5, 15
DUMMY_HASH = hasher.hash("not-a-real-password")  # keeps timing similar for unknown users

@router.post("/login", response_model=TokenResponse)
async def login(body: LoginRequest):
    users = mongo.get_db()["users"]
    user = await users.find_one({"username": body.username.strip().lower()})
    now = datetime.now(timezone.utc)
    if user and user.get("is_active") is False:
        raise HTTPException(403, "This account is disabled. Contact the owner")
    if user and user.get("locked_until") and user["locked_until"] > now:
        raise HTTPException(429, f"Too many attempts. Try again in {LOCK_MINUTES} minutes")
    valid = verify_password(user["password_hash"] if user else DUMMY_HASH, body.password)
    if not user or not valid:
        if user:
            updated = await users.find_one_and_update(
                {"_id": user["_id"]}, {"$inc": {"failed_attempts": 1}},
                return_document=ReturnDocument.AFTER)
            if updated["failed_attempts"] >= MAX_ATTEMPTS:
                await users.update_one({"_id": user["_id"]}, {"$set": {
                    "failed_attempts": 0, "locked_until": now + timedelta(minutes=LOCK_MINUTES)}})
        log.warning("Failed login")
        raise HTTPException(401, "Wrong username or password")
    await users.update_one({"_id": user["_id"]},
                           {"$set": {"failed_attempts": 0, "locked_until": None}})
    return TokenResponse(access_token=create_token(user))

@router.get("/me", response_model=UserResponse)
async def me(user: dict = Depends(current_user)):
    return {
        "username": user["username"],
        "display_name": user.get("display_name", user["username"]),
        "email": user.get("email"),
        "role": user.get("role", "staff"),
        "is_active": user.get("is_active", True),
    }


@router.patch("/me", response_model=UserResponse)
async def update_my_profile(body: ProfileUpdate, user: dict = Depends(current_user)):
    changes = body.model_dump(exclude_unset=True)
    if not changes:
        raise HTTPException(400, "No profile changes supplied")

    updates = {}
    changed_fields = []
    details = {"changed_fields": []}

    if "display_name" in changes:
        name = (changes["display_name"] or "").strip()
        if not name:
            raise HTTPException(422, "Display name cannot be empty")
        if name != user.get("display_name", user["username"]):
            updates["display_name"] = name
            changed_fields.append("display_name")
            details["display_name"] = {
                "before": user.get("display_name", user["username"]),
                "after": name,
            }

    if "email" in changes:
        email = changes["email"]
        if email:
            duplicate = await mongo.get_db()["users"].find_one({
                "email": email,
                "_id": {"$ne": user["_id"]},
            })
            if duplicate:
                raise HTTPException(409, "Email address is already used by another account")
        if email != user.get("email"):
            updates["email"] = email
            changed_fields.append("email")
            details["email_changed"] = True

    if not updates:
        return {
            "username": user["username"],
            "display_name": user.get("display_name", user["username"]),
            "email": user.get("email"),
            "role": user.get("role", "staff"),
            "is_active": user.get("is_active", True),
        }

    db = mongo.get_db()
    await db["users"].update_one({"_id": user["_id"]}, {"$set": updates})
    details["changed_fields"] = changed_fields
    now = datetime.now(timezone.utc)
    await db["audit_logs"].insert_one({
        "actor_id": user["_id"],
        "actor_username": user.get("username", "unknown"),
        "event": "PROFILE",
        "action": "profile.updated",
        "entity_type": "user",
        "entity_id": user.get("username"),
        "created_at": now,
        "details": details,
    })

    updated = await db["users"].find_one({"_id": user["_id"]})
    return {
        "username": updated["username"],
        "display_name": updated.get("display_name", updated["username"]),
        "email": updated.get("email"),
        "role": updated.get("role", "staff"),
        "is_active": updated.get("is_active", True),
    }

@router.post("/logout", status_code=204)
async def logout(user: dict = Depends(current_user)):
    await mongo.get_db()["users"].update_one({"_id": user["_id"]}, {"$inc": {"token_version": 1}})
