import logging
import smtplib
from email.mime.text import MIMEText

from app.core.config import settings

logger = logging.getLogger(__name__)


def send_email(to_email: str, subject: str, body: str) -> None:
    message = MIMEText(body, "plain")
    message["Subject"] = subject
    message["From"] = f"{settings.EMAILS_FROM_NAME} <{settings.EMAILS_FROM_EMAIL}>"
    message["To"] = to_email

    with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT) as server:
        server.starttls()
        server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
        server.sendmail(settings.EMAILS_FROM_EMAIL, [to_email], message.as_string())


def send_otp_email(to_email: str, otp_code: str) -> None:
    subject = "Your Mepstra Inventory Tool password reset code"
    body = (
        f"Your one-time password (OTP) to reset your Mepstra Inventory Tool account password is: {otp_code}\n\n"
        f"This code expires in {settings.OTP_EXPIRE_MINUTES} minutes. "
        "If you did not request this, you can safely ignore this email."
    )
    send_email(to_email, subject, body)


def send_welcome_email(to_email: str, name: str, temp_password: str) -> None:
    subject = "Your Mepstra Inventory Tool account has been created"
    body = (
        f"Hi {name},\n\n"
        "An account has been created for you on the Mepstra Inventory Tool. You can sign in with:\n\n"
        f"Email: {to_email}\n"
        f"Temporary Password: {temp_password}\n\n"
        "For security, please log in and change this password"
        '(update it from your Profile after signing in).\n\n'
        "Regards"
        "Mepstra Inventory Tool Team"
    )
    send_email(to_email, subject, body)
