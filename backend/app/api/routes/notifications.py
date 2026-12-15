import secrets
from datetime import datetime
import httpx
from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel, Field
from pymongo.errors import DuplicateKeyError
from app.core.config import get_settings
from app.core.security import current_user
from app.database import mongo
from app.services import dashboard

router = APIRouter(tags=["notifications"])

class Device(BaseModel):
    token: str = Field(pattern=r"^Expo(nent)?PushToken\[.+\]$")

class Prefs(BaseModel):
    daily_enabled: bool = True
    daily_time: str = Field("09:00", pattern=r"^([01]\d|2[0-3]):[0-5]\d$")

@router.post("/devices", status_code=204)
async def register(body: Device, user: dict = Depends(current_user)):
    await mongo.get_db()["users"].update_one({"_id": user["_id"]}, {"$addToSet": {"push_tokens": body.token}})

@router.get("/notifications")
async def overview(user: dict = Depends(current_user)):
    rows = await mongo.get_db()["notifications"].find().sort("created_at", -1).limit(30).to_list()
    return {"prefs": Prefs(**user.get("prefs", {})),
            "history": [{"id": str(r["_id"]), "body": r["body"]} for r in rows]}

@router.put("/notifications/prefs", status_code=204)
async def save_prefs(body: Prefs, user: dict = Depends(current_user)):
    await mongo.get_db()["users"].update_one({"_id": user["_id"]}, {"$set": {"prefs": body.model_dump()}})

@router.post("/jobs/daily-summary")
async def daily_summary(x_cron_secret: str = Header("")):
    """Call every 15 minutes from a scheduler. Sends at most once a day."""
    secret = get_settings().cron_secret.get_secret_value()
    if not secret or not secrets.compare_digest(x_cron_secret, secret):
        raise HTTPException(401, "Not allowed")
    db = mongo.get_db()
    user = await db["users"].find_one({})
    prefs = Prefs(**(user or {}).get("prefs", {}))
    local = datetime.now(dashboard.IST)
    if not user or not user.get("push_tokens") or not prefs.daily_enabled or f"{local:%H:%M}" < prefs.daily_time:
        return {"sent": False}
    data = await dashboard.build("today", None, None)
    s, p = data["summary"], data["priorities"]
    body = (f"Due today: {s['due_today']}\nReady: {s['ready_orders']}\nIn production: {s['in_production']}\n"
            f"Overdue: {s['overdue']}\nAt stitching: {p['at_stitching']['count']}\n"
            f"Pending payments: ₹{data['money']['pending_paise'] / 100:,.0f}")
    key = f"daily-{local:%Y-%m-%d}"
    try:
        await db["notifications"].insert_one({"_id": key, "body": body, "created_at": local})
    except DuplicateKeyError:
        return {"sent": False}
    try:
        async with httpx.AsyncClient(timeout=20) as client:
            res = await client.post("https://exp.host/--/api/v2/push/send", json=[
                {"to": t, "title": "Sri Vrindavan Daily Report", "body": body, "channelId": "default"}
                for t in user["push_tokens"]])
            res.raise_for_status()
        tickets = res.json()["data"]
        dead = [t for t, r in zip(user["push_tokens"], tickets)
                if r.get("details", {}).get("error") == "DeviceNotRegistered"]
        if dead:
            await db["users"].update_one({"_id": user["_id"]}, {"$pullAll": {"push_tokens": dead}})
        if not any(r["status"] == "ok" for r in tickets):
            raise RuntimeError(f"Expo rejected the notification: {tickets}")
    except Exception:
        await db["notifications"].delete_one({"_id": key})  # retry on the next call
        raise
    return {"sent": True}
