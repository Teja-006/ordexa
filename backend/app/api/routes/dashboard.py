from datetime import date
from typing import Literal
from fastapi import APIRouter, Depends, HTTPException, Query
from app.core.security import current_user
from app.services import dashboard

router = APIRouter(tags=["dashboard"], dependencies=[Depends(current_user)])

@router.get("/dashboard")
async def get_dashboard(period: Literal["today", "week", "month", "custom"] = "today",
                        start: date | None = Query(None, alias="from"),
                        end: date | None = Query(None, alias="to")):
    try:
        return await dashboard.build(period, start, end)
    except ValueError as e:
        raise HTTPException(422, str(e))
