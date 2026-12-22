import uuid
from datetime import UTC, datetime

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.entities import (
    AuditEvent,
    BatchOrder,
    Campus,
    DeliveryWindow,
    MenuItem,
    Order,
    OrderItem,
    Restaurant,
)
from app.models.enums import CampusStatus, OrderStatus, UserRole, WindowStatus
from app.schemas.domain import CreateOrderRequest
from app.security.auth import AuthenticatedUser
from app.services.batching import assign_order_to_batch
from app.services.state_machine import DomainRuleError, ensure_utc


async def _load_order_with_items(db: AsyncSession, order_id: uuid.UUID) -> Order | None:
    result = await db.execute(
        select(Order).options(selectinload(Order.items)).where(Order.id == order_id)
    )
    return result.scalar_one_or_none()


async def create_student_order(
    db: AsyncSession,
    actor: AuthenticatedUser,
    payload: CreateOrderRequest,
    idempotency_key: str,
) -> tuple[Order, uuid.UUID]:
    """
    Create an independent simulated student order and atomically assign it to its batch.
    Duplicate requests with the same (student_id, idempotency_key) return the existing order.
    """
    existing_result = await db.execute(
        select(Order)
        .options(selectinload(Order.items))
        .where(
            Order.student_id == actor.user_id,
            Order.idempotency_key == idempotency_key,
        )
    )
    existing_order = existing_result.scalar_one_or_none()
    if existing_order is not None:
        link_result = await db.execute(
            select(BatchOrder.batch_id).where(BatchOrder.order_id == existing_order.id)
        )
        existing_batch_id = link_result.scalar_one()
        return existing_order, existing_batch_id

    # 1. Validate Campus, Restaurant, and Window
    campus = await db.get(Campus, payload.campus_id)
    if campus is None or campus.status != CampusStatus.ACTIVE.value:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Active campus not found.",
        )

    restaurant = await db.get(Restaurant, payload.restaurant_id)
    if restaurant is None or not restaurant.active or restaurant.campus_id != campus.id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Active restaurant not available for this campus.",
        )

    window = await db.get(DeliveryWindow, payload.window_id)
    if window is None or window.campus_id != campus.id or window.restaurant_id != restaurant.id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Delivery window not found for this campus and restaurant.",
        )

    if window.status != WindowStatus.OPEN.value:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Delivery window is not open (status: '{window.status}').",
        )

    if datetime.now(UTC) > ensure_utc(window.cutoff_at):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Order cutoff time for this delivery window has passed.",
        )

    # 2. Fetch authoritative menu prices, weights, and volumes from DB (never trust client prices)
    requested_ids = {item.menu_item_id for item in payload.items}
    menu_result = await db.execute(
        select(MenuItem).where(
            MenuItem.id.in_(requested_ids),
            MenuItem.restaurant_id == restaurant.id,
            MenuItem.available.is_(True),
        )
    )
    menu_map = {m.id: m for m in menu_result.scalars().all()}
    if len(menu_map) != len(requested_ids):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="One or more selected menu items are unavailable or invalid.",
        )

    item_total_paise = 0
    total_weight_g = 0
    total_volume_ml = 0
    order_items: list[OrderItem] = []

    for line in payload.items:
        menu_item = menu_map[line.menu_item_id]
        item_total_paise += menu_item.price_paise * line.quantity
        total_weight_g += menu_item.package_weight_g * line.quantity
        total_volume_ml += menu_item.package_volume_ml * line.quantity
        order_items.append(
            OrderItem(
                menu_item_id=menu_item.id,
                item_name_snapshot=menu_item.name,
                unit_price_paise=menu_item.price_paise,
                quantity=line.quantity,
                options_json=line.options,
            )
        )

    # 3. Persist Order + Assign to Batch atomically in one transaction
    order = Order(
        student_id=actor.user_id,
        campus_id=campus.id,
        restaurant_id=restaurant.id,
        window_id=window.id,
        status=OrderStatus.CONFIRMED.value,
        item_total_paise=item_total_paise,
        drop_fee_paise=window.drop_fee_paise,
        total_weight_g=total_weight_g,
        total_volume_ml=total_volume_ml,
        idempotency_key=idempotency_key,
        items=order_items,
    )

    try:
        db.add(order)
        await db.flush()

        batch = await assign_order_to_batch(db, order, window, actor_id=actor.user_id)

        db.add(
            AuditEvent(
                actor_id=actor.user_id,
                entity_type="order",
                entity_id=order.id,
                action="order_created_simulated",
                reason="Simulated student checkout completed",
                metadata_redacted={
                    "batch_id": str(batch.id),
                    "item_total_paise": order.item_total_paise,
                    "drop_fee_paise": order.drop_fee_paise,
                },
            )
        )
        await db.commit()
    except DomainRuleError as exc:
        await db.rollback()
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc
    except Exception:
        await db.rollback()
        raise

    loaded = await _load_order_with_items(db, order.id)
    if loaded is None:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to reload created order."
        )
    return loaded, batch.id


async def get_order_for_actor(
    db: AsyncSession,
    order_id: uuid.UUID,
    actor: AuthenticatedUser,
) -> tuple[Order, uuid.UUID | None]:
    """
    Return an order only if the authenticated actor owns it 
    or holds scoped ops/kitchen access.
    """
    order = await _load_order_with_items(db, order_id)
    if order is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found.")

    permitted = False
    if actor.role == UserRole.STUDENT:
        permitted = order.student_id == actor.user_id
    elif actor.role == UserRole.RESTAURANT_STAFF:
        permitted = actor.restaurant_id == order.restaurant_id
    elif actor.role == UserRole.CAMPUS_OPS:
        permitted = actor.campus_id is None or actor.campus_id == order.campus_id
    elif actor.role == UserRole.PLATFORM_ADMIN:
        permitted = True

    if not permitted:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to view this order.",
        )

    link_result = await db.execute(
        select(BatchOrder.batch_id).where(BatchOrder.order_id == order.id)
    )
    return order, link_result.scalar_one_or_none()
