"""Clerk authentication for FastAPI.

The Expo app signs in with Clerk and sends the session JWT as a Bearer token.
Here we verify that token's signature against Clerk's JWKS (RS256) and the
configured issuer, then expose the Clerk user id to route handlers.

Mapping a Clerk user id to an internal user row + funded portfolio happens in the
user-provisioning layer (Phase 0/1); this module only proves *who* the caller is.
"""

from dataclasses import dataclass

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt import PyJWKClient

from app.config import get_settings

settings = get_settings()
_bearer = HTTPBearer(auto_error=False)

# Clerk publishes its signing keys at <issuer>/.well-known/jwks.json.
# PyJWKClient caches fetched keys internally.
_jwks_client: PyJWKClient | None = None


def _get_jwks_client() -> PyJWKClient:
    global _jwks_client
    if _jwks_client is None:
        if not settings.clerk_jwt_issuer:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="CLERK_JWT_ISSUER is not configured",
            )
        _jwks_client = PyJWKClient(
            f"{settings.clerk_jwt_issuer.rstrip('/')}/.well-known/jwks.json"
        )
    return _jwks_client


@dataclass(frozen=True)
class AuthedUser:
    """Identity proven from a verified Clerk JWT."""

    clerk_user_id: str  # the JWT `sub`
    claims: dict


async def get_current_user(
    creds: HTTPAuthorizationCredentials | None = Depends(_bearer),
) -> AuthedUser:
    if creds is None or not creds.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing bearer token",
        )

    token = creds.credentials
    try:
        signing_key = _get_jwks_client().get_signing_key_from_jwt(token)
        claims = jwt.decode(
            token,
            signing_key.key,
            algorithms=["RS256"],
            issuer=settings.clerk_jwt_issuer or None,
            options={"verify_aud": False},  # Clerk session tokens omit `aud`
        )
    except jwt.PyJWTError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Invalid token: {exc}",
        ) from exc

    sub = claims.get("sub")
    if not sub:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token has no subject",
        )

    return AuthedUser(clerk_user_id=sub, claims=claims)
