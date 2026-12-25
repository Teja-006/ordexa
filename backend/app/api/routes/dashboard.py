from datetime import date
from typing import Literal
from fastapi import APIRouter, Depends, HTTPException, Query
from app.core.security import current_user
from app.services import dashboard

router = APIRouter(tags=["dashboard"], dependencies=[Depends(current_user)])

@router.get("/dashboard")
async def get_dashboard(user: dict = Depends(current_user),
                        period: Literal["today", "week", "month", "custom"] = "today",
                        start: date | None = Query(None, alias="from"),
                        end: date | None = Query(None, alias="to")):
    try:
        data = await dashboard.build(period, start, end)
        role = user.get("role", "staff")
        if role != "owner":
            data.pop("money", None)
        if role == "developer":
            data.pop("trend", None)
            data["recent_orders"] = []
            for priority in data.get("priorities", {}).values():
                priority["orders"] = []
        return data
    except ValueError as e:
        raise HTTPException(422, str(e))
