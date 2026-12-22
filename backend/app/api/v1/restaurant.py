import uuid
from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.models.entities import Batch
from app.models.enums import BatchStatus, UserRole
from app.schemas.operations import BatchManifestResponse, RestaurantBatchStatusRequest
from app.security.auth import AuthenticatedUser, require_roles
from app.services.fulfillment import build_batch_manifest, update_restaurant_batch_status

router = APIRouter(prefix="/restaurant", tags=["restaurant"])


@router.get("/batches", response_model=list[BatchManifestResponse])
async def list_restaurant_batches(
    actor: Annotated[
        AuthenticatedUser,
        Depends(require_roles(UserRole.RESTAURANT_STAFF, UserRole.PLATFORM_ADMIN)),
    ],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> list[BatchManifestResponse]:
    stmt = select(Batch).order_by(desc(Batch.created_at))
    if actor.role == UserRole.RESTAURANT_STAFF:
        if actor.restaurant_id is None:
            return []
        stmt = stmt.where(Batch.restaurant_id == actor.restaurant_id)

    batches = list((await db.execute(stmt)).scalars().all())
    return [await build_batch_manifest(db, b, include_student_name=False) for b in batches]


@router.post("/batches/{batch_id}/status", response_model=BatchManifestResponse)
async def set_restaurant_batch_status(
    batch_id: uuid.UUID,
    payload: RestaurantBatchStatusRequest,
    actor: Annotated[
        AuthenticatedUser,
        Depends(require_roles(UserRole.RESTAURANT_STAFF, UserRole.PLATFORM_ADMIN)),
    ],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> BatchManifestResponse:
    return await update_restaurant_batch_status(
        db=db,
        batch_id=batch_id,
        target_status=BatchStatus(payload.status),
        actor=actor,
    )