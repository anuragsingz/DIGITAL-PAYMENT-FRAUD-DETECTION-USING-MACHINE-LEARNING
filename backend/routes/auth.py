"""
Authentication routes: register, login, logout, current user profile.
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from backend.config import get_settings
from backend.database.connection import get_db
from backend.models.db_models import User
from backend.schemas.schemas import (
    TokenResponse,
    UserLoginRequest,
    UserRegisterRequest,
    UserResponse,
)
from backend.services.auth_service import (
    create_access_token,
    get_current_user,
    hash_password,
    log_activity,
    verify_password,
)


router = APIRouter(prefix="/api/auth", tags=["Authentication"])


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(payload: UserRegisterRequest, request: Request, db: Session = Depends(get_db)):
    email = payload.email.lower().strip()
    existing = db.query(User).filter(User.email == email).first()
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    user = User(
        full_name=payload.full_name.strip(),
        email=email,
        password_hash=hash_password(payload.password),
        role="user",
        is_active=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    log_activity(
        db,
        action="USER_REGISTER",
        resource=f"user:{user.id}",
        details=f"Registered new analyst account {user.email}",
        user_id=user.id,
        request=request,
    )

    settings = get_settings()
    token = create_access_token(user)
    return TokenResponse(
        access_token=token,
        expires_in_minutes=settings.jwt_access_token_expire_minutes,
        user=UserResponse.model_validate(user),
    )


@router.post("/login", response_model=TokenResponse)
def login(payload: UserLoginRequest, request: Request, db: Session = Depends(get_db)):
    email = payload.email.lower().strip()
    user = db.query(User).filter(User.email == email).first()
    if user is None or not verify_password(payload.password, user.password_hash):
        log_activity(
            db,
            action="LOGIN_FAILED",
            resource="auth",
            details=f"Failed login attempt for {email}",
            request=request,
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account has been deactivated by an administrator.",
        )

    log_activity(
        db,
        action="USER_LOGIN",
        resource=f"user:{user.id}",
        details=f"Successful login for {user.email} (role={user.role})",
        user_id=user.id,
        request=request,
    )

    settings = get_settings()
    token = create_access_token(user)
    return TokenResponse(
        access_token=token,
        expires_in_minutes=settings.jwt_access_token_expire_minutes,
        user=UserResponse.model_validate(user),
    )


@router.post("/logout")
def logout(
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    log_activity(
        db,
        action="USER_LOGOUT",
        resource=f"user:{current_user.id}",
        details=f"User {current_user.email} logged out.",
        user_id=current_user.id,
        request=request,
    )
    return {"message": "Logged out successfully."}


@router.get("/me", response_model=UserResponse)
def me(current_user: User = Depends(get_current_user)):
    return UserResponse.model_validate(current_user)
