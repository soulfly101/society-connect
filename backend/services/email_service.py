"""
Email service — uses SMTP if configured, otherwise logs to console (dev mode).
Configure via SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, FROM_EMAIL env vars.
"""
import os
import smtplib
import logging
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart

logger = logging.getLogger(__name__)

SMTP_HOST = os.getenv("SMTP_HOST", "")
SMTP_PORT = int(os.getenv("SMTP_PORT", "587"))
SMTP_USER = os.getenv("SMTP_USER", "")
SMTP_PASSWORD = os.getenv("SMTP_PASSWORD", "")
FROM_EMAIL = os.getenv("FROM_EMAIL", "noreply@societyconnect.app")
FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:3000")


def _send(to: str, subject: str, html: str, text: str) -> None:
    if not SMTP_HOST or not SMTP_USER:
        # Development mode — log the email instead of sending
        logger.info("=" * 60)
        logger.info(f"[DEV EMAIL] To: {to}")
        logger.info(f"[DEV EMAIL] Subject: {subject}")
        logger.info(f"[DEV EMAIL] Body: {text}")
        logger.info("=" * 60)
        print(f"\n[DEV EMAIL] To: {to}\nSubject: {subject}\n{text}\n")
        return

    msg = MIMEMultipart("alternative")
    msg["Subject"] = subject
    msg["From"] = FROM_EMAIL
    msg["To"] = to
    msg.attach(MIMEText(text, "plain"))
    msg.attach(MIMEText(html, "html"))

    try:
        with smtplib.SMTP(SMTP_HOST, SMTP_PORT) as server:
            server.ehlo()
            server.starttls()
            if SMTP_USER and SMTP_PASSWORD:
                server.login(SMTP_USER, SMTP_PASSWORD)
            server.sendmail(FROM_EMAIL, to, msg.as_string())
    except Exception as e:
        logger.error(f"Failed to send email to {to}: {e}")


def send_verification_email(to: str, name: str, token: str) -> None:
    link = f"{FRONTEND_URL}/verify-email?token={token}"
    _send(
        to=to,
        subject="Verify your Society Connect email",
        html=f"""
        <h2>Hi {name},</h2>
        <p>Please verify your email address by clicking the link below:</p>
        <p><a href="{link}">{link}</a></p>
        <p>This link expires in 24 hours.</p>
        """,
        text=f"Hi {name},\n\nVerify your email: {link}\n\nThis link expires in 24 hours.",
    )


def send_password_reset_email(to: str, name: str, token: str) -> None:
    link = f"{FRONTEND_URL}/reset-password?token={token}"
    _send(
        to=to,
        subject="Reset your Society Connect password",
        html=f"""
        <h2>Hi {name},</h2>
        <p>Click the link below to reset your password:</p>
        <p><a href="{link}">{link}</a></p>
        <p>This link expires in 1 hour. If you did not request this, ignore this email.</p>
        """,
        text=f"Hi {name},\n\nReset your password: {link}\n\nExpires in 1 hour. Ignore if you didn't request this.",
    )
