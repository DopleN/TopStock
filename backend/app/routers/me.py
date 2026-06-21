"""Authenticated identity echo — proves the Clerk auth chain end-to-end.

Phase 1 will extend this to upsert an internal user + funded portfolio on first
call; for now it simply reflects the verified Clerk identity.
"""

from fastapi import APIRouter, Depends

from app.auth.clerk import AuthedUser, get_current_user

router = APIRouter(tags=["me"])


@router.get("/me")
async def me(user: AuthedUser = Depends(get_current_user)) -> dict:
    return {"clerk_user_id": user.clerk_user_id}
