import uuid
from collections import Counter
from datetime import UTC, datetime

from fastapi import HTTPException, status
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.entities import (
    AuditEvent,
    Batch,
    BatchOrder,
    Campus,
    DeliveryWindow,
    DropPoint,
    Order,
    PickupToken,
    Profile,
    Restaurant,
)
from app.models.enums import BatchStatus, OrderStatus, UserRole
from app.schemas.operations import (
    AuditEventResponse,
    BatchManifestResponse,
    ManifestOrderSummary,
    OpsMetricsResponse,
    PrepItemSummary,
)
from app.security.auth import AuthenticatedUser
from app.services.state_machine import (
    DomainRuleError,
    assert_batch_transition,
    assert_order_transition,
    evaluate_dispatch_gate,
)


async def build_batch_manifest(
    db: AsyncSession,
    batch: Batch,
    include_student_name: bool = False,
) -> BatchManifestResponse:
    """Assemble full batch manifest, prep totals, and dispatch gate evaluation."""
    window = await db.get(DeliveryWindow, batch.window_id)
    restaurant = await db.get(Restaurant, batch.restaurant_id)
    campus = await db.get(Campus, batch.campus_id)
    if window is None or restaurant is None or campus is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Batch references missing campus, restaurant, or window.",
        )

    drop_point = (
        await db.get(DropPoint, campus.approved_drop_point_id)
        if campus.approved_drop_point_id is not None
        else None
    )
    gate = evaluate_dispatch_gate(batch=batch, window=window, drop_point=drop_point)

    order_rows = await db.execute(
        select(Order, Profile.display_name)
        .join(BatchOrder, BatchOrder.order_id == Order.id)
        .join(Profile, Profile.id == Order.student_id)
        .options(selectinload(Order.items))
        .where(BatchOrder.batch_id == batch.id)
        .order_by(Order.created_at.asc())
    )
    rows = order_rows.all()

    order_ids = [order.id for order, _ in rows]
    tokens_by_order: dict[uuid.UUID, PickupToken] = {}
    if order_ids:
        token_result = await db.execute(
            select(PickupToken).where(PickupToken.order_id.in_(order_ids))
        )
        tokens_by_order = {tok.order_id: tok for tok in token_result.scalars().all()}

    prep_counter: Counter[str] = Counter()
    manifest_orders: list[ManifestOrderSummary] = []

    for index, (order, student_name) in enumerate(rows, start=1):
        summary_lines: list[str] = []
        for item in order.items:
            prep_counter[item.item_name_snapshot] += item.quantity
            summary_lines.append(f"{item.item_name_snapshot} x{item.quantity}")

        token = tokens_by_order.get(order.id)
        manifest_orders.append(
            ManifestOrderSummary(
                order_id=order.id,
                package_label=f"PKG-{index:02d}",
                short_code=order.id.hex[:-6].upper(),
                status=order.status,
                items_summary=summary_lines,
                item_total_paise=order.item_total_paise,
                student_display_name=student_name if include_student_name else None,
                pin_issued=token is not None,
                pin_redeemed=token is not None and token.redeemed_at is not None,
            )
        )

    prep_totals = [
        PrepItemSummary(item_name=name, total_quantity=qty)
        for name, qty in sorted(prep_counter.items())
    ]

    return BatchManifestResponse(
        batch_id=batch.id,
        campus_id=batch.campus_id,
        restaurant_id=batch.restaurant_id,
        restaurant_name=restaurant.name,
        window_id=batch.window_id,
        window_label=window.label,
        drop_point_name=drop_point.name if drop_point else "Unassigned Drop Point",
        service_date=batch.service_date,
        status=batch.status,
        order_count=batch.order_count,
        min_orders=window.min_orders,
        threshold_met=batch.threshold_met,
        total_weight_g=batch.total_weight_g,
        max_weight_g=window.max_weight_g,
        total_volume_ml=batch.total_volume_ml,
        max_volume_ml=window.max_volume_ml,
        dispatchable=gate.dispatchable,
        blocking_reasons=gate.blocking_reasons,
        ready_at=batch.ready_at,
        picked_up_at=batch.picked_up_at,
        dropped_at=batch.dropped_at,
        prep_totals=prep_totals,
        orders=manifest_orders,
    )


async def _sync_batch_order_statuses(
    db: AsyncSession,
    batch_id: uuid.UUID,
    allowed_current: set[OrderStatus],
    target: OrderStatus,
) -> int:
    result = await db.execute(
        select(Order)
        .join(BatchOrder, BatchOrder.order_id == Order.id)
        .where(BatchOrder.batch_id == batch_id)
        .with_for_update()
    )
    updated = 0
    for order in result.scalars().all():
        current = OrderStatus(order.status)
        if current in allowed_current:
            assert_order_transition(current, target)
            order.status = target.value
            updated += 1
    return updated


async def update_restaurant_batch_status(
    db: AsyncSession,
    batch_id: uuid.UUID,
    target_status: BatchStatus,
    actor: AuthenticatedUser,
) -> BatchManifestResponse:
    """Allow scoped restaurant staff to mark their batch preparing, delayed, or ready."""
    result = await db.execute(select(Batch).where(Batch.id == batch_id).with_for_update())
    batch = result.scalar_one_or_none()
    if batch is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Batch not found.")

    if actor.role == UserRole.RESTAURANT_STAFF and actor.restaurant_id != batch.restaurant_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only update batches belonging to your assigned restaurant.",
        )

    try:
        assert_batch_transition(BatchStatus(batch.status), target_status)
    except DomainRuleError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc

    batch.status = target_status.value
    if target_status == BatchStatus.PREPARING:
        await _sync_batch_order_statuses(
            db, batch.id, {OrderStatus.BATCHED}, OrderStatus.PREPARING
        )
    elif target_status == BatchStatus.READY:
        batch.ready_at = datetime.now(UTC)
        await _sync_batch_order_statuses(
            db, batch.id, {OrderStatus.PREPARING}, OrderStatus.READY
        )

    db.add(
        AuditEvent(
            actor_id=actor.user_id,
            entity_type="batch",
            entity_id=batch.id,
            action=f"restaurant_marked_{target_status.value}",
            reason="Restaurant operator updated kitchen preparation state",
            metadata_redacted={"status": batch.status},
        )
    )
    await db.commit()
    return await build_batch_manifest(db, batch, include_student_name=False)


async def dispatch_batch_for_ops(
    db: AsyncSession,
    batch_id: uuid.UUID,
    actor: AuthenticatedUser,
) -> BatchManifestResponse:
    """Enforce deterministic dispatch gate before assigning a simulated rider."""
    result = await db.execute(select(Batch).where(Batch.id == batch_id).with_for_update())
    batch = result.scalar_one_or_none()
    if batch is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Batch not found.")

    if (
        actor.role == UserRole.CAMPUS_OPS
        and actor.campus_id is not None
        and actor.campus_id != batch.campus_id
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Ops user is not assigned to this campus.",
        )

    window = await db.get(DeliveryWindow, batch.window_id)
    campus = await db.get(Campus, batch.campus_id)
    if window is None or campus is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Batch configuration not found.",
        )

    drop_point = (
        await db.get(DropPoint, campus.approved_drop_point_id)
        if campus.approved_drop_point_id is not None
        else None
    )
    gate = evaluate_dispatch_gate(batch=batch, window=window, drop_point=drop_point)
    if not gate.dispatchable:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Dispatch blocked: " + " | ".join(gate.blocking_reasons),
        )

    try:
        assert_batch_transition(BatchStatus(batch.status), BatchStatus.ASSIGNED)
    except DomainRuleError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc

    batch.status = BatchStatus.ASSIGNED.value
    db.add(
        AuditEvent(
            actor_id=actor.user_id,
            entity_type="batch",
            entity_id=batch.id,
            action="ops_dispatched_batch",
            reason="All dispatch gate checks passed; simulated rider assigned",
            metadata_redacted={"order_count": batch.order_count, "simulated_rider": True},
        )
    )
    await db.commit()
    return await build_batch_manifest(db, batch, include_student_name=True)


async def simulate_rider_progression(
    db: AsyncSession,
    batch_id: uuid.UUID,
    action: str,
    actor: AuthenticatedUser,
) -> BatchManifestResponse:
    """Advance simulated rider from assigned -> picked_up -> at_drop_point."""
    result = await db.execute(select(Batch).where(Batch.id == batch_id).with_for_update())
    batch = result.scalar_one_or_none()
    if batch is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Batch not found.")

    if (
        actor.role == UserRole.CAMPUS_OPS
        and actor.campus_id is not None
        and actor.campus_id != batch.campus_id
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Ops user is not assigned to this campus.",
        )

    now = datetime.now(UTC)
    try:
        if action == "pickup":
            assert_batch_transition(BatchStatus(batch.status), BatchStatus.PICKED_UP)
            batch.status = BatchStatus.PICKED_UP.value
            batch.picked_up_at = now
            await _sync_batch_order_statuses(
                db, batch.id, {OrderStatus.READY}, OrderStatus.PICKED_UP
            )
            audit_action = "simulated_rider_picked_up"
        elif action == "arrive":
            assert_batch_transition(BatchStatus(batch.status), BatchStatus.AT_DROP_POINT)
            batch.status = BatchStatus.AT_DROP_POINT.value
            batch.dropped_at = now
            await _sync_batch_order_statuses(
                db, batch.id, {OrderStatus.PICKED_UP}, OrderStatus.AT_DROP_POINT
            )
            audit_action = "simulated_rider_arrived_drop_point"
        else:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Unknown rider simulation action.",
            )
    except DomainRuleError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc

    db.add(
        AuditEvent(
            actor_id=actor.user_id,
            entity_type="batch",
            entity_id=batch.id,
            action=audit_action,
            reason="Simulated delivery partner milestone recorded",
            metadata_redacted={"status": batch.status, "simulated_rider": True},
        )
    )
    await db.commit()
    return await build_batch_manifest(db, batch, include_student_name=True)


async def override_batch_for_ops(
    db: AsyncSession,
    batch_id: uuid.UUID,
    target_status: BatchStatus,
    reason: str,
    actor: AuthenticatedUser,
) -> BatchManifestResponse:
    """Apply an audited operational override (pause, underfilled, fail, resume)."""
    result = await db.execute(select(Batch).where(Batch.id == batch_id).with_for_update())
    batch = result.scalar_one_or_none()
    if batch is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Batch not found.")

    if (
        actor.role == UserRole.CAMPUS_OPS
        and actor.campus_id is not None
        and actor.campus_id != batch.campus_id
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Ops user is not assigned to this campus.",
        )

    try:
        assert_batch_transition(BatchStatus(batch.status), target_status)
    except DomainRuleError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc

    previous_status = batch.status
    batch.status = target_status.value

    db.add(
        AuditEvent(
            actor_id=actor.user_id,
            entity_type="batch",
            entity_id=batch.id,
            action="ops_manual_override",
            reason=reason.strip(),
            metadata_redacted={"from": previous_status, "to": batch.status},
        )
    )
    await db.commit()
    return await build_batch_manifest(db, batch, include_student_name=True)


async def compute_ops_metrics(
    db: AsyncSession,
    actor: AuthenticatedUser,
) -> OpsMetricsResponse:
    """Aggregate operational fill rate, batch size, collection completion, and audit trail."""
    batch_stmt = select(Batch)
    order_stmt = select(Order)
    if actor.role == UserRole.CAMPUS_OPS and actor.campus_id is not None:
        batch_stmt = batch_stmt.where(Batch.campus_id == actor.campus_id)
        order_stmt = order_stmt.where(Order.campus_id == actor.campus_id)

    batches = list((await db.execute(batch_stmt)).scalars().all())
    orders = list((await db.execute(order_stmt)).scalars().all())

    dispatched_states = {
        BatchStatus.ASSIGNED.value,
        BatchStatus.PICKED_UP.value,
        BatchStatus.AT_DROP_POINT.value,
        BatchStatus.COMPLETED.value,
    }
    total_batches = len(batches)
    dispatched = [b for b in batches if b.status in dispatched_states]
    completed = [b for b in batches if b.status == BatchStatus.COMPLETED.value]

    fill_rate = round((len(dispatched) / total_batches) * 100, 1) if total_batches else 0.0
    avg_size = (
        round(sum(b.order_count for b in batches) / total_batches, 1) if total_batches else 0.0
    )

    total_orders = len(orders)
    collected_orders = sum(1 for o in orders if o.status == OrderStatus.COLLECTED.value)
    collection_pct = (
        round((collected_orders / total_orders) * 100, 1) if total_orders else 0.0
    )

    audit_result = await db.execute(
        select(AuditEvent).order_by(desc(AuditEvent.created_at)).limit(20)
    )
    recent_audits = [
        AuditEventResponse.model_validate(evt) for evt in audit_result.scalars().all()
    ]

    return OpsMetricsResponse(
        total_batches=total_batches,
        dispatched_batches=len(dispatched),
        completed_batches=len(completed),
        batch_fill_rate_pct=fill_rate,
        average_batch_size=avg_size,
        total_orders=total_orders,
        collected_orders=collected_orders,
        collection_completion_pct=collection_pct,
        recent_audit_events=recent_audits,
    )