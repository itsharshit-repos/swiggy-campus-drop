from enum import StrEnum


class UserRole(StrEnum):
    STUDENT = "student"
    RESTAURANT_STAFF = "restaurant_staff"
    COLLECTION_ATTENDANT = "collection_attendant"
    CAMPUS_OPS = "campus_ops"
    PLATFORM_ADMIN = "platform_admin"


class CampusStatus(StrEnum):
    ACTIVE = "active"
    PAUSED = "paused"
    INACTIVE = "inactive"


class WindowStatus(StrEnum):
    OPEN = "open"
    CLOSED = "closed"
    PAUSED = "paused"
    CANCELLED = "cancelled"


class OrderStatus(StrEnum):
    CREATED = "created"
    CONFIRMED = "confirmed"
    BATCHED = "batched"
    PREPARING = "preparing"
    READY = "ready"
    PICKED_UP = "picked_up"
    AT_DROP_POINT = "at_drop_point"
    COLLECTED = "collected"
    CANCELLED = "cancelled"
    FAILED = "failed"
    REFUND_PENDING = "refund_pending"
    UNCOLLECTED = "uncollected"
    EXCEPTION = "exception"


class BatchStatus(StrEnum):
    FORMING = "forming"
    THRESHOLD_MET = "threshold_met"
    PREPARING = "preparing"
    READY = "ready"
    ASSIGNED = "assigned"
    PICKED_UP = "picked_up"
    AT_DROP_POINT = "at_drop_point"
    COMPLETED = "completed"
    UNDERFILLED = "underfilled"
    EXPIRED = "expired"
    DELAYED = "delayed"
    PAUSED = "paused"
    FAILED = "failed"