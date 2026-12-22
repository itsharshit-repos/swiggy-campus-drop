import uuid
from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.models.entities import Batch
from app.models.enums import BatchStatus, UserRole
from app.schemas.operations import (
    BatchManifestResponse,
    BatchOverrideRequest,
    OpsMetricsResponse,
    RiderSimulationRequest,
)
from app.security.auth import AuthenticatedUser, require_roles
from app.services.fulfillment import (
    build_batch_manifest,
    compute_ops_metrics,
    dispatch_batch_for_ops,
    override_batch_for_ops,
    simulate_rider_progression,
)

router = APIRouter(prefix="/ops", tags=["ops"])


@router.get("/batches", response_model=list[BatchManifestResponse])
async def list_ops_batches(
    actor: Annotated[
        AuthenticatedUser,
        Depends(require_roles(UserRole.CAMPUS_OPS, UserRole.PLATFORM_ADMIN)),
    ],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> list[BatchManifestResponse]:
    stmt = select(Batch).order_by(desc(Batch.created_at))
    if actor.role == UserRole.CAMPUS_OPS and actor.campus_id is not None:
        stmt = stmt.where(Batch.campus_id == actor.campus_id)

    batches = list((await db.execute(stmt)).scalars().all())
    return [await build_batch_manifest(db, b, include_student_name=True) for b in batches]


@router.post("/batches/{batch_id}/dispatch", response_model=BatchManifestResponse)
async def dispatch_batch(
    batch_id: uuid.UUID,
    actor: Annotated[
        AuthenticatedUser,
        Depends(require_roles(UserRole.CAMPUS_OPS, UserRole.PLATFORM_ADMIN)),
    ],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> BatchManifestResponse:
    return await dispatch_batch_for_ops(db=db, batch_id=batch_id, actor=actor)


@router.post("/batches/{batch_id}/simulate-rider", response_model=BatchManifestResponse)
async def simulate_rider(
    batch_id: uuid.UUID,
    payload: RiderSimulationRequest,
    actor: Annotated[
        AuthenticatedUser,
        Depends(require_roles(UserRole.CAMPUS_OPS, UserRole.PLATFORM_ADMIN)),
    ],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> BatchManifestResponse:
    return await simulate_rider_progression(
        db=db,
        batch_id=batch_id,
        action=payload.action,
        actor=actor,
    )


@router.post("/batches/{batch_id}/override", response_model=BatchManifestResponse)
async def override_batch(
    batch_id: uuid.UUID,
    payload: BatchOverrideRequest,
    actor: Annotated[
        AuthenticatedUser,
        Depends(require_roles(UserRole.CAMPUS_OPS, UserRole.PLATFORM_ADMIN)),
    ],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> BatchManifestResponse:
    return await override_batch_for_ops(
        db=db,
        batch_id=batch_id,
        target_status=BatchStatus(payload.status),
        reason=payload.reason,
        actor=actor,
    )


@router.get("/metrics", response_model=OpsMetricsResponse)
async def get_ops_metrics(
    actor: Annotated[
        AuthenticatedUser,
        Depends(require_roles(UserRole.CAMPUS_OPS, UserRole.PLATFORM_ADMIN)),
    ],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> OpsMetricsResponse:
    return await compute_ops_metrics(db=db, actor=actor)