from datetime import date, datetime, time, timedelta
from zoneinfo import ZoneInfo
from app.database import mongo
from app.models import stages as s

IST = ZoneInfo("Asia/Kolkata")

def period_range(period: str, today: date, start: date | None, end: date | None) -> tuple[date, date]:
    if period == "custom":
        if not start or not end or start > end:
            raise ValueError("Give a start date that is not after the end date")
        return start, end
    first = {"today": today, "week": today - timedelta(days=today.weekday()),
             "month": today.replace(day=1)}[period]
    return first, today

def _count(match: dict) -> list:
    return [{"$match": match}, {"$count": "n"}]

def _sum(match: dict, value) -> list:
    return [{"$match": match}, {"$group": {"_id": None, "n": {"$sum": value}}}]

def _list(match: dict) -> list:
    return [{"$match": match}, {"$sort": {"expected_delivery_date": 1}}, {"$limit": 5},
            {"$project": {"_id": 0, "order_number": 1, "customer_name": 1,
                          "expected_delivery_date": 1,
                          "balance_paise": {"$subtract": ["$total_paise", "$paid_paise"]}}}]

async def _aggregate(collection: str, pipeline: list) -> list:
    cursor = await mongo.get_db()[collection].aggregate(pipeline)
    return await cursor.to_list()

def _n(rows: list) -> int:
    return rows[0]["n"] if rows else 0

async def build(period: str, start: date | None, end: date | None) -> dict:
    today = datetime.now(IST).date()
    first, last = period_range(period, today, start, end)
    window = {"$gte": datetime.combine(first, time.min, IST),
              "$lt": datetime.combine(last + timedelta(days=1), time.min, IST)}
    day = today.isoformat()
    active = {"status": {"$nin": s.CLOSED}}
    received = {"created_at": window, "status": {"$ne": s.CANCELLED}}
    unpaid = {"status": {"$ne": s.CANCELLED}, "$expr": {"$gt": ["$total_paise", "$paid_paise"]}}
    stitching_ids = await _aggregate("order_items", [
        {"$match": {"status": "STITCHING_IN_PROGRESS"}}, {"$group": {"_id": "$order_id"}}])

    matches = {
        "due_today": {**active, "expected_delivery_date": day},
        "overdue": {**active, "expected_delivery_date": {"$lt": day}},
        "at_stitching": {**active, "_id": {"$in": [r["_id"] for r in stitching_ids]}},
        "ready_for_pickup": {"status": s.READY, "delivery_method": "PICKUP"},
        "unpaid": unpaid,
    }
    facets = {
        "active": _count(active),
        "received": _count(received),
        "sales": _sum(received, "$total_paise"),
        "in_production": _count({"status": {"$nin": s.CLOSED + [s.READY, s.OUT, "ORDER_PLACED"]}}),
        "ready": _count({"status": s.READY}),
        "pending": _sum(unpaid, {"$subtract": ["$total_paise", "$paid_paise"]}),
    }
    for key, match in matches.items():
        facets[f"{key}_count"] = _count(match)
        facets[f"{key}_list"] = _list(match)
    o = (await _aggregate("orders", [{"$facet": facets}]))[0]

    groups = {"cutting": s.CUTTING, "maggam": s.MAGGAM, "stitching": s.STITCHING,
              "ready": [s.READY], "out_for_delivery": [s.OUT]}
    item_facets = {k: _sum({"status": {"$in": v}}, "$quantity") for k, v in groups.items()}
    item_facets["delivered"] = _sum({"status": s.DELIVERED, "delivered_at": window}, "$quantity")
    items = (await _aggregate("order_items", [{"$facet": item_facets}]))[0]
    collected = await _aggregate("payments", _sum({"paid_at": window}, "$amount_paise"))

    week = {"$gte": datetime.combine(today - timedelta(days=6), time.min, IST)}
    trend = await _aggregate("orders", [{"$match": {"created_at": week, "status": {"$ne": s.CANCELLED}}},
        {"$group": {"_id": {"$dateToString": {"date": "$created_at", "format": "%Y-%m-%d", "timezone": "Asia/Kolkata"}},
                    "n": {"$sum": "$total_paise"}}}, {"$sort": {"_id": 1}}])
    recent = await _aggregate("orders", [{"$sort": {"created_at": -1}}, {"$limit": 5},
        {"$lookup": {"from": "order_items", "localField": "_id", "foreignField": "order_id", "as": "g"}},
        {"$project": {"_id": 0, "id": {"$toString": "$_id"}, "order_number": 1, "customer_name": 1, "status": 1,
                      "expected_delivery_date": 1, "garments": {"$size": "$g"}}}])
    return {
        "trend": [{"day": r["_id"], "paise": r["n"]} for r in trend], "recent_orders": recent,
        "from_date": first, "to_date": last,
        "summary": {
            "active_orders": _n(o["active"]), "orders_received": _n(o["received"]),
            "in_production": _n(o["in_production"]), "ready_orders": _n(o["ready"]),
            "due_today": _n(o["due_today_count"]), "overdue": _n(o["overdue_count"]),
        },
        "money": {"sales_paise": _n(o["sales"]), "collected_paise": _n(collected),
                  "pending_paise": _n(o["pending"])},
        "production": {k: _n(v) for k, v in items.items()},
        "priorities": {k: {"count": _n(o[f"{k}_count"]), "orders": o[f"{k}_list"]} for k in matches},
    }
