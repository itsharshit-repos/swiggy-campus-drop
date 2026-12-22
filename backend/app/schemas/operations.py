import uuid
from datetime import date, datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field


class DemoTokenRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    role: Literal["student", "restaurant_staff", "campus_ops", "collection_attendant"]


class ProfileSummary(BaseModel):
    user_id: uuid.UUID
    display_name: str
    role: str
    campus_id: uuid.UUID | None
    restaurant_id: uuid.UUID | None
    drop_point_id: uuid.UUID | None


class DemoTokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in_seconds: int
    profile: ProfileSummary


class RestaurantBatchStatusRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: Literal["preparing", "ready", "delayed"]


class RiderSimulationRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    action: Literal["pickup", "arrive"]


class BatchOverrideRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: Literal["paused", "underfilled", "failed", "forming", "threshold_met"]
    reason: str = Field(min_length=5, max_length=300)


class RedeemPinRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    pin: str = Field(min_length=4, max_length=12)


class PickupPinResponse(BaseModel):
    order_id: uuid.UUID
    pickup_pin: str
    expires_at: datetime
    note: str


class RedeemPinResponse(BaseModel):
    order_id: uuid.UUID
    order_status: str
    batch_id: uuid.UUID | None
    batch_status: str | None
    redeemed_at: datetime


class PrepItemSummary(BaseModel):
    item_name: str
    total_quantity: int


class ManifestOrderSummary(BaseModel):
    order_id: uuid.UUID
    package_label: str
    short_code: str
    status: str
    items_summary: list[str]
    item_total_paise: int
    student_display_name: str | None = None
    pin_issued: bool = False
    pin_redeemed: bool = False


class BatchManifestResponse(BaseModel):
    batch_id: uuid.UUID
    campus_id: uuid.UUID
    restaurant_id: uuid.UUID
    restaurant_name: str
    window_id: uuid.UUID
    window_label: str
    drop_point_name: str
    service_date: date
    status: str
    order_count: int
    min_orders: int
    threshold_met: bool
    total_weight_g: int
    max_weight_g: int
    total_volume_ml: int
    max_volume_ml: int
    dispatchable: bool
    blocking_reasons: list[str]
    ready_at: datetime | None
    picked_up_at: datetime | None
    dropped_at: datetime | None
    prep_totals: list[PrepItemSummary]
    orders: list[ManifestOrderSummary]


class AuditEventResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    actor_id: uuid.UUID | None
    entity_type: str
    entity_id: uuid.UUID
    action: str
    reason: str
    metadata_redacted: dict[str, Any]
    created_at: datetime


class OpsMetricsResponse(BaseModel):
    total_batches: int
    dispatched_batches: int
    completed_batches: int
    batch_fill_rate_pct: float
    average_batch_size: float
    total_orders: int
    collected_orders: int
    collection_completion_pct: float
    recent_audit_events: list[AuditEventResponse]