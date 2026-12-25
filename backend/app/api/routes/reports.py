from datetime import date, datetime, time, timedelta
from io import BytesIO
from typing import Literal
from fastapi import APIRouter, Depends, HTTPException, Query, Response
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Table
from app.core.security import require_roles
from app.database import mongo
from app.models import stages as s
from app.services.dashboard import IST

router = APIRouter(tags=["reports"], dependencies=[Depends(require_roles("owner"))])
FORMATS = {"day": "%Y-%m-%d", "week": "%G-W%V", "month": "%Y-%m"}

async def rows(collection: str, pipeline: list) -> list:
    return await (await mongo.get_db()[collection].aggregate(pipeline)).to_list()

def money(paise) -> str:
    return f"Rs. {paise / 100:,.2f}"

async def build(start: date, end: date, group: str) -> list:
    window = {"$gte": datetime.combine(start, time.min, IST),
              "$lt": datetime.combine(end + timedelta(days=1), time.min, IST)}
    today = datetime.now(IST).date().isoformat()
    valid = {"status": {"$ne": s.CANCELLED}}

    async def series(collection, field, value, match):
        data = await rows(collection, [{"$match": {field: window, **match}}, {"$group": {
            "_id": {"$dateToString": {"date": f"${field}", "format": FORMATS[group], "timezone": "Asia/Kolkata"}},
            "n": {"$sum": value}}}, {"$sort": {"_id": 1}}])
        total = sum(r["n"] for r in data)
        return [[r["_id"], money(r["n"])] for r in data] + [["Total", money(total)]]

    orders = mongo.get_db()["orders"]
    active = {"status": {"$nin": s.CLOSED}}
    outstanding = await rows("orders", [{"$match": valid}, {"$group": {
        "_id": None, "n": {"$sum": {"$subtract": ["$total_paise", "$paid_paise"]}}}}])
    duration = await rows("orders", [{"$match": {"ready_at": window, **valid}}, {"$group": {
        "_id": None, "count": {"$sum": 1}, "ms": {"$avg": {"$subtract": ["$ready_at", "$created_at"]}}}}])
    stages = await rows("order_items", [{"$match": active}, {"$group": {
        "_id": "$status", "n": {"$sum": "$quantity"}}}, {"$sort": {"_id": 1}}])
    methods = await rows("payments", [{"$match": {"paid_at": window}}, {"$group": {
        "_id": "$method", "n": {"$sum": "$amount_paise"}}}])
    workload = lambda group_: sum(r["n"] for r in stages if r["_id"] in group_)
    return [
        {"title": "Sales", "rows": await series("orders", "created_at", "$total_paise", valid)},
        {"title": "Collections", "rows": await series("payments", "paid_at", "$amount_paise", {})},
        {"title": "Collections by method", "rows": [[r["_id"], money(r["n"])] for r in methods]},
        {"title": "Outstanding now", "rows": [["Balance", money(outstanding[0]["n"] if outstanding else 0)]]},
        {"title": "Garments by stage now", "rows": [[r["_id"].replace("_", " ").title(), r["n"]] for r in stages]},
        {"title": "Production", "rows": [
            ["Maggam workload", workload(s.MAGGAM)], ["Stitching workload", workload(s.STITCHING)],
            ["Orders completed in period", duration[0]["count"] if duration else 0],
            ["Average days to ready", round(duration[0]["ms"] / 86_400_000, 1) if duration else "No data"]]},
        {"title": "Delivery", "rows": [
            ["Delivered in period", await orders.count_documents({"delivered_at": window})],
            ["Pending", await orders.count_documents(active)],
            ["Overdue", await orders.count_documents({**active, "expected_delivery_date": {"$lt": today}})]]},
    ]

@router.get("/reports")
async def report(start: date = Query(alias="from"), end: date = Query(alias="to"),
                 group: Literal["day", "week", "month"] = "day", format: Literal["json", "pdf"] = "json"):
    if start > end:
        raise HTTPException(422, "Start date is after end date")
    sections = await build(start, end, group)
    if format == "json":
        return sections
    style, out = getSampleStyleSheet(), BytesIO()
    story = [Paragraph(f"Sri Vrindavan report: {start} to {end}", style["Title"])]
    for section in sections:
        story.append(Paragraph(section["title"], style["Heading2"]))
        if section["rows"]:
            story.append(Table(section["rows"], colWidths=[220, 150]))
    SimpleDocTemplate(out).build(story)
    return Response(out.getvalue(), media_type="application/pdf")
