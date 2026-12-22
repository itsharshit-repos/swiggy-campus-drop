import uuid
from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.models.entities import Batch
from app.models.enums import BatchStatus, UserRole
from app.schemas.operations import BatchManifestResponse, RedeemPinRequest, RedeemPinResponse
from app.security.auth import AuthenticatedUser, require_roles
from app.services.fulfillment import build_batch_manifest
from app.services.pickup import redeem_order_pickup_pin

router = APIRouter(prefix="/collection", tags=["collection"])


@router.get("/batches", response_model=list[BatchManifestResponse])
async def list_collection_batches(
    actor: Annotated[
        AuthenticatedUser,
        Depends(require_roles(UserRole.COLLECTION_ATTENDANT, UserRole.PLATFORM_ADMIN)),
    ],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> list[BatchManifestResponse]:
    relevant_statuses = [
        BatchStatus.ASSIGNED.value,
        BatchStatus.PICKED_UP.value,
        BatchStatus.AT_DROP_POINT.value,
        BatchStatus.COMPLETED.value,
    ]
    stmt = (
        select(Batch)
        .where(Batch.status.in_(relevant_statuses))
        .order_by(desc(Batch.created_at))
    )
    if actor.role == UserRole.COLLECTION_ATTENDANT and actor.campus_id is not None:
        stmt = stmt.where(Batch.campus_id == actor.campus_id)

    batches = list((await db.execute(stmt)).scalars().all())
    return [await build_batch_manifest(db, b, include_student_name=True) for b in batches]


@router.post("/orders/{order_id}/redeem", response_model=RedeemPinResponse)
async def redeem_pickup_pin(
    order_id: uuid.UUID,
    payload: RedeemPinRequest,
    actor: Annotated[
        AuthenticatedUser,
        Depends(require_roles(UserRole.COLLECTION_ATTENDANT, UserRole.PLATFORM_ADMIN)),
    ],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> RedeemPinResponse:
    order, batch, redeemed_at = await redeem_order_pickup_pin(
        db=db,
        order_id=order_id,
        raw_pin=payload.pin,
        actor=actor,
    )
    return RedeemPinResponse(
        order_id=order.id,
        order_status=order.status,
        batch_id=batch.id if batch else None,
        batch_status=batch.status if batch else None,
        redeemed_at=redeemed_at,
    )