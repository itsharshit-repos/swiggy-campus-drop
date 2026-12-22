import uuid
from datetime import UTC, datetime, timedelta
from typing import Annotated

import jwt
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.database import get_db
from app.models.entities import Profile
from app.models.enums import UserRole
from app.schemas.operations import DemoTokenRequest, DemoTokenResponse, ProfileSummary
from app.security.auth import AuthenticatedUser, get_current_user

router = APIRouter(prefix="/auth", tags=["auth"])

DEMO_PERSONA_IDS: dict[UserRole, uuid.UUID] = {
    UserRole.STUDENT: uuid.UUID("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa01"),
    UserRole.RESTAURANT_STAFF: uuid.UUID("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa02"),
    UserRole.CAMPUS_OPS: uuid.UUID("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa03"),
    UserRole.COLLECTION_ATTENDANT: uuid.UUID("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa04"),
}
DEMO_TOKEN_TTL_SECONDS = 7200


@router.get("/me", response_model=ProfileSummary)
async def get_my_profile(
    actor: Annotated[AuthenticatedUser, Depends(get_current_user)],
) -> ProfileSummary:
    return ProfileSummary(
        user_id=actor.user_id,
        display_name=actor.display_name,
        role=actor.role.value,
        campus_id=actor.campus_id,
        restaurant_id=actor.restaurant_id,
        drop_point_id=actor.drop_point_id,
    )


@router.post("/demo-token", response_model=DemoTokenResponse)
async def issue_demo_persona_token(
    payload: DemoTokenRequest,
    db: Annotated[AsyncSession, Depends(get_db)],
) -> DemoTokenResponse:
    """
    Demo-mode only endpoint: issues a signed JWT for one of the 4 seeded synthetic personas.
    Strictly disabled when DEMO_MODE=false or APP_ENV=production.
    """
    if not settings.demo_mode or settings.app_env == "production":
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Demo token issuance is disabled.",
        )

    secret = settings.effective_hs256_secret
    if not secret:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="JWT signing secret is not configured.",
        )

    role = UserRole(payload.role)
    persona_id = DEMO_PERSONA_IDS[role]
    result = await db.execute(
        select(Profile).where(Profile.id == persona_id, Profile.active.is_(True))
    )
    profile = result.scalar_one_or_none()
    if profile is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Seeded demo persona profile not found in database.",
        )

    now = datetime.now(UTC)
    claims: dict[str, object] = {
        "sub": str(profile.id),
        "aud": settings.supabase_jwt_audience,
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(seconds=DEMO_TOKEN_TTL_SECONDS)).timestamp()),
    }
    if settings.supabase_jwt_issuer:
        claims["iss"] = settings.supabase_jwt_issuer

    token = jwt.encode(claims, secret, algorithm="HS256")
    return DemoTokenResponse(
        access_token=token,
        expires_in_seconds=DEMO_TOKEN_TTL_SECONDS,
        profile=ProfileSummary(
            user_id=profile.id,
            display_name=profile.display_name,
            role=profile.role,
            campus_id=profile.campus_id,
            restaurant_id=profile.restaurant_id,
            drop_point_id=profile.drop_point_id,
        ),
    )