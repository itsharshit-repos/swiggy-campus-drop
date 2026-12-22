import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1.auth import router as auth_router
from app.api.v1.batches import router as batches_router
from app.api.v1.catalog import router as catalog_router
from app.api.v1.collection import router as collection_router
from app.api.v1.health import router as health_router
from app.api.v1.ops import router as ops_router
from app.api.v1.orders import router as orders_router
from app.api.v1.restaurant import router as restaurant_router
from app.core.config import settings
from app.core.logging import configure_logging

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    configure_logging(settings.app_env)
    logger.info(
        "Starting %s (env=%s, demo_mode=%s, mcp_enabled=%s)",
        settings.app_name,
        settings.app_env,
        settings.demo_mode,
        settings.swiggy_mcp_enabled,
    )
    yield
    logger.info("Shutting down %s", settings.app_name)


app = FastAPI(
    title=settings.app_name,
    version="0.3.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "Idempotency-Key"],
)

app.include_router(health_router, prefix="/api/v1")
app.include_router(auth_router, prefix="/api/v1")
app.include_router(catalog_router, prefix="/api/v1")
app.include_router(orders_router, prefix="/api/v1")
app.include_router(batches_router, prefix="/api/v1")
app.include_router(restaurant_router, prefix="/api/v1")
app.include_router(ops_router, prefix="/api/v1")
app.include_router(collection_router, prefix="/api/v1")