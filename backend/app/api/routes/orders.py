
import re
import time
import cloudinary.utils
from datetime import datetime, timezone

from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException
from pymongo import ReturnDocument
from pymongo.errors import DuplicateKeyError

from app.core.security import current_user, require_roles
from app.core.config import get_settings
from app.database import mongo
from app.models import stages as s
from app.schemas.order import CancelIn, OrderIn, PaymentIn, StageIn, WorkflowStageIn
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


# ---------------------------------------------------------
# WORKFLOW
# ---------------------------------------------------------


def flow(maggam: bool) -> list[str]:
    stages = [
        s.ORDER_PLACED,
        s.CUTTING,
    ]

    if maggam:
        stages.extend([
            s.MAGGAM_PENDING,
            s.MAGGAM,
        ])

    stages.extend([
        s.STITCHING,
        s.READY,
    ])

    return stages



DEFAULT_ORDER_STAGES = [
    "Order Placed",
    "Cutting",
    "Maggam",
    "Stitching",
    "Ready for Delivery",
    "Delivered",
]


def normalize_stage_names(values: list[str]) -> list[str]:
    cleaned = []
    for value in values:
        name = " ".join(str(value).strip().split())
        if name and len(name) <= 60 and name.casefold() not in {x.casefold() for x in cleaned}:
            cleaned.append(name)
    if not cleaned or cleaned[0].casefold() != "order placed":
        cleaned.insert(0, "Order Placed")
    if "Delivered" not in cleaned:
        cleaned.append("Delivered")
    if len(cleaned) > 20:
        raise HTTPException(422, "An order can have at most 20 stages")
    return cleaned


def stage_rank(status: str) -> int:
    ranks = {
        s.ORDER_PLACED: 0,
        s.CUTTING: 1,
        s.MAGGAM_PENDING: 2,
        s.MAGGAM: 3,
        s.STITCHING: 4,
        s.READY: 5,
    }
    return ranks.get(status, 0)



def clean(value):
    if isinstance(value, ObjectId):
        return str(value)

    if isinstance(value, list):
        return [clean(item) for item in value]

    if isinstance(value, dict):
        return {
            ("id" if key == "_id" else key): clean(item)
            for key, item in value.items()
        }

    return value


# ---------------------------------------------------------
# DATABASE HELPERS
# ---------------------------------------------------------

async def transaction(work):
    async with mongo.get_db().client.start_session() as session:
        return await session.with_transaction(work)


async def find(collection: str, value: str, session=None) -> dict:
    document = None

    if ObjectId.is_valid(value):
        document = await mongo.get_db()[collection].find_one(
            {"_id": ObjectId(value)},
            session=session,
        )

    if not document:
        raise HTTPException(404, "Not found")

    return document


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
                "customer_name": order.get(
                    "customer_name",
                    "Unknown customer",
                ),
                "order_number": order["order_number"],
                **details,
            },
        },
        session=session,
    )


def open_order(order: dict):
    if order["status"] in s.CLOSED:
        raise HTTPException(
            409,
            "This order is already closed",
        )


# ---------------------------------------------------------
# ORDER IMAGE UPLOAD SIGNATURE
# ---------------------------------------------------------

@router.post("/upload-signature")
async def order_upload_signature(actor: dict = Depends(current_user)):
    settings = get_settings()
    cloud_name = settings.cloudinary_cloud_name.strip()
    api_key = settings.cloudinary_api_key.strip()
    api_secret = settings.cloudinary_api_secret.get_secret_value().strip()
    if not cloud_name or not api_key or not api_secret:
        raise HTTPException(503, "Image storage is not configured")
    timestamp = int(time.time())
    folder = "ordexa/orders"
    signature = cloudinary.utils.api_sign_request({"timestamp": timestamp, "folder": folder}, api_secret)
    return {"cloud_name": cloud_name, "api_key": api_key, "timestamp": timestamp, "folder": folder, "signature": signature}


# ---------------------------------------------------------
# CREATE ORDER
# ---------------------------------------------------------

@router.post("", status_code=201)
async def create(
    body: OrderIn,
    actor: dict = Depends(current_user),
):
    db = mongo.get_db()

    saved_defaults = await db["order_stage_templates"].find_one({"_id": "default"})
    requested_stages = body.workflow_stages or (saved_defaults or {}).get("stages") or DEFAULT_ORDER_STAGES
    workflow_stages = normalize_stage_names(requested_stages)

    # Newly introduced stages become part of the default stage list for future orders.
    known = {name.casefold() for name in ((saved_defaults or {}).get("stages") or DEFAULT_ORDER_STAGES)}
    additions = [name for name in workflow_stages if name.casefold() not in known]
    if additions:
        merged = normalize_stage_names(list((saved_defaults or {}).get("stages") or DEFAULT_ORDER_STAGES) + additions)
        await db["order_stage_templates"].update_one(
            {"_id": "default"}, {"$set": {"stages": merged, "updated_at": now()}}, upsert=True
        )

    customer = (
        await find("customers", body.customer_id)
        if body.customer_id
        else None
    )

    if body.request_id:
        existing = await db["orders"].find_one(
            {"request_id": body.request_id}
        )

        if existing:
            return {"id": str(existing["_id"])}

    subtotal = sum(
        item.quantity * item.rate_paise + item.extra_paise
        for item in body.items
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
                "status": s.ORDER_PLACED,
                "workflow_stages": workflow_stages,
                "workflow_stage_index": 0,
                "reference_image_url": body.reference_image_url,
                "reference_image_public_id": body.reference_image_public_id,
                "fabric_image_urls": body.fabric_image_urls,
                "fabric_image_public_ids": body.fabric_image_public_ids,
                "measurements": body.measurements,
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
                item.model_dump()
                | {
                    "order_id": order["_id"],
                    "status": s.ORDER_PLACED,
                }
                for item in body.items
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
            s.ORDER_PLACED,
            session,
        )

        await write_audit(
            actor,
            "ORDER",
            "order_created",
            order,
            {
                "customer_name": order["customer_name"],
                "status": s.ORDER_PLACED,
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
    db = mongo.get_db()
    match: dict = {}

    if q.strip():
        term = {
            "$regex": re.escape(q.strip()),
            "$options": "i",
        }

        match["$or"] = [
            {key: term}
            for key in (
                "order_number",
                "customer_name",
                "customer_phone",
            )
        ]

    today = datetime.now(IST).date().isoformat()

    if view == "ready":
        match["status"] = s.READY

    elif view in ("today", "due_today"):
        match["status"] = {"$nin": s.CLOSED}
        match["expected_delivery_date"] = today

    elif view == "overdue":
        match["status"] = {"$nin": s.CLOSED}
        match["expected_delivery_date"] = {"$lt": today}

    elif view == "at_stitching":
        stitching_ids = await db["order_items"].distinct(
            "order_id",
            {"status": s.STITCHING},
        )
        match["status"] = {"$nin": s.CLOSED}
        match["_id"] = {"$in": stitching_ids}

    elif view == "unpaid":
        match["status"] = {"$ne": s.CANCELLED}
        match["$expr"] = {
            "$gt": ["$total_paise", "$paid_paise"]
        }

    collection = db["orders"]
    page = max(page, 1)

    cursor = (
        collection.find(match)
        .sort("created_at", -1)
        .skip((page - 1) * 20)
        .limit(20)
    )

    orders = await cursor.to_list()
    order_ids = [order["_id"] for order in orders]

    # The garment names are stored in order_items, not in the orders document.
    # Attach them to each list item so the mobile Orders screen can display them.
    garment_names_by_order: dict = {order_id: [] for order_id in order_ids}

    if order_ids:
        garment_cursor = db["order_items"].find(
            {"order_id": {"$in": order_ids}},
            {"order_id": 1, "name": 1},
        )
        async for garment in garment_cursor:
            name = str(garment.get("name") or "").strip()
            if name:
                garment_names_by_order.setdefault(garment["order_id"], []).append(name)

    for order in orders:
        order["garment_names"] = garment_names_by_order.get(order["_id"], [])

    return {
        "total": await collection.count_documents(match),
        "items": clean(orders),
    }


# ---------------------------------------------------------
# DEFAULT ORDER WORKFLOW
# ---------------------------------------------------------

@router.get("/workflow-stages")
async def get_workflow_stages():
    saved = await mongo.get_db()["order_stage_templates"].find_one({"_id": "default"})
    return {"stages": normalize_stage_names((saved or {}).get("stages") or DEFAULT_ORDER_STAGES)}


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
        item_flow = flow(item.get("maggam", False))
        status = item.get("status")

        if status in item_flow:
            index = item_flow.index(status)

            item["next"] = (
                item_flow[index + 1]
                if index + 1 < len(item_flow)
                else None
            )

            item["previous"] = (
                item_flow[index - 1]
                if index > 0
                else None
            )
        else:
            item["next"] = None
            item["previous"] = None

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
# ORDER-LEVEL WORKFLOW
# ---------------------------------------------------------

@router.post("/{order_id}/workflow-stage", status_code=204)
async def move_workflow_stage(
    order_id: str,
    body: WorkflowStageIn,
    actor: dict = Depends(current_user),
):
    db = mongo.get_db()
    order = await find("orders", order_id)
    open_order(order)
    stages = normalize_stage_names(order.get("workflow_stages") or DEFAULT_ORDER_STAGES)
    current = int(order.get("workflow_stage_index", 0))
    if body.stage_index >= len(stages):
        raise HTTPException(422, "Selected stage does not exist")
    if abs(body.stage_index - current) != 1:
        raise HTTPException(409, "Move the order one stage forward or backward")
    old_name, new_name = stages[current], stages[body.stage_index]
    await db["orders"].update_one(
        {"_id": order["_id"], "status": {"$nin": s.CLOSED}},
        {"$set": {"workflow_stage_index": body.stage_index, "workflow_stage_updated_at": now()}},
    )
    await db["order_history"].insert_one({
        "order_id": order["_id"], "from": old_name, "to": new_name,
        "changed_at": now(), "workflow_stage_index": body.stage_index,
    })
    await write_audit(actor, "ORDER", "workflow_stage_changed", order,
                      {"from": old_name, "to": new_name}, None)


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

        if order["status"] in s.CLOSED:
            raise HTTPException(
                409,
                "This order cannot be changed at its current status",
            )

        item_flow = flow(item.get("maggam", False))
        current_status = item.get("status")

        if current_status not in item_flow:
            raise HTTPException(
                409,
                "This garment has an invalid workflow status",
            )

        current_index = item_flow.index(current_status)

        allowed = set()

        if current_index + 1 < len(item_flow):
            allowed.add(item_flow[current_index + 1])

        if current_index > 0:
            allowed.add(item_flow[current_index - 1])

        if body.status not in allowed:
            raise HTTPException(
                409,
                "Move this garment one step forward or backward",
            )

        previous_stage = current_status

        await db["order_items"].update_one(
            {"_id": item["_id"]},
            {"$set": {"status": body.status}},
            session=session,
        )

        items = await db["order_items"].find(
            {"order_id": order["_id"]},
            session=session,
        ).to_list()

        # Derive order status from the least-progressed garment.
        # Maggam is optional, but all garments must reach READY.

        all_ready = bool(items) and all(
            garment.get("status") == s.READY
            for garment in items
        )

        if all_ready:
            change = {
                "status": s.READY,
                "ready_at": now(),
            }
        else:
            active_items = [
                garment
                for garment in items
                if garment.get("status") not in s.CLOSED
                and garment.get("status") != s.DELIVERED
            ]

            if active_items:
                least_progressed = min(
                    active_items,
                    key=lambda garment: stage_rank(
                        garment.get("status", s.ORDER_PLACED)
                    ),
                )

                change = {
                    "status": least_progressed.get(
                        "status",
                        s.ORDER_PLACED,
                    )
                }
            else:
                change = {
                    "status": s.ORDER_PLACED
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
    actor: dict = Depends(current_user),
):
    db = mongo.get_db()

    async def work(session):
        order = await find(
            "orders",
            order_id,
            session,
        )

        if order["status"] != s.READY:
            raise HTTPException(
                409,
                "All garments must be ready before delivery",
            )

        items = await db["order_items"].find(
            {"order_id": order["_id"]},
            session=session,
        ).to_list()

        if not items or not all(
            item.get("status") == s.READY
            for item in items
        ):
            raise HTTPException(
                409,
                "All garments must be ready before delivery",
            )

        change = {
            "status": s.DELIVERED,
            "delivered_at": now(),
            "workflow_stage_index": max(0, len(order.get("workflow_stages") or DEFAULT_ORDER_STAGES) - 1),
        }

        await db["orders"].update_one(
            {"_id": order["_id"]},
            {"$set": change},
            session=session,
        )

        await db["order_items"].update_many(
            {"order_id": order["_id"]},
            {"$set": change},
            session=session,
        )

        await history(
            order["_id"],
            order["status"],
            s.DELIVERED,
            session,
        )

        await write_audit(
            actor,
            "ORDER",
            "order_delivered",
            order,
            {
                "from": order["status"],
                "to": s.DELIVERED,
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

        for collection_name, key in (
            ("orders", "_id"),
            ("order_items", "order_id"),
        ):
            await db[collection_name].update_many(
                {key: order["_id"]},
                {"$set": {"status": s.CANCELLED}},
                session=session,
            )

        await history(
            order["_id"],
            previous_status,
            s.CANCELLED,
            session,
            note=body.note,
            cancellation_reason=body.reason,
        )

        await db["orders"].update_one(
            {"_id": order["_id"]},
            {"$set": {"cancellation_reason": body.reason, "cancellation_note": body.note, "cancelled_at": now()}},
            session=session,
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
# DELETE ORDER (OWNER ONLY)
# ---------------------------------------------------------

@router.delete("/{order_id}", status_code=204)
async def delete_order(
    order_id: str,
    actor: dict = Depends(current_user),
):
    if actor.get("role") != "owner":
        raise HTTPException(403, "Only the owner can permanently delete an order")
    db = mongo.get_db()
    order = await find("orders", order_id)
    await db["audit_logs"].insert_one({
        "actor_id": actor["_id"],
        "actor_username": actor.get("username", "unknown"),
        "event": "ORDER", "action": "order_deleted",
        "entity_type": "order", "entity_id": order.get("order_number", str(order["_id"])),
        "created_at": now(),
        "details": {"order_number": order.get("order_number"), "customer_name": order.get("customer_name"), "previous_status": order.get("status")},
    })
    for collection in ("order_items", "payments", "order_history", "invoices", "bill_scans", "production_tasks"):
        await db[collection].delete_many({"order_id": order["_id"]})
    await db["orders"].delete_one({"_id": order["_id"]})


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
