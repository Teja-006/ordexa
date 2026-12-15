from fastapi import APIRouter
from app.core.config import get_settings

router = APIRouter(tags=["version"])

@router.get("/app/version")
async def version():
    return {"min_version": get_settings().min_app_version}
