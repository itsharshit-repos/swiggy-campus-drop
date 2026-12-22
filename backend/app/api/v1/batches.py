import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.models.entities import Batch, Campus, DeliveryWindow, DropPoint
from app.schemas.domain import BatchProgressResponse
from app.services.state_machine import evaluate_dispatch_gate

router = APIRouter(prefix="/batches", tags=["batches"])


async def _serialize_batch_progress(
    db: AsyncSession,
    batch: Batch,
) -> BatchProgressResponse:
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

    return BatchProgressResponse(
        batch_id=batch.id,
        campus_id=batch.campus_id,
        restaurant_id=batch.restaurant_id,
        window_id=batch.window_id,
        service_date=batch.service_date,
        status=batch.status,
        order_count=batch.order_count,
        min_orders=window.min_orders,
        orders_remaining=max(window.min_orders - batch.order_count, 0),
        threshold_met=batch.threshold_met,
        total_weight_g=batch.total_weight_g,
        max_weight_g=window.max_weight_g,
        total_volume_ml=batch.total_volume_ml,
        max_volume_ml=window.max_volume_ml,
        dispatchable=gate.dispatchable,
        blocking_reasons=gate.blocking_reasons,
    )


@router.get("/{batch_id}/progress", response_model=BatchProgressResponse)
async def get_batch_progress(
    batch_id: uuid.UUID,
    db: Annotated[AsyncSession, Depends(get_db)],
) -> BatchProgressResponse:
    """Return aggregate counts, capacity usage, and dispatch gate status without any student PII."""
    batch = await db.get(Batch, batch_id)
    if batch is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Batch not found.")
    return await _serialize_batch_progress(db, batch)


@router.get("/by-window/{window_id}", response_model=BatchProgressResponse)
async def get_batch_progress_by_window(
    window_id: uuid.UUID,
    db: Annotated[AsyncSession, Depends(get_db)],
) -> BatchProgressResponse:
    """Return active batch progress for a delivery window, or empty forming defaults if none yet."""
    window = await db.get(DeliveryWindow, window_id)
    if window is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Delivery window not found.",
        )

    result = await db.execute(
        select(Batch).where(
            Batch.window_id == window.id,
            Batch.service_date == window.service_date,
        )
    )
    batch = result.scalar_one_or_none()
    if batch is not None:
        return await _serialize_batch_progress(db, batch)

    return BatchProgressResponse(
        batch_id=uuid.UUID(int=0),
        campus_id=window.campus_id,
        restaurant_id=window.restaurant_id,
        window_id=window.id,
        service_date=window.service_date,
        status="forming",
        order_count=0,
        min_orders=window.min_orders,
        orders_remaining=window.min_orders,
        threshold_met=False,
        total_weight_g=0,
        max_weight_g=window.max_weight_g,
        total_volume_ml=0,
        max_volume_ml=window.max_volume_ml,
        dispatchable=False,
        blocking_reasons=[
            f"Minimum order threshold not met (0/{window.min_orders}; "
            f"{window.min_orders} more needed)."
        ],
    )