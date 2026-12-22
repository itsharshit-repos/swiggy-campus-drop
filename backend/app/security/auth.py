import uuid
from collections.abc import Callable
from dataclasses import dataclass
from functools import lru_cache
from typing import Annotated, Any

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt import InvalidTokenError, PyJWKClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.database import get_db
from app.models.entities import Profile
from app.models.enums import UserRole

bearer_scheme = HTTPBearer(auto_error=False)
ASYMMETRIC_ALGS = {"RS256", "ES256", "ES384", "EdDSA"}


@dataclass(frozen=True)
class AuthenticatedUser:
    user_id: uuid.UUID
    display_name: str
    role: UserRole
    campus_id: uuid.UUID | None
    restaurant_id: uuid.UUID | None
    drop_point_id: uuid.UUID | None


@lru_cache(maxsize=4)
def _get_jwks_client(jwks_url: str) -> PyJWKClient:
    return PyJWKClient(jwks_url)


def verify_supabase_jwt(token: str) -> dict[str, Any]:
    """Verify JWT signature, expiry, audience, and issuer. Never accept unverified tokens."""
    try:
        header = jwt.get_unverified_header(token)
    except InvalidTokenError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Malformed authentication token.",
        ) from exc

    alg = header.get("alg")
    decode_kwargs: dict[str, Any] = {
        "audience": settings.supabase_jwt_audience,
        "options": {"require": ["sub", "exp"]},
    }
    if settings.supabase_jwt_issuer:
        decode_kwargs["issuer"] = settings.supabase_jwt_issuer

    try:
        if alg in ASYMMETRIC_ALGS and settings.supabase_jwks_url:
            signing_key = _get_jwks_client(settings.supabase_jwks_url).get_signing_key_from_jwt(
                token
            )
            return jwt.decode(token, signing_key.key, algorithms=[alg], **decode_kwargs)

        hs256_secret = settings.effective_hs256_secret
        if alg == "HS256" and hs256_secret:
            return jwt.decode(
                token,
                hs256_secret,
                algorithms=["HS256"],
                **decode_kwargs,
            )
    except InvalidTokenError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication token.",
        ) from exc

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Unsupported token signing algorithm or auth not configured.",
    )


async def get_current_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> AuthenticatedUser:
    """Resolve authenticated actor and authoritative server-side role from profiles."""
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required.",
        )

    claims = verify_supabase_jwt(credentials.credentials)

    try:
        user_id = uuid.UUID(str(claims["sub"]))
    except (KeyError, ValueError) as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token subject is invalid.",
        ) from exc

    result = await db.execute(
        select(Profile).where(Profile.id == user_id, Profile.active.is_(True))
    )
    profile = result.scalar_one_or_none()
    if profile is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Active user profile not found.",
        )

    return AuthenticatedUser(
        user_id=profile.id,
        display_name=profile.display_name,
        role=UserRole(profile.role),
        campus_id=profile.campus_id,
        restaurant_id=profile.restaurant_id,
        drop_point_id=profile.drop_point_id,
    )


def require_roles(*allowed_roles: UserRole) -> Callable[..., AuthenticatedUser]:
    """Dependency factory enforcing default-deny function-level authorization."""
    allowed_set = set(allowed_roles)

    def _check_role(
        current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    ) -> AuthenticatedUser:
        if current_user.role not in allowed_set:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Insufficient role permissions for this action.",
            )
        return current_user

    return _check_role