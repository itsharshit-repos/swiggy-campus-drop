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
from app.integrations.swiggy_mcp import (
    ALLOWED_FOOD_ENDPOINT,
    McpSecurityError,
    assert_tool_allowed,
    sanitize_untrusted_catalog_text,
    validate_mcp_endpoint,
)
from app.main import app
from app.models.entities import (
    Batch,
    BatchOrder,
    Campus,
    DeliveryWindow,
    DropPoint,
    MenuItem,
    Order,
    Profile,
    Restaurant,
)
from app.models.enums import BatchStatus, OrderStatus, UserRole

TEST_HMAC_KEY = "pytest-m5-security-gate-hmac-key-32-bytes-long"


def sign_test_jwt(user_id: uuid.UUID) -> str:
    claims = {
        "sub": str(user_id),
        "aud": settings.supabase_jwt_audience,
        "exp": datetime.now(UTC) + timedelta(hours=1),
    }
    return jwt.encode(claims, settings.effective_hs256_secret, algorithm="HS256")


@pytest_asyncio.fixture
async def security_env(monkeypatch: pytest.MonkeyPatch) -> AsyncIterator[dict[str, object]]:
    monkeypatch.setattr(settings, "demo_mode", True)
    monkeypatch.setattr(settings, "app_env", "development")
    monkeypatch.setattr(settings, "supabase_url", "")
    monkeypatch.setattr(settings, "supabase_jwt_secret", "")
    monkeypatch.setattr(settings, "pin_hmac_secret", TEST_HMAC_KEY)

    engine = create_async_engine("sqlite+aiosqlite:///:memory:", echo=False)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    session_factory = async_sessionmaker(
        bind=engine, class_=AsyncSession, expire_on_commit=False
    )

    campus_id = uuid.uuid4()
    drop_point_id = uuid.uuid4()
    rest_a_id = uuid.uuid4()
    rest_b_id = uuid.uuid4()
    window_id = uuid.uuid4()
    expired_window_id = uuid.uuid4()
    batch_a_id = uuid.uuid4()
    expired_batch_id = uuid.uuid4()
    order_id = uuid.uuid4()
    student_id = uuid.uuid4()
    rest_b_staff_id = uuid.uuid4()
    ops_id = uuid.uuid4()
    attendant_id = uuid.uuid4()

    async with session_factory() as session:
        campus = Campus(id=campus_id, name="Security Campus", city="Bhopal")
        drop_point = DropPoint(
            id=drop_point_id,
            campus_id=campus_id,
            name="Gate 1",
            address="North Gate",
            authorised=True,
        )
        session.add_all([campus, drop_point])
        await session.flush()
        campus.approved_drop_point_id = drop_point_id

        rest_a = Restaurant(id=rest_a_id, name="Kitchen A", campus_id=campus_id)
        rest_b = Restaurant(id=rest_b_id, name="Kitchen B", campus_id=campus_id)
        menu_a = MenuItem(
            id=uuid.uuid4(),
            restaurant_id=rest_a_id,
            name="Meal A",
            price_paise=15000,
        )
        window = DeliveryWindow(
            id=window_id,
            campus_id=campus_id,
            restaurant_id=rest_a_id,
            service_date=date.today(),
            label="Active Drop",
            cutoff_at=datetime.now(UTC) + timedelta(hours=1),
            expected_drop_at=datetime.now(UTC) + timedelta(hours=2),
            min_orders=16,
        )
        expired_window = DeliveryWindow(
            id=expired_window_id,
            campus_id=campus_id,
            restaurant_id=rest_a_id,
            service_date=date.today(),
            label="Expired Drop",
            cutoff_at=datetime.now(UTC) - timedelta(hours=2),
            expected_drop_at=datetime.now(UTC) - timedelta(hours=1),
            min_orders=16,
        )
        batch_a = Batch(
            id=batch_a_id,
            campus_id=campus_id,
            restaurant_id=rest_a_id,
            window_id=window_id,
            service_date=date.today(),
            status=BatchStatus.AT_DROP_POINT.value,
            order_count=16,
            threshold_met=True,
        )
        expired_batch = Batch(
            id=expired_batch_id,
            campus_id=campus_id,
            restaurant_id=rest_a_id,
            window_id=expired_window_id,
            service_date=date.today(),
            status=BatchStatus.READY.value,
            order_count=16,
            threshold_met=True,
        )
        student = Profile(
            id=student_id,
            display_name="Student A",
            role=UserRole.STUDENT.value,
            campus_id=campus_id,
        )
        rest_b_staff = Profile(
            id=rest_b_staff_id,
            display_name="Kitchen B Manager",
            role=UserRole.RESTAURANT_STAFF.value,
            campus_id=campus_id,
            restaurant_id=rest_b_id,
        )
        ops_user = Profile(
            id=ops_id,
            display_name="Campus Ops",
            role=UserRole.CAMPUS_OPS.value,
            campus_id=campus_id,
        )
        attendant = Profile(
            id=attendant_id,
            display_name="Attendant",
            role=UserRole.COLLECTION_ATTENDANT.value,
            campus_id=campus_id,
            drop_point_id=drop_point_id,
        )
        order = Order(
            id=order_id,
            student_id=student_id,
            campus_id=campus_id,
            restaurant_id=rest_a_id,
            window_id=window_id,
            status=OrderStatus.AT_DROP_POINT.value,
            item_total_paise=15000,
            drop_fee_paise=800,
            total_weight_g=400,
            total_volume_ml=600,
            idempotency_key="sec-gate-order-1",
        )
        session.add_all(
            [
                rest_a,
                rest_b,
                menu_a,
                window,
                expired_window,
                batch_a,
                expired_batch,
                student,
                rest_b_staff,
                ops_user,
                attendant,
                order,
            ]
        )
        await session.flush()
        session.add(BatchOrder(batch_id=batch_a_id, order_id=order_id))
        await session.commit()

    async def _override_get_db() -> AsyncIterator[AsyncSession]:
        async with session_factory() as session:
            yield session

    app.dependency_overrides[get_db] = _override_get_db
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://testserver") as client:
        yield {
            "client": client,
            "batch_a_id": batch_a_id,
            "expired_batch_id": expired_batch_id,
            "order_id": order_id,
            "student_id": student_id,
            "rest_b_staff_id": rest_b_staff_id,
            "ops_id": ops_id,
            "attendant_id": attendant_id,
        }

    app.dependency_overrides.clear()
    await engine.dispose()


@pytest.mark.asyncio
async def test_cross_restaurant_isolation_and_expired_batch_dispatch(
    security_env: dict[str, object],
) -> None:
    client = security_env["client"]
    assert isinstance(client, AsyncClient)

    rest_b_hdr = {"Authorization": f"Bearer {sign_test_jwt(security_env['rest_b_staff_id'])}"}
    ops_hdr = {"Authorization": f"Bearer {sign_test_jwt(security_env['ops_id'])}"}

    # Restaurant B staff must NOT see Restaurant A's batches
    listing = await client.get("/api/v1/restaurant/batches", headers=rest_b_hdr)
    assert listing.status_code == 200
    assert listing.json() == []

    # Restaurant B staff attempting to mutate Restaurant A's batch -> 403
    mutate = await client.post(
        f"/api/v1/restaurant/batches/{security_env['batch_a_id']}/status",
        json={"status": "ready"},
        headers=rest_b_hdr,
    )
    assert mutate.status_code == 403

    # Expired window dispatch -> 409 rejected with explicit reason
    expired_res = await client.post(
        f"/api/v1/ops/batches/{security_env['expired_batch_id']}/dispatch",
        headers=ops_hdr,
    )
    assert expired_res.status_code == 409
    assert "expired" in expired_res.json()["detail"].lower()


@pytest.mark.asyncio
async def test_pin_brute_force_lockout_and_cors_and_prod_demo_disable(
    security_env: dict[str, object],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    client = security_env["client"]
    assert isinstance(client, AsyncClient)

    student_hdr = {"Authorization": f"Bearer {sign_test_jwt(security_env['student_id'])}"}
    attendant_hdr = {"Authorization": f"Bearer {sign_test_jwt(security_env['attendant_id'])}"}
    order_id = security_env["order_id"]

    # Student generates a valid PIN
    pin_res = await client.post(f"/api/v1/orders/{order_id}/pickup-pin", headers=student_hdr)
    assert pin_res.status_code == 200
    valid_pin = pin_res.json()["pickup_pin"]

    # 5 invalid PIN attempts -> 400 each
    for attempt in range(5):
        bad = await client.post(
            f"/api/v1/collection/orders/{order_id}/redeem",
            json={"pin": f"BAD00{attempt}"},
            headers=attendant_hdr,
        )
        assert bad.status_code == 400

    # 6th attempt is locked out (429) even if valid PIN is presented
    locked = await client.post(
        f"/api/v1/collection/orders/{order_id}/redeem",
        json={"pin": valid_pin},
        headers=attendant_hdr,
    )
    assert locked.status_code == 429

    # CORS preflight: unapproved origin rejected; approved localhost origin accepted
    evil_cors = await client.options(
        "/api/v1/health",
        headers={
            "Origin": "https://evil.example.com",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert "access-control-allow-origin" not in evil_cors.headers

    good_cors = await client.options(
        "/api/v1/health",
        headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert good_cors.status_code == 200
    assert good_cors.headers.get("access-control-allow-origin") == "http://localhost:5173"

    # Production config disables /auth/demo-token completely (404)
    monkeypatch.setattr(settings, "app_env", "production")
    prod_demo = await client.post("/api/v1/auth/demo-token", json={"role": "student"})
    assert prod_demo.status_code == 404


def test_mcp_security_boundary_blocks_ssrf_and_write_tools(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    assert validate_mcp_endpoint("https://mcp.swiggy.com/food") == ALLOWED_FOOD_ENDPOINT

    with pytest.raises(McpSecurityError):
        validate_mcp_endpoint("http://169.254.169.254/latest/meta-data/")

    with pytest.raises(McpSecurityError):
        validate_mcp_endpoint("https://evil.example.com/food")

    # Disabled by default in prototype mode
    monkeypatch.setattr(settings, "swiggy_mcp_enabled", False)
    with pytest.raises(McpSecurityError):
        assert_tool_allowed("search_restaurants")

    # Even when enabled, write/order tools remain blocked
    monkeypatch.setattr(settings, "swiggy_mcp_enabled", True)
    assert_tool_allowed("search_restaurants")
    assert_tool_allowed("get_restaurant_menu")
    with pytest.raises(McpSecurityError):
        assert_tool_allowed("place_food_order")

    cleaned = sanitize_untrusted_catalog_text("Paneer\n\x00Bowl\t  Special")
    assert cleaned == "Paneer Bowl Special"