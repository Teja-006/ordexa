from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from app.api.routes.orders import find, now
from app.core.security import current_user
from app.database import mongo

router = APIRouter(tags=["bills"], dependencies=[Depends(current_user)])

class BillIn(BaseModel):
    image: str = Field(min_length=100, max_length=6_000_000, pattern=r"^[A-Za-z0-9+/=]+$")

@router.put("/orders/{order_id}/bill", status_code=204)
async def save(order_id: str, body: BillIn):
    order = await find("orders", order_id)
    await mongo.get_db()["bill_scans"].update_one(
        {"order_id": order["_id"]},
        {"$set": {"image": body.image, "saved_at": now(), "verification_status": "PHOTO_ONLY"}}, upsert=True)

@router.get("/orders/{order_id}/bill")
async def load(order_id: str):
    order = await find("orders", order_id)
    doc = await mongo.get_db()["bill_scans"].find_one({"order_id": order["_id"]})
    return {"image": doc["image"] if doc else None}
