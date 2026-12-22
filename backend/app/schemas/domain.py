import uuid
from datetime import date, datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class CampusResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    city: str
    status: str
    timezone: str
    approved_drop_point_id: uuid.UUID | None


class DeliveryWindowResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    campus_id: uuid.UUID
    restaurant_id: uuid.UUID
    service_date: date
    label: str
    cutoff_at: datetime
    expected_drop_at: datetime
    status: str
    min_orders: int
    max_weight_g: int
    max_volume_ml: int
    drop_fee_paise: int


class RestaurantResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    cuisine: str
    rating: float
    campus_id: uuid.UUID
    active: bool
    prep_capacity: int
    image_url: str | None


class MenuItemResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    restaurant_id: uuid.UUID
    name: str
    description: str
    category: str
    is_veg: bool
    price_paise: int
    available: bool
    package_weight_g: int
    package_volume_ml: int


class CreateOrderItemRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    menu_item_id: uuid.UUID
    quantity: int = Field(ge=1, le=20)
    options: dict[str, Any] = Field(default_factory=dict)


class CreateOrderRequest(BaseModel):
    """Strict allowlist: never accepts student_id, status, or price from client."""

    model_config = ConfigDict(extra="forbid")

    campus_id: uuid.UUID
    restaurant_id: uuid.UUID
    window_id: uuid.UUID
    items: list[CreateOrderItemRequest] = Field(min_length=1, max_length=25)


class OrderItemResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    menu_item_id: uuid.UUID
    item_name_snapshot: str
    unit_price_paise: int
    quantity: int
    options_json: dict[str, Any]


class OrderResponse(BaseModel):
    id: uuid.UUID
    student_id: uuid.UUID
    campus_id: uuid.UUID
    restaurant_id: uuid.UUID
    window_id: uuid.UUID
    batch_id: uuid.UUID | None
    status: str
    item_total_paise: int
    drop_fee_paise: int
    total_paise: int
    total_weight_g: int
    total_volume_ml: int
    created_at: datetime
    items: list[OrderItemResponse]


class BatchProgressResponse(BaseModel):
    """Aggregate batch progress ONLY — never exposes other students' PII or order IDs."""

    batch_id: uuid.UUID
    campus_id: uuid.UUID
    restaurant_id: uuid.UUID
    window_id: uuid.UUID
    service_date: date
    status: str
    order_count: int
    min_orders: int
    orders_remaining: int
    threshold_met: bool
    total_weight_g: int
    max_weight_g: int
    total_volume_ml: int
    max_volume_ml: int
    dispatchable: bool
    blocking_reasons: list[str]