from datetime import date
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field

class ItemIn(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    name: str = Field(min_length=1, max_length=100)
    category: str = ""
    fabric: str = ""
    colour: str = ""
    size: str = ""
    measurements: str = Field("", max_length=1000)
    instructions: str = Field("", max_length=1000)
    quantity: int = Field(ge=1, le=500)
    rate_paise: int = Field(ge=0)
    extra_paise: int = Field(0, ge=0)
    maggam: bool = False

class PaymentIn(BaseModel):
    amount_paise: int = Field(gt=0)
    method: Literal["CASH", "UPI", "BANK", "OTHER"]
    reference: str = Field("", max_length=100)
    idempotency_key: str = Field(min_length=8, max_length=64)

class OrderIn(BaseModel):
    customer_id: str
    expected_delivery_date: date
    delivery_method: Literal["PICKUP", "HOME"] = "PICKUP"
    notes: str = Field("", max_length=1000)
    discount_paise: int = Field(0, ge=0)
    gst_percent: float = Field(0, ge=0, le=28)
    items: list[ItemIn] = Field(min_length=1, max_length=50)
    advance: PaymentIn | None = None

class StageIn(BaseModel):
    status: str
    worker: str = Field("", max_length=100)
    note: str = Field("", max_length=500)

class DeliveryIn(BaseModel):
    status: Literal["OUT_FOR_DELIVERY", "DELIVERED"]

class CancelIn(BaseModel):
    reason: str = Field(min_length=3, max_length=500)
