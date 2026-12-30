import re
from datetime import datetime, timezone
from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, Query
from pymongo import ReturnDocument
from app.core.security import require_roles
from app.database import mongo
from app.schemas.customer import CustomerIn

router = APIRouter(
    prefix="/customers",
    tags=["customers"],
    dependencies=[
        Depends(require_roles("owner", "staff", "family"))
    ],
)

def _oid(value: str) -> ObjectId:
    if not ObjectId.is_valid(value):
        raise HTTPException(404, "Customer not found")
    return ObjectId(value)

def _out(doc: dict) -> dict:
    return {k: str(v) if isinstance(v, ObjectId) else v for k, v in doc.items() if k != "_id"} | {"id": str(doc["_id"])}

@router.get("")
async def search(q: str = Query("", max_length=100), page: int = Query(1, ge=1),
                 page_size: int = Query(20, ge=1, le=100)):
    q = q.strip()
    term = {"$regex": re.escape(q), "$options": "i"}
    match = {"$or": [{"name": term}, {"phone": term}, {"email": term}]} if q else {}
    col = mongo.get_db()["customers"]
    cursor = col.find(match).sort([("name", 1), ("_id", 1)]).skip((page - 1) * page_size).limit(page_size)
    items = [_out(d) async for d in cursor]
    stats = await (await mongo.get_db()["orders"].aggregate([
        {"$match": {"customer_id": {"$in": [ObjectId(i["id"]) for i in items]}, "status": {"$ne": "CANCELLED"}}},
        {"$group": {"_id": "$customer_id", "orders": {"$sum": 1},
                    "due": {"$sum": {"$subtract": ["$total_paise", "$paid_paise"]}}}}])).to_list()
    by_id = {str(x["_id"]): x for x in stats}
    for i in items:
        i["orders"] = by_id.get(i["id"], {}).get("orders", 0)
        i["due_paise"] = by_id.get(i["id"], {}).get("due", 0)
    return {"total": await col.count_documents(match), "items": items}

@router.post("", status_code=201)
async def create(body: CustomerIn):
    doc = body.model_dump() | {"created_at": datetime.now(timezone.utc)}
    result = await mongo.get_db()["customers"].insert_one(doc)
    doc["_id"] = result.inserted_id
    return _out(doc)

@router.put("/{customer_id}")
async def update(customer_id: str, body: CustomerIn):
    doc = await mongo.get_db()["customers"].find_one_and_update(
        {"_id": _oid(customer_id)},
        {"$set": body.model_dump() | {"updated_at": datetime.now(timezone.utc)}},
        return_document=ReturnDocument.AFTER)
    if not doc:
        raise HTTPException(404, "Customer not found")
    return _out(doc)

@router.get("/{customer_id}")
async def profile(customer_id: str):
    """Totals are calculated from orders each time, so they cannot drift."""
    db = mongo.get_db()
    oid = _oid(customer_id)
    customer = await db["customers"].find_one({"_id": oid})
    if not customer:
        raise HTTPException(404, "Customer not found")
    orders = await db["orders"].find({"customer_id": oid}).sort("created_at", -1).to_list()
    order_ids = [o["_id"] for o in orders]
    item_docs = await db["order_items"].find({"order_id": {"$in": order_ids}}).to_list() if order_ids else []
    names_by_order: dict[str, list[str]] = {}
    for item in item_docs:
        names_by_order.setdefault(str(item["order_id"]), []).append(item.get("name", "").strip())
    for order in orders:
        order["garment_names"] = [name for name in names_by_order.get(str(order["_id"]), []) if name]
    payments = await db["payments"].find(
        {"order_id": {"$in": order_ids}}).sort("paid_at", -1).to_list()
    valid = [o for o in orders if o["status"] != "CANCELLED"]
    return {
        "customer": _out(customer),
        "stats": {
            "total_orders": len(valid),
            "purchase_paise": sum(o["total_paise"] for o in valid),
            "pending_paise": sum(max(o["total_paise"] - o["paid_paise"], 0) for o in valid),
            "first_order_at": min((o["created_at"] for o in valid), default=None),
        },
        "orders": [_out(o) for o in orders],
        "payments": [_out(p) for p in payments],
    }
