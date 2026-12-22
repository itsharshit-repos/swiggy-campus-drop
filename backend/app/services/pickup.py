import hashlib
import hmac
import secrets
import uuid
from datetime import UTC, datetime, timedelta

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.models.entities import AuditEvent, Batch, BatchOrder, Campus, Order, PickupToken
from app.models.enums import BatchStatus, OrderStatus, UserRole
from app.security.auth import AuthenticatedUser
from app.services.state_machine import (
    DomainRuleError,
    assert_batch_transition,
    assert_order_transition,
    ensure_utc,
)

PIN_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"
PIN_LENGTH = 6
PIN_EXPIRY_MINUTES = 30
MAX_PIN_FAILED_ATTEMPTS = 5


def generate_pickup_pin() -> str:
    """Generate a high-entropy 6-character unambiguous alphanumeric pickup code."""
    return "".join(secrets.choice(PIN_ALPHABET) for _ in range(PIN_LENGTH))


def hash_pickup_pin(order_id: uuid.UUID, raw_pin: str) -> str:
    """Compute a keyed HMAC-SHA256 digest scoped to the order ID."""
    secret = settings.pin_hmac_secret
    if not secret:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="PIN_HMAC_SECRET is not configured on the server.",
        )
    normalized = raw_pin.strip().upper()
    message = f"{order_id}:{normalized}".encode()
    return hmac.new(secret.encode(), message, hashlib.sha256).hexdigest()


async def issue_student_pickup_pin(
    db: AsyncSession,
    order_id: uuid.UUID,
    actor: AuthenticatedUser,
) -> tuple[str, datetime]:
    """
    Generate and store a hashed one-time pickup PIN for the authenticated order owner.
    Plaintext is returned once over HTTPS and never persisted or logged.
    """
    result = await db.execute(select(Order).where(Order.id == order_id).with_for_update())
    order = result.scalar_one_or_none()
    if order is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found.")

    if order.student_id != actor.user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the order owner can generate a pickup PIN.",
        )

    if order.status == OrderStatus.COLLECTED.value:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Order has already been collected.",
        )

    if order.status != OrderStatus.AT_DROP_POINT.value:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                "Pickup PIN is available only after the batch arrives at the drop point "
                f"(current order status: '{order.status}')."
            ),
        )

    token_result = await db.execute(
        select(PickupToken).where(PickupToken.order_id == order.id).with_for_update()
    )
    existing_token = token_result.scalar_one_or_none()
    if existing_token is not None and existing_token.redeemed_at is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Pickup code has already been redeemed.",
        )

    raw_pin = generate_pickup_pin()
    token_hash = hash_pickup_pin(order.id, raw_pin)
    expires_at = datetime.now(UTC) + timedelta(minutes=PIN_EXPIRY_MINUTES)

    if existing_token is not None:
        existing_token.token_hash = token_hash
        existing_token.expires_at = expires_at
        existing_token.failed_attempts = 0
    else:
        db.add(
            PickupToken(
                order_id=order.id,
                token_hash=token_hash,
                expires_at=expires_at,
                failed_attempts=0,
            )
        )

    db.add(
        AuditEvent(
            actor_id=actor.user_id,
            entity_type="order",
            entity_id=order.id,
            action="pickup_pin_issued",
            reason="Authenticated student issued one-time pickup PIN",
            metadata_redacted={"expires_at": expires_at.isoformat()},
        )
    )
    await db.commit()
    return raw_pin, expires_at


async def redeem_order_pickup_pin(
    db: AsyncSession,
    order_id: uuid.UUID,
    raw_pin: str,
    actor: AuthenticatedUser,
) -> tuple[Order, Batch | None, datetime]:
    """
    Atomically verify and redeem a student's one-time pickup code.
    Enforces campus scope, expiry, attempt limits, and replay protection.
    """
    order_result = await db.execute(select(Order).where(Order.id == order_id).with_for_update())
    order = order_result.scalar_one_or_none()
    if order is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found.")

    if actor.role == UserRole.COLLECTION_ATTENDANT:
        if actor.campus_id is not None and actor.campus_id != order.campus_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Attendant is not assigned to this campus.",
            )
        if actor.drop_point_id is not None:
            campus = await db.get(Campus, order.campus_id)
            if campus is None or campus.approved_drop_point_id != actor.drop_point_id:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Attendant is not assigned to this drop point.",
                )

    token_result = await db.execute(
        select(PickupToken).where(PickupToken.order_id == order.id).with_for_update()
    )
    token = token_result.scalar_one_or_none()

    if order.status == OrderStatus.COLLECTED.value or (
        token is not None and token.redeemed_at is not None
    ):
        db.add(
            AuditEvent(
                actor_id=actor.user_id,
                entity_type="order",
                entity_id=order.id,
                action="pickup_pin_replay_rejected",
                reason="Duplicate redemption attempt rejected",
                metadata_redacted={},
            )
        )
        await db.commit()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Pickup code already redeemed; replay attempt rejected.",
        )

    if order.status != OrderStatus.AT_DROP_POINT.value:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Order is not at the drop point (status: '{order.status}').",
        )

    if token is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid pickup code or student has not generated a code yet.",
        )

    if token.failed_attempts >= MAX_PIN_FAILED_ATTEMPTS:
        db.add(
            AuditEvent(
                actor_id=actor.user_id,
                entity_type="order",
                entity_id=order.id,
                action="pickup_pin_locked_out",
                reason="Attempt limit reached for pickup code",
                metadata_redacted={"failed_attempts": token.failed_attempts},
            )
        )
        await db.commit()
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many failed PIN attempts. Ask the student to issue a fresh code.",
        )

    now = datetime.now(UTC)
    if now > ensure_utc(token.expires_at):
        db.add(
            AuditEvent(
                actor_id=actor.user_id,
                entity_type="order",
                entity_id=order.id,
                action="pickup_pin_expired",
                reason="Expired pickup code presented",
                metadata_redacted={},
            )
        )
        await db.commit()
        raise HTTPException(
            status_code=status.HTTP_410_GONE,
            detail="Pickup code has expired. Ask the student to generate a new code.",
        )

    candidate_hash = hash_pickup_pin(order.id, raw_pin)
    if not hmac.compare_digest(token.token_hash, candidate_hash):
        token.failed_attempts += 1
        db.add(
            AuditEvent(
                actor_id=actor.user_id,
                entity_type="order",
                entity_id=order.id,
                action="pickup_pin_failed",
                reason="Invalid pickup code entered",
                metadata_redacted={"failed_attempts": token.failed_attempts},
            )
        )
        await db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid pickup code.",
        )

    try:
        assert_order_transition(OrderStatus(order.status), OrderStatus.COLLECTED)
    except DomainRuleError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc

    token.redeemed_at = now
    order.status = OrderStatus.COLLECTED.value

    db.add(
        AuditEvent(
            actor_id=actor.user_id,
            entity_type="order",
            entity_id=order.id,
            action="pickup_pin_redeemed",
            reason="One-time pickup code verified and order handed off",
            metadata_redacted={"redeemed_at": now.isoformat()},
        )
    )

    # Mark batch completed automatically if all orders in it have been collected
    link_result = await db.execute(
        select(BatchOrder.batch_id).where(BatchOrder.order_id == order.id)
    )
    batch_id = link_result.scalar_one_or_none()
    batch: Batch | None = None

    if batch_id is not None:
        batch_result = await db.execute(
            select(Batch).where(Batch.id == batch_id).with_for_update()
        )
        batch = batch_result.scalar_one_or_none()
        if batch is not None and batch.status == BatchStatus.AT_DROP_POINT.value:
            remaining_result = await db.execute(
                select(Order.id)
                .join(BatchOrder, BatchOrder.order_id == Order.id)
                .where(
                    BatchOrder.batch_id == batch.id,
                    Order.status != OrderStatus.COLLECTED.value,
                )
                .limit(1)
            )
            if remaining_result.scalar_one_or_none() is None:
                assert_batch_transition(BatchStatus.AT_DROP_POINT, BatchStatus.COMPLETED)
                batch.status = BatchStatus.COMPLETED.value

    await db.commit()
    return order, batch, now