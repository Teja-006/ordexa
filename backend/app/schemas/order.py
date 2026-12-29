from datetime import date
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.schemas.customer import CustomerIn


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
    customer_id: str | None = None
    new_customer: CustomerIn | None = None
    request_id: str | None = Field(None, max_length=64)
    expected_delivery_date: date
    bill_number: str = Field("", max_length=100)
    delivery_method: Literal["PICKUP", "HOME"] = "PICKUP"
    notes: str = Field("", max_length=1000)
    discount_paise: int = Field(0, ge=0)
    gst_percent: float = Field(0, ge=0, le=28)
    items: list[ItemIn] = Field(min_length=1, max_length=50)
    advance: PaymentIn | None = None
    reference_image_url: str = Field("", max_length=2000)
    reference_image_public_id: str = Field("", max_length=300)
    fabric_image_urls: list[str] = Field(default_factory=list, max_length=20)
    fabric_image_public_ids: list[str] = Field(default_factory=list, max_length=20)
    measurements: dict[str, str] = Field(default_factory=dict)
    workflow_stages: list[str] = Field(default_factory=list, max_length=20)

    @model_validator(mode="after")
    def one_customer(self):
        if bool(self.customer_id) == bool(self.new_customer):
            raise ValueError("Give either customer_id or new_customer")
        return self


class StageIn(BaseModel):
    status: Literal[
        "ORDER_PLACED",
        "CUTTING",
        "MAGGAM",
        "STITCHING",
        "READY_FOR_DELIVERY",
    ]
    worker: str = Field("", max_length=100)
    note: str = Field("", max_length=500)


class WorkflowStageIn(BaseModel):
    stage_index: int = Field(ge=0, le=19)


class CancelIn(BaseModel):
    reason: str = Field(min_length=3, max_length=500)
    note: str = Field("", max_length=500)