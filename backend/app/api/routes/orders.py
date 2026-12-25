
import re
from datetime import datetime, timezone

from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException
from pymongo import ReturnDocument
from pymongo.errors import DuplicateKeyError

from app.core.security import current_user, require_roles
from app.database import mongo
from app.models import stages as s
from app.schemas.order import CancelIn, DeliveryIn, OrderIn, PaymentIn, StageIn
from app.services.dashboard import IST


router = APIRouter(
    prefix="/orders",
    tags=["orders"],
    dependencies=[
        Depends(require_roles("owner", "staff", "family"))
    ],
)


def now():
    return datetime.now(timezone.utc)


def flow(maggam: bool) -> list[str]:
    return s.CUTTING + (s.MAGGAM if maggam else []) + s.STITCHING + [s.READY]


def clean(v):
    if isinstance(v, ObjectId):
        return str(v)

    if isinstance(v, list):
        return [clean(x) for x in v]

    if isinstance(v, dict):
        return {
            ("id" if k == "_id" else k): clean(x)
            for k, x in v.items()
        }

    return v


async def transaction(work):
    async with mongo.get_db().client.start_session() as session:
        return await session.with_transaction(work)


async def find(collection: str, value: str, session=None) -> dict:
    doc = None

    if ObjectId.is_valid(value):
        doc = await mongo.get_db()[collection].find_one(
            {"_id": ObjectId(value)},
            session=session,
        )

    if not doc:
        raise HTTPException(404, "Not found")

    return doc


async def history(order_id, old, new, session, **extra):
    await mongo.get_db()["order_history"].insert_one(
        {
            "order_id": order_id,
            "from": old,
            "to": new,
            "changed_at": now(),
            **extra,
        },
        session=session,
    )



async def write_audit(
    actor: dict,
    event: str,
    action: str,
    order: dict,
    details: dict,
    session,
):
    await mongo.get_db()["audit_logs"].insert_one(
        {
            "actor_id": actor["_id"],
            "actor_username": actor.get("username", "unknown"),
            "event": event,
            "action": action,
            "entity_type": event.lower(),
            "entity_id": order["order_number"],
            "created_at": now(),
            "details": {
                "customer_name": order.get("customer_name", "Unknown customer"),
                "order_number": order["order_number"],
                **details,
            },
        },
        session=session,
    )



def open_order(order: dict):
    if order["status"] in s.CLOSED:
        raise HTTPException(409, "This order is already closed")


# ---------------------------------------------------------
# CREATE ORDER
# ---------------------------------------------------------

@router.post("", status_code=201)
async def create(
    body: OrderIn,
    actor: dict = Depends(current_user),
):
    db = mongo.get_db()

    customer = (
        await find("customers", body.customer_id)
        if body.customer_id
        else None
    )

    if body.request_id:
        done = await db["orders"].find_one(
            {"request_id": body.request_id}
        )

        if done:
            return {"id": str(done["_id"])}

    subtotal = sum(
        i.quantity * i.rate_paise + i.extra_paise
        for i in body.items
    )

    if body.discount_paise > subtotal:
        raise HTTPException(
            422,
            "Discount is more than the order value",
        )

    total = round(
        (subtotal - body.discount_paise)
        * (1 + body.gst_percent / 100)
    )

    paid = body.advance.amount_paise if body.advance else 0

    if paid > total:
        raise HTTPException(
            422,
            "Advance is more than the total",
        )

    async def work(session):
        cust = customer or (
            body.new_customer.model_dump()
            | {
                "_id": ObjectId(),
                "created_at": now(),
            }
        )

        if not customer:
            await db["customers"].insert_one(
                cust,
                session=session,
            )

        counter = await db["counters"].find_one_and_update(
            {"_id": "order"},
            {"$inc": {"n": 1}},
            upsert=True,
            return_document=ReturnDocument.AFTER,
            session=session,
        )

        order = (
            body.model_dump(
                exclude={
                    "items",
                    "advance",
                    "customer_id",
                    "new_customer",
                },
                mode="json",
            )
            | {
                "_id": ObjectId(),
                "order_number": f"SV-{counter['n']:05d}",
                "customer_id": cust["_id"],
                "customer_name": cust["name"],
                "customer_phone": cust["phone"],
                "address": cust["address"],
                "status": "ORDER_PLACED",
                "subtotal_paise": subtotal,
                "total_paise": total,
                "paid_paise": paid,
                "created_at": now(),
            }
        )

        await db["orders"].insert_one(
            order,
            session=session,
        )

        await db["order_items"].insert_many(
            [
                i.model_dump()
                | {
                    "order_id": order["_id"],
                    "status": "ORDER_PLACED",
                }
                for i in body.items
            ],
            session=session,
        )

        if body.advance:
            await db["payments"].insert_one(
                body.advance.model_dump()
                | {
                    "order_id": order["_id"],
                    "paid_at": now(),
                },
                session=session,
            )

            await write_audit(
                actor,
                "PAYMENT",
                "advance_payment_recorded",
                order,
                {
                    "amount_paise": body.advance.amount_paise,
                },
                session,
            )

        await history(
            order["_id"],
            None,
            "ORDER_PLACED",
            session,
        )

        await write_audit(
            actor,
            "ORDER",
            "order_created",
            order,
            {
                "customer_name": order["customer_name"],
                "status": "ORDER_PLACED",
            },
            session,
        )

        return str(order["_id"])

    try:
        return {"id": await transaction(work)}

    except DuplicateKeyError:
        existing = (
            await db["orders"].find_one(
                {"request_id": body.request_id}
            )
            if body.request_id
            else None
        )

        if existing:
            return {"id": str(existing["_id"])}

        raise HTTPException(
            409,
            "This order was already saved. Check the order list",
        )


# ---------------------------------------------------------
# SEARCH ORDERS
# ---------------------------------------------------------

@router.get("")
async def search(
    q: str = "",
    view: str = "all",
    page: int = 1,
):
    match: dict = {}

    if q.strip():
        term = {
            "$regex": re.escape(q.strip()),
            "$options": "i",
        }

        match["$or"] = [
            {k: term}
            for k in (
                "order_number",
                "customer_name",
                "customer_phone",
            )
        ]

    today = datetime.now(IST).date().isoformat()

    if view == "ready":
        match["status"] = {
            "$in": [s.READY, s.OUT]
        }

    elif view in ("today", "overdue"):
        match["status"] = {
            "$nin": s.CLOSED
        }

        match["expected_delivery_date"] = (
            today
            if view == "today"
            else {"$lt": today}
        )

    col = mongo.get_db()["orders"]

    cursor = (
        col.find(match)
        .sort("created_at", -1)
        .skip((max(page, 1) - 1) * 20)
        .limit(20)
    )

    return {
        "total": await col.count_documents(match),
        "items": clean(await cursor.to_list()),
    }


# ---------------------------------------------------------
# ORDER DETAILS
# ---------------------------------------------------------

@router.get("/{order_id}")
async def detail(order_id: str):
    db = mongo.get_db()

    order = await find("orders", order_id)

    key = {
        "order_id": order["_id"]
    }

    items = await db["order_items"].find(key).to_list()

    for item in items:
        steps = flow(item["maggam"])

        if item["status"] in steps:
            i = steps.index(item["status"])

            item["next"] = (
                steps[i + 1]
                if i + 1 < len(steps)
                else None
            )

            item["previous"] = (
                steps[i - 1]
                if i
                else None
            )

    return clean({
        "order": order,
        "items": items,
        "payments": await db["payments"]
            .find(key)
            .sort("paid_at", 1)
            .to_list(),
        "history": await db["order_history"]
            .find(key)
            .sort("changed_at", -1)
            .to_list(),
    })


# ---------------------------------------------------------
# UPDATE GARMENT STAGE
# ---------------------------------------------------------

@router.post("/items/{item_id}/stage", status_code=204)
async def set_stage(
    item_id: str,
    body: StageIn,
    actor: dict = Depends(current_user),
):
    db = mongo.get_db()

    async def work(session):
        item = await find(
            "order_items",
            item_id,
            session,
        )

        order = await find(
            "orders",
            str(item["order_id"]),
            session,
        )

        open_order(order)

        item_flow = flow(item["maggam"])

        if order["status"] == s.OUT or order["status"] in s.CLOSED:
            raise HTTPException(
                409,
                "This order cannot be changed at its current status",
            )

        current_index = (
            item_flow.index(item["status"])
            if item["status"] in item_flow
            else -1
        )

        allowed = set()

        if current_index >= 0:
            if current_index + 1 < len(item_flow):
                allowed.add(item_flow[current_index + 1])

            if current_index > 0:
                allowed.add(item_flow[current_index - 1])

        if body.status not in allowed:
            raise HTTPException(
                409,
                "Move this garment one step forward or backward",
            )

        previous_stage = item["status"]

        await db["order_items"].update_one(
            {"_id": item["_id"]},
            {"$set": {"status": body.status}},
            session=session,
        )

        items = await db["order_items"].find(
            {"order_id": order["_id"]},
            session=session,
        ).to_list()

        progress = []

        for garment in items:
            garment_flow = flow(
                garment.get("maggam", False)
            )

            status = garment.get(
                "status",
                "ORDER_PLACED",
            )

            index = (
                garment_flow.index(status)
                if status in garment_flow
                else 0
            )

            ratio = index / max(
                1,
                len(garment_flow) - 1,
            )

            progress.append((ratio, status))

        all_ready = bool(items) and all(
            i.get("status") == s.READY
            for i in items
        )

        if all_ready:
            change = {
                "status": s.READY,
                "ready_at": now(),
            }
        else:
            change = {
                "status": min(
                    progress,
                    key=lambda entry: entry[0],
                )[1]
            }

        await db["orders"].update_one(
            {"_id": order["_id"]},
            {"$set": change},
            session=session,
        )

        await history(
            order["_id"],
            previous_stage,
            body.status,
            session,
            item_id=item["_id"],
            worker=body.worker,
            note=body.note,
        )

        await write_audit(
            actor,
            "ORDER",
            "stage_changed",
            order,
            {
                "item_id": str(item["_id"]),
                "from": previous_stage,
                "to": body.status,
                "worker": body.worker,
                "note": body.note,
            },
            session,
        )

    await transaction(work)


# ---------------------------------------------------------
# DELIVERY
# ---------------------------------------------------------

@router.post("/{order_id}/delivery", status_code=204)
async def deliver(
    order_id: str,
    body: DeliveryIn,
    actor: dict = Depends(current_user),
):
    db = mongo.get_db()

    async def work(session):
        order = await find(
            "orders",
            order_id,
            session,
        )

        previous_status = order["status"]

        allowed = (
            [s.READY]
            if body.status == s.OUT
            else [s.READY, s.OUT]
        )

        if (
            order["status"] not in allowed
            or (
                body.status == s.OUT
                and order["delivery_method"] != "HOME"
            )
        ):
            raise HTTPException(
                409,
                "All garments must be ready, and only home delivery can go out",
            )

        change = {
            "status": body.status
        }

        if body.status == s.DELIVERED:
            change["delivered_at"] = now()

        for name, key in (
            ("orders", "_id"),
            ("order_items", "order_id"),
        ):
            await db[name].update_many(
                {key: order["_id"]},
                {"$set": change},
                session=session,
            )

        await history(
            order["_id"],
            previous_status,
            body.status,
            session,
        )

        await write_audit(
            actor,
            "ORDER",
            "delivery_updated",
            order,
            {
                "from": previous_status,
                "to": body.status,
            },
            session,
        )

    await transaction(work)


# ---------------------------------------------------------
# CANCEL ORDER
# ---------------------------------------------------------

@router.post("/{order_id}/cancel", status_code=204)
async def cancel(
    order_id: str,
    body: CancelIn,
    actor: dict = Depends(current_user),
):
    db = mongo.get_db()

    async def work(session):
        order = await find(
            "orders",
            order_id,
            session,
        )

        open_order(order)

        previous_status = order["status"]

        for name, key in (
            ("orders", "_id"),
            ("order_items", "order_id"),
        ):
            await db[name].update_many(
                {key: order["_id"]},
                {"$set": {"status": s.CANCELLED}},
                session=session,
            )

        await history(
            order["_id"],
            previous_status,
            s.CANCELLED,
            session,
            note=body.reason,
        )

        await write_audit(
            actor,
            "ORDER",
            "order_cancelled",
            order,
            {
                "from": previous_status,
                "to": s.CANCELLED,
                "reason": body.reason,
            },
            session,
        )

    await transaction(work)


# ---------------------------------------------------------
# RECORD PAYMENT
# ---------------------------------------------------------

@router.post("/{order_id}/payments", status_code=201)
async def pay(
    order_id: str,
    body: PaymentIn,
    actor: dict = Depends(current_user),
):
    db = mongo.get_db()

    order = await find("orders", order_id)

    if await db["payments"].find_one({
        "idempotency_key": body.idempotency_key
    }):
        return {"duplicate": True}

    async def work(session):
        result = await db["orders"].update_one(
            {
                "_id": order["_id"],
                "status": {"$ne": s.CANCELLED},
                "$expr": {
                    "$lte": [
                        {
                            "$add": [
                                "$paid_paise",
                                body.amount_paise,
                            ]
                        },
                        "$total_paise",
                    ]
                },
            },
            {
                "$inc": {
                    "paid_paise": body.amount_paise
                }
            },
            session=session,
        )

        if not result.modified_count:
            raise HTTPException(
                409,
                "Amount is more than the balance, or the order is cancelled",
            )

        await db["payments"].insert_one(
            body.model_dump()
            | {
                "order_id": order["_id"],
                "paid_at": now(),
            },
            session=session,
        )

        await write_audit(
            actor,
            "PAYMENT",
            "payment_recorded",
            order,
            {
                "amount_paise": body.amount_paise,
            },
            session,
        )

    await transaction(work)

    return {"duplicate": False}
