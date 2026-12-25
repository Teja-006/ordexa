import logging
from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException
from pymongo import ReturnDocument
from app.core.security import create_token, current_user, hasher, verify_password
from app.database import mongo
from app.schemas.auth import LoginRequest, TokenResponse, UserResponse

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
    return {"username": user["username"], "display_name": user.get("display_name", user["username"]), "role": user.get("role", "staff"), "is_active": user.get("is_active", True)}

@router.post("/logout", status_code=204)
async def logout(user: dict = Depends(current_user)):
    await mongo.get_db()["users"].update_one({"_id": user["_id"]}, {"$inc": {"token_version": 1}})
