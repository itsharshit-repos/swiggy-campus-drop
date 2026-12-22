import uuid

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.entities import AuditEvent, Batch, BatchOrder, DeliveryWindow, Order
from app.models.enums import BatchStatus, OrderStatus
from app.services.state_machine import (
    DomainRuleError,
    assert_batch_transition,
    assert_order_transition,
)


async def _find_or_create_locked_batch(
    db: AsyncSession,
    window: DeliveryWindow,
) -> Batch:
    """
    Lock the batch row for (campus, restaurant, window, service_date), 
    creating it safely if new.
    """
    stmt = (
        select(Batch)
        .where(
            Batch.campus_id == window.campus_id,
            Batch.restaurant_id == window.restaurant_id,
            Batch.window_id == window.id,
            Batch.service_date == window.service_date,
        )
        .with_for_update()
    )

    result = await db.execute(stmt)
    batch = result.scalar_one_or_none()
    if batch is not None:
        return batch

    # Savepoint safely handles two concurrent first-orders racing to create the same batch key
    try:
        async with db.begin_nested():
            batch = Batch(
                campus_id=window.campus_id,
                restaurant_id=window.restaurant_id,
                window_id=window.id,
                service_date=window.service_date,
                status=BatchStatus.FORMING.value,
                order_count=0,
                total_weight_g=0,
                total_volume_ml=0,
                threshold_met=False,
            )
            db.add(batch)
            await db.flush()
    except IntegrityError:
        result = await db.execute(stmt)
        batch = result.scalar_one()

    return batch


async def assign_order_to_batch(
    db: AsyncSession,
    order: Order,
    window: DeliveryWindow,
    actor_id: uuid.UUID,
) -> Batch:
    """
    Atomically assign a confirmed order to its matching batch inside an active DB transaction.
    Enforces single-batch membership, weight/volume capacity limits, and threshold updates.
    """
    existing_link = await db.execute(select(BatchOrder).where(BatchOrder.order_id == order.id))
    if existing_link.scalar_one_or_none() is not None:
        raise DomainRuleError("Order is already assigned to a batch.", status_code=409)

    batch = await _find_or_create_locked_batch(db, window)

    if batch.status not in {BatchStatus.FORMING.value, BatchStatus.THRESHOLD_MET.value}:
        raise DomainRuleError(
            f"Batch is no longer accepting new orders (status: '{batch.status}').",
            status_code=409,
        )

    projected_weight = batch.total_weight_g + order.total_weight_g
    projected_volume = batch.total_volume_ml + order.total_volume_ml

    if projected_weight > window.max_weight_g:
        raise DomainRuleError(
            "Batch weight capacity reached for this delivery window.",
            status_code=409,
        )
    if projected_volume > window.max_volume_ml:
        raise DomainRuleError(
            "Batch volume capacity reached for this delivery window.",
            status_code=409,
        )

    assert_order_transition(OrderStatus(order.status), OrderStatus.BATCHED)

    db.add(BatchOrder(batch_id=batch.id, order_id=order.id))
    batch.order_count += 1
    batch.total_weight_g = projected_weight
    batch.total_volume_ml = projected_volume
    batch.threshold_met = batch.order_count >= window.min_orders

    if batch.threshold_met and batch.status == BatchStatus.FORMING.value:
        assert_batch_transition(BatchStatus.FORMING, BatchStatus.THRESHOLD_MET)
        batch.status = BatchStatus.THRESHOLD_MET.value

    order.status = OrderStatus.BATCHED.value

    db.add(
        AuditEvent(
            actor_id=actor_id,
            entity_type="batch",
            entity_id=batch.id,
            action="order_assigned_to_batch",
            reason="Confirmed student order grouped into scheduled batch",
            metadata_redacted={
                "order_count": batch.order_count,
                "threshold_met": batch.threshold_met,
                "status": batch.status,
            },
        )
    )
    await db.flush()
    return batch
