"""Stateless: images are processed in memory and never stored, logged or returned."""
import asyncio
import logging
import re
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from app.core.security import current_user
from app.database import mongo
from app.services import ocr

router = APIRouter(prefix="/scans", tags=["scans"], dependencies=[Depends(current_user)])
log = logging.getLogger(__name__)
Image = str

class ProcessIn(BaseModel):
    receipt_images: list[Image] = Field([], max_length=4)
    sheet_images: list[Image] = Field([], max_length=4)

@router.post("/process")
async def process(body: ProcessIn):
    images = body.receipt_images + body.sheet_images
    if not images:
        raise HTTPException(422, "Add at least one photo")
    if any(len(i) > 6_000_000 or not re.fullmatch(r"[A-Za-z0-9+/=]+", i) for i in images):
        raise HTTPException(422, "A photo is invalid or too large")
    try:
        (receipt, r_conf), (sheet, s_conf) = await asyncio.gather(
            ocr.read_pages(body.receipt_images), ocr.read_pages(body.sheet_images))
        if not receipt and not sheet:
            raise ocr.OcrError("No text found. Take clearer, well-lit photos")
        extracted = await ocr.structure(receipt, sheet)
    except ocr.OcrError as e:
        log.warning("Scan failed: %s", e)
        raise HTTPException(502, str(e))
    digits = re.sub(r"[\s\-()]", "", extracted.phone)
    matches = []
    if len(digits) >= 7:
        found = await mongo.get_db()["customers"].find({"phone": digits}).limit(5).to_list()
        matches = [{"id": str(c["_id"]), "name": c["name"], "phone": c["phone"]} for c in found]
    return {"extracted": extracted, "matches": matches, "receipt_text": receipt, "sheet_text": sheet,
            "confidence": {"receipt": r_conf, "sheet": s_conf}}
