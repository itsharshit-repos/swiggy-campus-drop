import uuid
from collections.abc import AsyncIterator
from datetime import UTC, date, datetime, timedelta

import jwt
import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.core.config import settings
from app.core.database import Base, get_db
from app.main import app
from app.models.entities import (
    Batch,
    Campus,
    DeliveryWindow,
    DropPoint,
    MenuItem,
    Profile,
    Restaurant,
)
from app.models.enums import BatchStatus, OrderStatus, UserRole
from app.services.state_machine import DomainRuleError, assert_batch_transition, assert_order_transition

TEST_JWT_SECRET = "pytest-local-ephemeral-signing-key-32-bytes"  # noqa: S105


def make_jwt(user_id: uuid.UUID) -> str:
    payload = {
        "sub": str(user_id),
        "aud": settings.supabase_jwt_audience,
        "exp": datetime.now(UTC) + timedelta(hours=1),
    }
    if settings.supabase_jwt_issuer:
        payload["iss"] = settings.supabase_jwt_issuer
    return jwt.encode(payload, TEST_JWT_SECRET, algorithm="HS256")


@pytest_asyncio.fixture
async def seeded_env(monkeypatch: pytest.MonkeyPatch) -> AsyncIterator[dict[str, object]]:
    monkeypatch.setattr(settings, "supabase_jwt_secret", TEST_JWT_SECRET)
    monkeypatch.setattr(settings, "supabase_url", "")

    engine = create_async_engine("sqlite+aiosqlite:///:memory:", echo=False)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    session_factory = async_sessionmaker(
        bind=engine, class_=AsyncSession, expire_on_commit=False
    )

    campus_id = uuid.uuid4()
    drop_point_id = uuid.uuid4()
    restaurant_id = uuid.uuid4()
    menu_item_id = uuid.uuid4()
    heavy_item_id = uuid.uuid4()
    window_id = uuid.uuid4()
    batch_id = uuid.uuid4()
    student_a_id = uuid.uuid4()
    student_b_id = uuid.uuid4()
    kitchen_user_id = uuid.uuid4()

    async with session_factory() as session:
        campus = Campus(id=campus_id, name="North Campus", city="Bhopal")
        drop_point = DropPoint(
            id=drop_point_id,
            campus_id=campus_id,
            name="Main Gate",
            address="Hostel Gate 1",
            authorised=True,
        )
        session.add_all([campus, drop_point])
        await session.flush()
        campus.approved_drop_point_id = drop_point_id

        restaurant = Restaurant(
            id=restaurant_id,
            name="Campus Kitchen",
            cuisine="North Indian",
            campus_id=campus_id,
        )
        menu_item = MenuItem(
            id=menu_item_id,
            restaurant_id=restaurant_id,
            name="Paneer Bowl",
            price_paise=17500,
            package_weight_g=450,
            package_volume_ml=750,
        )
        heavy_item = MenuItem(
            id=heavy_item_id,
            restaurant_id=restaurant_id,
            name="Mega Catering Tray",
            price_paise=95000,
            package_weight_g=8000,
            package_volume_ml=12000,
        )
        window = DeliveryWindow(
            id=window_id,
            campus_id=campus_id,
            restaurant_id=restaurant_id,
            service_date=date.today(),
            label="9:30 PM Drop",
            cutoff_at=datetime.now(UTC) + timedelta(hours=2),
            expected_drop_at=datetime.now(UTC) + timedelta(hours=3),
            min_orders=16,
            max_weight_g=10000,
            max_volume_ml=16000,
            drop_fee_paise=800,
        )
        # Pre-seed batch at 15/16 so the next valid order crosses threshold
        batch = Batch(
            id=batch_id,
            campus_id=campus_id,
            restaurant_id=restaurant_id,
            window_id=window_id,
            service_date=date.today(),
            status=BatchStatus.FORMING.value,
            order_count=15,
            total_weight_g=6750,
            total_volume_ml=11250,
            threshold_met=False,
        )
        session.add_all(
            [
                restaurant,
                menu_item,
                heavy_item,
                window,
                batch,
                Profile(
                    id=student_a_id,
                    display_name="Student A",
                    role=UserRole.STUDENT.value,
                    campus_id=campus_id,
                ),
                Profile(
                    id=student_b_id,
                    display_name="Student B",
                    role=UserRole.STUDENT.value,
                    campus_id=campus_id,
                ),
                Profile(
                    id=kitchen_user_id,
                    display_name="Kitchen Staff",
                    role=UserRole.RESTAURANT_STAFF.value,
                    campus_id=campus_id,
                    restaurant_id=restaurant_id,
                ),
            ]
        )
        await session.commit()

    async def _override_get_db() -> AsyncIterator[AsyncSession]:
        async with session_factory() as session:
            yield session

    app.dependency_overrides[get_db] = _override_get_db

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://testserver") as client:
        yield {
            "client": client,
            "campus_id": campus_id,
            "restaurant_id": restaurant_id,
            "menu_item_id": menu_item_id,
            "heavy_item_id": heavy_item_id,
            "window_id": window_id,
            "batch_id": batch_id,
            "student_a_id": student_a_id,
            "student_b_id": student_b_id,
            "kitchen_user_id": kitchen_user_id,
        }

    app.dependency_overrides.clear()
    await engine.dispose()


@pytest.mark.asyncio
async def test_catalog_and_16th_order_unlocks_batch_with_idempotency(
    seeded_env: dict[str, object],
) -> None:
    client = seeded_env["client"]
    assert isinstance(client, AsyncClient)

    campus_id = seeded_env["campus_id"]
    restaurant_id = seeded_env["restaurant_id"]
    window_id = seeded_env["window_id"]
    menu_item_id = seeded_env["menu_item_id"]
    batch_id = seeded_env["batch_id"]
    student_a_id = seeded_env["student_a_id"]
    assert isinstance(student_a_id, uuid.UUID)

    # Catalog discovery works
    campuses_res = await client.get("/api/v1/campuses")
    assert campuses_res.status_code == 200
    assert len(campuses_res.json()) == 1

    # Before 16th order: batch is 15/16 forming
    before = await client.get(f"/api/v1/batches/{batch_id}/progress")
    assert before.status_code == 200
    assert before.json()["order_count"] == 15
    assert before.json()["threshold_met"] is False
    assert before.json()["dispatchable"] is False

    headers = {
        "Authorization": f"Bearer {make_jwt(student_a_id)}",
        "Idempotency-Key": "order-16-unique-key",
    }
    body = {
        "campus_id": str(campus_id),
        "restaurant_id": str(restaurant_id),
        "window_id": str(window_id),
        "items": [{"menu_item_id": str(menu_item_id), "quantity": 1}],
    }

    first = await client.post("/api/v1/orders", json=body, headers=headers)
    assert first.status_code == 201
    order_data = first.json()
    assert order_data["status"] == "batched"
    assert order_data["item_total_paise"] == 17500
    assert order_data["drop_fee_paise"] == 800
    assert order_data["total_paise"] == 18300

    # Duplicate POST with same Idempotency-Key returns same logical order & does NOT double-count
    duplicate = await client.post("/api/v1/orders", json=body, headers=headers)
    assert duplicate.status_code == 201
    assert duplicate.json()["id"] == order_data["id"]

    # Batch is now 16/16 threshold_met (still blocked from dispatch until restaurant marks ready)
    after = await client.get(f"/api/v1/batches/{batch_id}/progress")
    assert after.status_code == 200
    progress = after.json()
    assert progress["order_count"] == 16
    assert progress["threshold_met"] is True
    assert progress["status"] == "threshold_met"
    assert progress["dispatchable"] is False
    assert any("ready" in reason.lower() for reason in progress["blocking_reasons"])
    assert "student_id" not in progress


@pytest.mark.asyncio
async def test_security_bola_role_mass_assignment_and_capacity(
    seeded_env: dict[str, object],
) -> None:
    client = seeded_env["client"]
    assert isinstance(client, AsyncClient)

    campus_id = seeded_env["campus_id"]
    restaurant_id = seeded_env["restaurant_id"]
    window_id = seeded_env["window_id"]
    menu_item_id = seeded_env["menu_item_id"]
    heavy_item_id = seeded_env["heavy_item_id"]
    student_a_id = seeded_env["student_a_id"]
    student_b_id = seeded_env["student_b_id"]
    kitchen_user_id = seeded_env["kitchen_user_id"]
    assert isinstance(student_a_id, uuid.UUID)
    assert isinstance(student_b_id, uuid.UUID)
    assert isinstance(kitchen_user_id, uuid.UUID)

    # 1. Mass assignment attempt (injecting student_id / status) -> 422 rejected
    mass_assign = await client.post(
        "/api/v1/orders",
        json={
            "campus_id": str(campus_id),
            "restaurant_id": str(restaurant_id),
            "window_id": str(window_id),
            "student_id": str(student_b_id),
            "status": "collected",
            "items": [{"menu_item_id": str(menu_item_id), "quantity": 1}],
        },
        headers={
            "Authorization": f"Bearer {make_jwt(student_a_id)}",
            "Idempotency-Key": "mass-assign-key",
        },
    )
    assert mass_assign.status_code == 422

    # 2. Role boundary: restaurant staff cannot place student orders -> 403
    kitchen_attempt = await client.post(
        "/api/v1/orders",
        json={
            "campus_id": str(campus_id),
            "restaurant_id": str(restaurant_id),
            "window_id": str(window_id),
            "items": [{"menu_item_id": str(menu_item_id), "quantity": 1}],
        },
        headers={
            "Authorization": f"Bearer {make_jwt(kitchen_user_id)}",
            "Idempotency-Key": "kitchen-attempt-key",
        },
    )
    assert kitchen_attempt.status_code == 403

    # 3. Capacity overflow rejected cleanly without overfilling batch -> 409
    overflow = await client.post(
        "/api/v1/orders",
        json={
            "campus_id": str(campus_id),
            "restaurant_id": str(restaurant_id),
            "window_id": str(window_id),
            "items": [{"menu_item_id": str(heavy_item_id), "quantity": 1}],
        },
        headers={
            "Authorization": f"Bearer {make_jwt(student_a_id)}",
            "Idempotency-Key": "overflow-key",
        },
    )
    assert overflow.status_code == 409

    # 4. BOLA / IDOR: Student A places order; Student B cannot read it -> 403
    created = await client.post(
        "/api/v1/orders",
        json={
            "campus_id": str(campus_id),
            "restaurant_id": str(restaurant_id),
            "window_id": str(window_id),
            "items": [{"menu_item_id": str(menu_item_id), "quantity": 1}],
        },
        headers={
            "Authorization": f"Bearer {make_jwt(student_a_id)}",
            "Idempotency-Key": "bola-owner-key",
        },
    )
    assert created.status_code == 201
    order_id = created.json()["id"]

    # Owner reads own order -> 200
    owner_get = await client.get(
        f"/api/v1/orders/{order_id}",
        headers={"Authorization": f"Bearer {make_jwt(student_a_id)}"},
    )
    assert owner_get.status_code == 200

    # Student B attempts to read Student A's order -> 403
    intruder_get = await client.get(
        f"/api/v1/orders/{order_id}",
        headers={"Authorization": f"Bearer {make_jwt(student_b_id)}"},
    )
    assert intruder_get.status_code == 403


def test_state_machines_block_illegal_transitions() -> None:
    with pytest.raises(DomainRuleError):
        assert_order_transition(OrderStatus.CREATED, OrderStatus.COLLECTED)

    with pytest.raises(DomainRuleError):
        assert_batch_transition(BatchStatus.FORMING, BatchStatus.COMPLETED)