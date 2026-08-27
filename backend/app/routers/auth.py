import logging
import secrets
from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.deps import get_current_user, get_db
from app.core.email import send_otp_email
from app.core.security import create_access_token, hash_password, verify_password
from app.models.password_reset import PasswordResetOTP
from app.models.user import User
from app.schemas.auth import (
    ChangePasswordRequest,
    ForgotPasswordRequest,
    LoginRequest,
    ResetPasswordRequest,
    TokenResponse,
)
from app.schemas.user import UserOut

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/auth", tags=["Authentication"])

GENERIC_OTP_SENT_MESSAGE = "If an account exists for this email, an OTP has been sent."


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email).first()
    if not user or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password")
    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="This account has been deactivated")

    token = create_access_token(subject=user.email, role=user.role.value)
    return TokenResponse(access_token=token, name=user.name, email=user.email, role=user.role)


@router.get("/me", response_model=UserOut)
def me(current_user: User = Depends(get_current_user)):
    return current_user


@router.put("/me/password", status_code=status.HTTP_204_NO_CONTENT)
def change_my_password(
    payload: ChangePasswordRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not verify_password(payload.current_password, current_user.hashed_password):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Current password is incorrect")
    current_user.hashed_password = hash_password(payload.new_password)
    db.commit()
    return None


@router.post("/forgot-password")
def forgot_password(payload: ForgotPasswordRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email).first()
    if user:
        db.query(PasswordResetOTP).filter(
            PasswordResetOTP.email == payload.email, PasswordResetOTP.used.is_(False)
        ).update({"used": True})

        otp_code = f"{secrets.randbelow(1_000_000):06d}"
        otp_record = PasswordResetOTP(
            email=payload.email,
            otp_hash=hash_password(otp_code),
            expires_at=datetime.utcnow() + timedelta(minutes=settings.OTP_EXPIRE_MINUTES),
        )
        db.add(otp_record)
        db.commit()

        try:
            send_otp_email(payload.email, otp_code)
        except Exception:
            logger.exception("Failed to send OTP email to %s", payload.email)
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="Could not send OTP email. Please try again later.",
            )

    # In development, return the OTP in the response for easier testing
    response = {"message": GENERIC_OTP_SENT_MESSAGE}
    if settings.ENV == "development" and user:
        logger.info("Development OTP for %s: %s", payload.email, otp_code)
        response["otp"] = otp_code

    return response


@router.post("/reset-password", status_code=status.HTTP_204_NO_CONTENT)
def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db)):
    if payload.new_password != payload.confirm_password:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Passwords do not match")

    user = db.query(User).filter(User.email == payload.email).first()
    otp_record = (
        db.query(PasswordResetOTP)
        .filter(PasswordResetOTP.email == payload.email, PasswordResetOTP.used.is_(False))
        .order_by(PasswordResetOTP.created_at.desc())
        .first()
    )

    if (
        not user
        or not otp_record
        or otp_record.expires_at < datetime.utcnow()
        or not verify_password(payload.otp, otp_record.otp_hash)
    ):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or expired OTP")

    otp_record.used = True
    user.hashed_password = hash_password(payload.new_password)
    db.commit()
    return None
