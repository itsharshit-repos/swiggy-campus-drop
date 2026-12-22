import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.models.entities import Campus, DeliveryWindow, MenuItem, Restaurant
from app.models.enums import CampusStatus, WindowStatus
from app.schemas.domain import (
    CampusResponse,
    DeliveryWindowResponse,
    MenuItemResponse,
    RestaurantResponse,
)

router = APIRouter(tags=["catalog"])


@router.get("/campuses", response_model=list[CampusResponse])
async def list_campuses(
    db: Annotated[AsyncSession, Depends(get_db)],
) -> list[Campus]:
    result = await db.execute(
        select(Campus).where(Campus.status == CampusStatus.ACTIVE.value).order_by(Campus.name)
    )
    return list(result.scalars().all())


@router.get("/windows", response_model=list[DeliveryWindowResponse])
async def list_windows(
    campus_id: Annotated[uuid.UUID, Query(description="Filter open windows by campus ID")],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> list[DeliveryWindow]:
    result = await db.execute(
        select(DeliveryWindow)
        .where(
            DeliveryWindow.campus_id == campus_id,
            DeliveryWindow.status == WindowStatus.OPEN.value,
        )
        .order_by(DeliveryWindow.cutoff_at)
    )
    return list(result.scalars().all())


@router.get("/restaurants", response_model=list[RestaurantResponse])
async def list_restaurants(
    campus_id: Annotated[uuid.UUID, Query(description="Filter active restaurants by campus ID")],
    db: Annotated[AsyncSession, Depends(get_db)],
    window_id: Annotated[uuid.UUID | None, Query()] = None,
) -> list[Restaurant]:
    stmt = select(Restaurant).where(
        Restaurant.campus_id == campus_id,
        Restaurant.active.is_(True),
    )
    if window_id is not None:
        window = await db.get(DeliveryWindow, window_id)
        if window is None or window.campus_id != campus_id:
            return []
        stmt = stmt.where(Restaurant.id == window.restaurant_id)

    result = await db.execute(stmt.order_by(Restaurant.name))
    return list(result.scalars().all())


@router.get("/restaurants/{restaurant_id}/menu", response_model=list[MenuItemResponse])
async def get_restaurant_menu(
    restaurant_id: uuid.UUID,
    db: Annotated[AsyncSession, Depends(get_db)],
) -> list[MenuItem]:
    restaurant = await db.get(Restaurant, restaurant_id)
    if restaurant is None or not restaurant.active:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Active restaurant not found.",
        )

    result = await db.execute(
        select(MenuItem)
        .where(
            MenuItem.restaurant_id == restaurant_id,
            MenuItem.available.is_(True),
        )
        .order_by(MenuItem.category, MenuItem.name)
    )
    return list(result.scalars().all())