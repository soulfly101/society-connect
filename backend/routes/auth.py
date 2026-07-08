from fastapi import APIRouter, Depends, Request, Response
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from pydantic import BaseModel, Field
from database import get_db
from schemas.user import UserCreate, UserResponse
from schemas.auth import Token
from services import auth_service
from utils.auth import get_current_user, ACCESS_TOKEN_EXPIRE_MINUTES, create_access_token
from utils.limiter import limiter
from models.user import User
from datetime import timedelta
import os

router = APIRouter(prefix="/auth", tags=["Authentication"])

_SECURE_COOKIE = os.getenv("SECURE_COOKIE", "false").lower() == "true"


class ForgotPasswordRequest(BaseModel):
    email: str


class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str = Field(..., min_length=8)


def _set_auth_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        key="access_token",
        value=token,
        httponly=True,
        samesite="lax",
        secure=_SECURE_COOKIE,
        max_age=ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        path="/",
    )


@router.post("/register", response_model=UserResponse)
@limiter.limit("5/minute")
async def register(request: Request, data: UserCreate, response: Response, db: Session = Depends(get_db)):
    user = auth_service.register_user(db, data)
    token = auth_service.login_user(db, data.email, data.password)["access_token"]
    _set_auth_cookie(response, token)
    return user


@router.post("/login", response_model=Token)
@limiter.limit("10/minute")
async def login(
    request: Request,
    response: Response,
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(get_db),
):
    result = auth_service.login_user(db, form_data.username, form_data.password)
    _set_auth_cookie(response, result["access_token"])
    return result


@router.post("/logout")
def logout(response: Response):
    response.delete_cookie(key="access_token", path="/")
    return {"ok": True}


@router.get("/ws-token")
def get_ws_token(current_user: User = Depends(get_current_user)):
    token = create_access_token(data={"sub": str(current_user.id)}, expires_delta=timedelta(minutes=2))
    return {"ws_token": token}


@router.get("/verify-email")
def verify_email(token: str, db: Session = Depends(get_db)):
    auth_service.verify_email(db, token)
    return {"ok": True, "message": "Email verified successfully"}


@router.post("/forgot-password")
@limiter.limit("3/minute")
async def forgot_password(request: Request, body: ForgotPasswordRequest, db: Session = Depends(get_db)):
    auth_service.request_password_reset(db, body.email)
    return {"ok": True, "message": "If that email exists, a reset link has been sent"}


@router.post("/reset-password")
def reset_password(body: ResetPasswordRequest, db: Session = Depends(get_db)):
    auth_service.reset_password(db, body.token, body.new_password)
    return {"ok": True, "message": "Password updated successfully"}
