import uuid
from collections.abc import AsyncIterator
from datetime import UTC, date, datetime, timedelta

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.api.v1.auth import DEMO_PERSONA_IDS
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
from app.models.enums import BatchStatus, UserRole


@pytest_asyncio.fixture
async def full_demo_env(monkeypatch: pytest.MonkeyPatch) -> AsyncIterator[dict[str, object]]:
    monkeypatch.setattr(settings, "demo_mode", True)
    monkeypatch.setattr(settings, "app_env", "development")
    monkeypatch.setattr(settings, "supabase_url", "")
    monkeypatch.setattr(settings, "supabase_jwt_secret", "")
    monkeypatch.setattr(
        settings,
        "pin_hmac_secret",
        "pytest-local-hmac-key-for-pin-and-demo-jwt-32bytes",
    )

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
    window_id = uuid.uuid4()
    batch_id = uuid.uuid4()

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
        window = DeliveryWindow(
            id=window_id,
            campus_id=campus_id,
            restaurant_id=restaurant_id,
            service_date=date.today(),
            label="9:30 PM Drop",
            cutoff_at=datetime.now(UTC) + timedelta(hours=2),
            expected_drop_at=datetime.now(UTC) + timedelta(hours=3),
            min_orders=16,
            max_weight_g=12000,
            max_volume_ml=20000,
            drop_fee_paise=800,
        )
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
                window,
                batch,
                Profile(
                    id=DEMO_PERSONA_IDS[UserRole.STUDENT],
                    display_name="Aarav",
                    role=UserRole.STUDENT.value,
                    campus_id=campus_id,
                ),
                Profile(
                    id=DEMO_PERSONA_IDS[UserRole.RESTAURANT_STAFF],
                    display_name="Kitchen Manager",
                    role=UserRole.RESTAURANT_STAFF.value,
                    campus_id=campus_id,
                    restaurant_id=restaurant_id,
                ),
                Profile(
                    id=DEMO_PERSONA_IDS[UserRole.CAMPUS_OPS],
                    display_name="Ops Lead",
                    role=UserRole.CAMPUS_OPS.value,
                    campus_id=campus_id,
                ),
                Profile(
                    id=DEMO_PERSONA_IDS[UserRole.COLLECTION_ATTENDANT],
                    display_name="Gate Attendant",
                    role=UserRole.COLLECTION_ATTENDANT.value,
                    campus_id=campus_id,
                    drop_point_id=drop_point_id,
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
            "window_id": window_id,
            "batch_id": batch_id,
        }

    app.dependency_overrides.clear()
    await engine.dispose()


@pytest.mark.asyncio
async def test_full_end_to_end_demo_lifecycle_and_pin_security(
    full_demo_env: dict[str, object],
) -> None:
    client = full_demo_env["client"]
    assert isinstance(client, AsyncClient)

    campus_id = full_demo_env["campus_id"]
    restaurant_id = full_demo_env["restaurant_id"]
    menu_item_id = full_demo_env["menu_item_id"]
    window_id = full_demo_env["window_id"]
    batch_id = full_demo_env["batch_id"]

    # Mint real signed JWTs for all 4 roles via demo-token
    tokens: dict[str, str] = {}
    for role in ["student", "restaurant_staff", "campus_ops", "collection_attendant"]:
        res = await client.post("/api/v1/auth/demo-token", json={"role": role})
        assert res.status_code == 200
        tokens[role] = res.json()["access_token"]

    student_hdr = {"Authorization": f"Bearer {tokens['student']}"}
    kitchen_hdr = {"Authorization": f"Bearer {tokens['restaurant_staff']}"}
    ops_hdr = {"Authorization": f"Bearer {tokens['campus_ops']}"}
    attendant_hdr = {"Authorization": f"Bearer {tokens['collection_attendant']}"}

    # 1. Student cannot call ops dispatch -> 403
    forbidden = await client.post(
        f"/api/v1/ops/batches/{batch_id}/dispatch",
        headers=student_hdr,
    )
    assert forbidden.status_code == 403

    # 2. Student places 16th order -> batch hits threshold_met
    order_res = await client.post(
        "/api/v1/orders",
        json={
            "campus_id": str(campus_id),
            "restaurant_id": str(restaurant_id),
            "window_id": str(window_id),
            "items": [{"menu_item_id": str(menu_item_id), "quantity": 1}],
        },
        headers={**student_hdr, "Idempotency-Key": "e2e-order-16"},
    )
    assert order_res.status_code == 201
    order_id = order_res.json()["id"]

    # 3. Ops dispatch before restaurant marks ready -> 409 blocked
    early_dispatch = await client.post(
        f"/api/v1/ops/batches/{batch_id}/dispatch",
        headers=ops_hdr,
    )
    assert early_dispatch.status_code == 409

    # 4. Restaurant marks preparing -> ready
    prep = await client.post(
        f"/api/v1/restaurant/batches/{batch_id}/status",
        json={"status": "preparing"},
        headers=kitchen_hdr,
    )
    assert prep.status_code == 200
    assert prep.json()["status"] == "preparing"

    ready = await client.post(
        f"/api/v1/restaurant/batches/{batch_id}/status",
        json={"status": "ready"},
        headers=kitchen_hdr,
    )
    assert ready.status_code == 200
    assert ready.json()["dispatchable"] is True

    # 5. Ops dispatches batch + simulates rider pickup & drop-point arrival
    dispatched = await client.post(
        f"/api/v1/ops/batches/{batch_id}/dispatch",
        headers=ops_hdr,
    )
    assert dispatched.status_code == 200
    assert dispatched.json()["status"] == "assigned"

    picked = await client.post(
        f"/api/v1/ops/batches/{batch_id}/simulate-rider",
        json={"action": "pickup"},
        headers=ops_hdr,
    )
    assert picked.status_code == 200
    assert picked.json()["status"] == "picked_up"

    arrived = await client.post(
        f"/api/v1/ops/batches/{batch_id}/simulate-rider",
        json={"action": "arrive"},
        headers=ops_hdr,
    )
    assert arrived.status_code == 200
    assert arrived.json()["status"] == "at_drop_point"

    # 6. Student generates one-time pickup PIN
    pin_res = await client.post(
        f"/api/v1/orders/{order_id}/pickup-pin",
        headers=student_hdr,
    )
    assert pin_res.status_code == 200
    raw_pin = pin_res.json()["pickup_pin"]
    assert len(raw_pin) == 6

    # 7. Attendant tries wrong PIN -> 400
    wrong = await client.post(
        f"/api/v1/collection/orders/{order_id}/redeem",
        json={"pin": "WRONG1"},
        headers=attendant_hdr,
    )
    assert wrong.status_code == 400

    # 8. Attendant redeems valid PIN -> 200 collected
    redeemed = await client.post(
        f"/api/v1/collection/orders/{order_id}/redeem",
        json={"pin": raw_pin},
        headers=attendant_hdr,
    )
    assert redeemed.status_code == 200
    assert redeemed.json()["order_status"] == "collected"

    # 9. Replay of same PIN -> 409 rejected
    replay = await client.post(
        f"/api/v1/collection/orders/{order_id}/redeem",
        json={"pin": raw_pin},
        headers=attendant_hdr,
    )
    assert replay.status_code == 409

    # 10. Ops metrics endpoint returns live counts and audit trail
    metrics = await client.get("/api/v1/ops/metrics", headers=ops_hdr)
    assert metrics.status_code == 200
    assert metrics.json()["collected_orders"] == 1
    assert len(metrics.json()["recent_audit_events"]) >= 5