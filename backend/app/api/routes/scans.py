"""In-memory document processing. Images are never persisted or logged."""
import re
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, ConfigDict, StringConstraints
from typing import Annotated
from app.core.security import current_user
from app.database import mongo
from app.services import ocr

router = APIRouter(prefix="/scans", tags=["scans"], dependencies=[Depends(current_user)])

ImageBase64 = Annotated[str, StringConstraints(min_length=16, max_length=7_000_000)]

class ProcessIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    receipt_images: list[ImageBase64] = Field(default_factory=list, max_length=4)
    sheet_images: list[ImageBase64] = Field(default_factory=list, max_length=4)

@router.post("/process")
async def process(body: ProcessIn, user: dict = Depends(current_user)):
    if not body.receipt_images and not body.sheet_images:
        raise HTTPException(422, "Add at least one photo.")
    if len(body.receipt_images) + len(body.sheet_images) > 8:
        raise HTTPException(422, "Maximum 8 images per scan.")
    if sum(len(x) for x in body.receipt_images + body.sheet_images) > 28_000_000:
        raise HTTPException(413, "Combined image payload is too large. Submit fewer or smaller images.")
    try:
        extracted = await ocr.process_images(body.receipt_images, body.sheet_images)
    except ocr.OcrError as exc:
        raise HTTPException(502, str(exc)) from exc
    digits = re.sub(r"\D", "", extracted.phone or "")
    matches = []
    if len(digits) >= 7:
        found = await mongo.get_db()["customers"].find({"phone": {"$in": [digits, "+" + digits]}}).limit(5).to_list()
        matches = [{"id": str(c["_id"]), "name": c.get("name", ""), "phone": c.get("phone", "")} for c in found]
    return {"extracted": extracted.model_dump(), "matches": matches,
            "requires_owner_confirmation": True, "images_persisted": False}
