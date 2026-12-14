from datetime import datetime, timedelta, timezone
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

def create_token(user: dict) -> str:
    s = get_settings()
    now = datetime.now(timezone.utc)
    claims = {"sub": str(user["_id"]), "ver": user["token_version"],
              "iat": now, "exp": now + timedelta(days=s.jwt_expire_days)}
    return jwt.encode(claims, s.jwt_secret.get_secret_value(), algorithm="HS256")

async def current_user(cred: HTTPAuthorizationCredentials | None = Depends(bearer)) -> dict:
    """Add as a dependency on every protected route."""
    denied = HTTPException(401, "Please sign in again", {"WWW-Authenticate": "Bearer"})
    if cred is None:
        raise denied
    try:
        claims = jwt.decode(cred.credentials, get_settings().jwt_secret.get_secret_value(),
                            algorithms=["HS256"], options={"require": ["sub", "ver", "exp"]})
        user_id = ObjectId(claims["sub"])
    except Exception:
        raise denied
    user = await mongo.get_db()["users"].find_one({"_id": user_id})
    if not user or user["token_version"] != claims["ver"]:
        raise denied
    return user
