import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Header, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.database import get_db
from app.models.entities import BatchOrder, Order
from app.models.enums import UserRole
from app.schemas.domain import CreateOrderRequest, OrderItemResponse, OrderResponse
from app.schemas.operations import PickupPinResponse
from app.security.auth import AuthenticatedUser, get_current_user, require_roles
from app.services.orders import create_student_order, get_order_for_actor
from app.services.pickup import issue_student_pickup_pin

router = APIRouter(prefix="/orders", tags=["orders"])


def _serialize_order(order: Order, batch_id: uuid.UUID | None) -> OrderResponse:
    return OrderResponse(
        id=order.id,
        student_id=order.student_id,
        campus_id=order.campus_id,
        restaurant_id=order.restaurant_id,
        window_id=order.window_id,
        batch_id=batch_id,
        status=order.status,
        item_total_paise=order.item_total_paise,
        drop_fee_paise=order.drop_fee_paise,
        total_paise=order.item_total_paise + order.drop_fee_paise,
        total_weight_g=order.total_weight_g,
        total_volume_ml=order.total_volume_ml,
        created_at=order.created_at,
        items=[OrderItemResponse.model_validate(item) for item in order.items],
    )


@router.post("", response_model=OrderResponse, status_code=status.HTTP_201_CREATED)
async def place_order(
    payload: CreateOrderRequest,
    actor: Annotated[AuthenticatedUser, Depends(require_roles(UserRole.STUDENT))],
    db: Annotated[AsyncSession, Depends(get_db)],
    idempotency_key: Annotated[str | None, Header(alias="Idempotency-Key")] = None,
) -> OrderResponse:
    if not idempotency_key or not idempotency_key.strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Idempotency-Key header is required.",
        )

    order, batch_id = await create_student_order(
        db=db,
        actor=actor,
        payload=payload,
        idempotency_key=idempotency_key.strip(),
    )
    return _serialize_order(order, batch_id)


@router.get("/mine", response_model=list[OrderResponse])
async def list_my_orders(
    actor: Annotated[AuthenticatedUser, Depends(require_roles(UserRole.STUDENT))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> list[OrderResponse]:
    result = await db.execute(
        select(Order)
        .options(selectinload(Order.items))
        .where(Order.student_id == actor.user_id)
        .order_by(Order.created_at.desc())
        .limit(50)
    )
    orders = list(result.scalars().all())
    if not orders:
        return []

    links_result = await db.execute(
        select(BatchOrder.order_id, BatchOrder.batch_id).where(
            BatchOrder.order_id.in_([o.id for o in orders])
        )
    )
    batch_by_order = dict(links_result.all())
    return [_serialize_order(order, batch_by_order.get(order.id)) for order in orders]


@router.get("/{order_id}", response_model=OrderResponse)
async def get_order(
    order_id: uuid.UUID,
    actor: Annotated[AuthenticatedUser, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> OrderResponse:
    order, batch_id = await get_order_for_actor(db=db, order_id=order_id, actor=actor)
    return _serialize_order(order, batch_id)


@router.post("/{order_id}/pickup-pin", response_model=PickupPinResponse)
async def request_pickup_pin(
    order_id: uuid.UUID,
    actor: Annotated[AuthenticatedUser, Depends(require_roles(UserRole.STUDENT))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> PickupPinResponse:
    raw_pin, expires_at = await issue_student_pickup_pin(
        db=db,
        order_id=order_id,
        actor=actor,
    )
    return PickupPinResponse(
        order_id=order_id,
        pickup_pin=raw_pin,
        expires_at=expires_at,
        note="One-time pickup code. Share only with the authorised campus collection attendant.",
    )