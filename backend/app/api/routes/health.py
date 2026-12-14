import logging
from fastapi import APIRouter, HTTPException
from app.database import mongo

router = APIRouter(tags=["health"])
log = logging.getLogger(__name__)

@router.get("/health")
async def health():
    try:
        await mongo.ping()
    except Exception:
        log.exception("Database ping failed")
        raise HTTPException(503, "Database unavailable")
    return {"status": "ok", "database": "connected"}
