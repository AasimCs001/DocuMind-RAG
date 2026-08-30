import os
import smtplib
from email.message import EmailMessage

from dotenv import load_dotenv

load_dotenv()


# ============================================================
# EMAIL CONFIGURATION
# ============================================================

SMTP_EMAIL = os.getenv("SMTP_EMAIL")
SMTP_PASSWORD = os.getenv("SMTP_PASSWORD")

SMTP_SERVER = "smtp.gmail.com"
SMTP_PORT = 587


# ============================================================
# SEND OTP EMAIL
# ============================================================

def send_otp_email(
    recipient_email: str,
    otp: str
):
    """
    Send an OTP verification email.
    """

    if not SMTP_EMAIL or not SMTP_PASSWORD:
        raise RuntimeError(
            "SMTP_EMAIL or SMTP_PASSWORD is not configured."
        )

    message = EmailMessage()

    message["Subject"] = "DocuMind - Email Verification"
    message["From"] = SMTP_EMAIL
    message["To"] = recipient_email

    message.set_content(
        f"""
Hello,

Your DocuMind email verification code is:

{otp}

This OTP is valid for 10 minutes.

If you did not request this code, you can safely ignore this email.

Regards,
DocuMind
""".strip()
    )

    with smtplib.SMTP(
        SMTP_SERVER,
        SMTP_PORT
    ) as server:

        server.starttls()

        server.login(
            SMTP_EMAIL,
            SMTP_PASSWORD
        )

        server.send_message(
            message
        )