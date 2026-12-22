from dataclasses import dataclass
from datetime import UTC, datetime

from app.models.entities import Batch, DeliveryWindow, DropPoint
from app.models.enums import BatchStatus, CampusStatus, OrderStatus, WindowStatus


class DomainRuleError(Exception):
    """Raised when a domain invariant or state transition rule is violated."""

    def __init__(self, message: str, status_code: int = 409) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def ensure_utc(dt: datetime) -> datetime:
    """Attach UTC tzinfo when reading naive datetimes (e.g., from SQLite test DBs)."""
    if dt.tzinfo is None:
        return dt.replace(tzinfo=UTC)
    return dt.astimezone(UTC)


ORDER_ALLOWED_TRANSITIONS: dict[OrderStatus, set[OrderStatus]] = {
    OrderStatus.CREATED: {OrderStatus.CONFIRMED, OrderStatus.CANCELLED},
    OrderStatus.CONFIRMED: {OrderStatus.BATCHED, OrderStatus.CANCELLED},
    OrderStatus.BATCHED: {OrderStatus.PREPARING, OrderStatus.CANCELLED},
    OrderStatus.PREPARING: {OrderStatus.READY, OrderStatus.FAILED, OrderStatus.REFUND_PENDING},
    OrderStatus.READY: {OrderStatus.PICKED_UP, OrderStatus.FAILED, OrderStatus.REFUND_PENDING},
    OrderStatus.PICKED_UP: {OrderStatus.AT_DROP_POINT, OrderStatus.FAILED},
    OrderStatus.AT_DROP_POINT: {
        OrderStatus.COLLECTED,
        OrderStatus.UNCOLLECTED,
        OrderStatus.EXCEPTION,
    },
    OrderStatus.COLLECTED: set(),
    OrderStatus.CANCELLED: set(),
    OrderStatus.FAILED: {OrderStatus.REFUND_PENDING},
    OrderStatus.REFUND_PENDING: set(),
    OrderStatus.UNCOLLECTED: {OrderStatus.EXCEPTION},
    OrderStatus.EXCEPTION: {OrderStatus.REFUND_PENDING},
}

BATCH_ALLOWED_TRANSITIONS: dict[BatchStatus, set[BatchStatus]] = {
    BatchStatus.FORMING: {
        BatchStatus.THRESHOLD_MET,
        BatchStatus.UNDERFILLED,
        BatchStatus.EXPIRED,
        BatchStatus.PAUSED,
        BatchStatus.FAILED,
    },
    BatchStatus.THRESHOLD_MET: {
        BatchStatus.PREPARING,
        BatchStatus.PAUSED,
        BatchStatus.FAILED,
    },
    BatchStatus.PREPARING: {
        BatchStatus.READY,
        BatchStatus.DELAYED,
        BatchStatus.PAUSED,
        BatchStatus.FAILED,
    },
    BatchStatus.DELAYED: {
        BatchStatus.READY,
        BatchStatus.PAUSED,
        BatchStatus.FAILED,
    },
    BatchStatus.READY: {
        BatchStatus.ASSIGNED,
        BatchStatus.PAUSED,
        BatchStatus.FAILED,
    },
    BatchStatus.ASSIGNED: {
        BatchStatus.PICKED_UP,
        BatchStatus.PAUSED,
        BatchStatus.FAILED,
    },
    BatchStatus.PICKED_UP: {
        BatchStatus.AT_DROP_POINT,
        BatchStatus.PAUSED,
        BatchStatus.FAILED,
    },
    BatchStatus.AT_DROP_POINT: {
        BatchStatus.COMPLETED,
        BatchStatus.PAUSED,
        BatchStatus.FAILED,
    },
    BatchStatus.PAUSED: {
        BatchStatus.FORMING,
        BatchStatus.THRESHOLD_MET,
        BatchStatus.PREPARING,
        BatchStatus.READY,
        BatchStatus.FAILED,
    },
    BatchStatus.COMPLETED: set(),
    BatchStatus.UNDERFILLED: set(),
    BatchStatus.EXPIRED: set(),
    BatchStatus.FAILED: set(),
}


def assert_order_transition(current: OrderStatus, target: OrderStatus) -> None:
    if target not in ORDER_ALLOWED_TRANSITIONS.get(current, set()):
        raise DomainRuleError(
            f"Illegal order transition: '{current.value}' -> '{target.value}'.",
            status_code=409,
        )


def assert_batch_transition(current: BatchStatus, target: BatchStatus) -> None:
    if target not in BATCH_ALLOWED_TRANSITIONS.get(current, set()):
        raise DomainRuleError(
            f"Illegal batch transition: '{current.value}' -> '{target.value}'.",
            status_code=409,
        )


@dataclass(frozen=True)
class DispatchGateResult:
    dispatchable: bool
    blocking_reasons: list[str]


def evaluate_dispatch_gate(
    batch: Batch,
    window: DeliveryWindow,
    drop_point: DropPoint | None,
    now: datetime | None = None,
) -> DispatchGateResult:
    """
    Deterministic dispatch gate:
    threshold_met AND restaurant_ready AND capacity_ok
    AND drop_point_authorised AND window_not_expired.
    """
    current_time = now or datetime.now(UTC)
    reasons: list[str] = []

    if not batch.threshold_met or batch.order_count < window.min_orders:
        remaining = max(window.min_orders - batch.order_count, 0)
        reasons.append(
            f"Minimum order threshold not met ({batch.order_count}/{window.min_orders}; "
            f"{remaining} more needed)."
        )

    if batch.status != BatchStatus.READY.value:
        reasons.append(
            f"Restaurant has not marked batch ready (current status: '{batch.status}')."
        )

    if batch.total_weight_g > window.max_weight_g:
        reasons.append(
            f"Batch weight ({batch.total_weight_g}g) exceeds limit ({window.max_weight_g}g)."
        )

    if batch.total_volume_ml > window.max_volume_ml:
        reasons.append(
            f"Batch volume ({batch.total_volume_ml}ml) exceeds limit ({window.max_volume_ml}ml)."
        )

    if (
        drop_point is None
        or not drop_point.authorised
        or drop_point.status != CampusStatus.ACTIVE.value
    ):
        reasons.append("Campus collection drop point is not active or authorised.")

    if window.status != WindowStatus.OPEN.value:
        reasons.append(f"Delivery window is not open (status: '{window.status}').")
    elif current_time > ensure_utc(window.expected_drop_at):
        reasons.append("Delivery window has expired.")

    return DispatchGateResult(dispatchable=len(reasons) == 0, blocking_reasons=reasons)