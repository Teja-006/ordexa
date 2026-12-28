from datetime import datetime, timedelta, timezone
import uuid

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import Argon2Error
from bson import ObjectId
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.core.config import get_settings
from app.database import mongo


hasher = PasswordHasher()
bearer = HTTPBearer(auto_error=False)


def verify_password(hashed: str, password: str) -> bool:
    try:
        return hasher.verify(hashed, password)
    except Argon2Error:
        return False


def create_token(user: dict, session_id: str) -> str:
    settings = get_settings()
    now = datetime.now(timezone.utc)

    claims = {
        "sub": str(user["_id"]),
        "ver": user.get("token_version", 0),
        "jti": session_id,
        "iat": now,
        "exp": now + timedelta(days=settings.jwt_expire_days),
    }

    return jwt.encode(
        claims,
        settings.jwt_secret.get_secret_value(),
        algorithm="HS256",
    )


async def current_user(
    cred: HTTPAuthorizationCredentials | None = Depends(bearer),
) -> dict:
    denied = HTTPException(
        status_code=401,
        detail="Please sign in again",
        headers={"WWW-Authenticate": "Bearer"},
    )

    if cred is None:
        raise denied

    try:
        claims = jwt.decode(
            cred.credentials,
            get_settings().jwt_secret.get_secret_value(),
            algorithms=["HS256"],
            options={"require": ["sub", "ver", "exp", "jti"]},
        )
        user_id = ObjectId(claims["sub"])
    except Exception:
        raise denied

    db = mongo.get_db()
    user = await db["users"].find_one({"_id": user_id})

    if (
        not user
        or user.get("token_version", 0) != claims["ver"]
        or user.get("is_active", True) is False
    ):
        raise denied

    session = await db["user_sessions"].find_one({
        "session_id": claims["jti"],
        "user_id": user["_id"],
        "revoked_at": None,
        "token_version": claims["ver"],
    })
    if not session:
        raise denied

    now = datetime.now(timezone.utc)
    await db["user_sessions"].update_one(
        {"_id": session["_id"], "revoked_at": None},
        {"$set": {"last_active_at": now}},
    )
    await db["users"].update_one({"_id": user["_id"]}, {"$set": {"last_seen_at": now}})
    user["last_seen_at"] = now
    user["_session_id"] = claims["jti"]
    return user


def require_roles(*roles: str):
    async def guard(
        user: dict = Depends(current_user),
    ) -> dict:
        role = user.get("role", "staff")

        if role not in roles:
            raise HTTPException(
                status_code=403,
                detail="You do not have permission to perform this action",
            )

        return user

    return guard


def require_family_financial_access():
    async def guard(
        user: dict = Depends(current_user),
    ) -> dict:
        role = user.get("role", "staff")

        if role == "owner":
            return user

        if (
            role == "family"
            and user.get("permissions", {}).get(
                "view_financial_reports", False
            )
        ):
            return user

        raise HTTPException(
            status_code=403,
            detail="You do not have permission to view financial reports",
        )

    return guard