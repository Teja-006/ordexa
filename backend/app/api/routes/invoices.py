from fastapi import APIRouter, Depends, Response
from pymongo import ReturnDocument
from app.api.routes.orders import find, now, transaction
from app.core.security import current_user
from app.database import mongo
from app.services import invoice

router = APIRouter(tags=["invoices"], dependencies=[Depends(current_user)])

@router.get("/orders/{order_id}/invoice")
async def get_invoice(order_id: str):
    db = mongo.get_db()
    order = await find("orders", order_id)

    async def work(session):
        existing = await db["invoices"].find_one({"_id": order["_id"]}, session=session)
        if existing:
            return existing
        counter = await db["counters"].find_one_and_update(
            {"_id": "invoice"}, {"$inc": {"n": 1}}, upsert=True,
            return_document=ReturnDocument.AFTER, session=session)
        items = await db["order_items"].find({"order_id": order["_id"]}, session=session).to_list()
        doc = {"_id": order["_id"], "order_id": order["_id"], "invoice_number": f"INV-{counter['n']:05d}",
               "issued_at": now(), "order": order, "items": items}  # snapshot
        await db["invoices"].insert_one(doc, session=session)
        return doc

    inv = await transaction(work)
    payments = await db["payments"].find({"order_id": order["_id"]}).sort("paid_at", 1).to_list()
    return Response(invoice.render(inv, payments), media_type="application/pdf")
