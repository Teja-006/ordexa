
"""Transactional email delivery through Resend with Vastram Trend branding."""

import base64
import logging
from html import escape
from pathlib import Path

import httpx

from app.core.config import get_settings

log = logging.getLogger(__name__)

LOGO_PATH = (
    Path(__file__).resolve().parents[1]
    / "assets"
    / "vastram_trend_logo.png"
)

LOGO_CONTENT_ID = "vastram-trend-logo"


def _email_shell(
    *,
    eyebrow: str,
    title: str,
    body: str,
    button_label: str,
    button_url: str,
    expiry: str,
    footer_note: str,
) -> str:
    """Black-and-white email layout with an embedded Vastram Trend logo."""

    safe_url = escape(button_url, quote=True)

    return f"""<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="color-scheme" content="light">
    <meta name="supported-color-schemes" content="light">
    <title>{escape(title)}</title>
</head>

<body style="
    margin:0;
    padding:0;
    background-color:#ffffff;
    font-family:Arial, Helvetica, sans-serif;
    color:#ffffff;
">

<table role="presentation"
       width="100%"
       cellspacing="0"
       cellpadding="0"
       border="0"
       style="background-color:#ffffff;">

<tr>
<td align="center" style="padding:24px 12px;">

    <table role="presentation"
           width="100%"
           cellspacing="0"
           cellpadding="0"
           border="0"
           style="
               max-width:600px;
               background-color:#000000;
               border-radius:6px;
               overflow:hidden;
           ">

        <!-- Vastram Trend Logo -->
        <tr>
            <td align="center"
                bgcolor="#ffffff"
                style="
                    padding:24px 20px;
                    background-color:#ffffff;
                ">

                <img
                    src="cid:{LOGO_CONTENT_ID}"
                    alt="Vastram Trend"
                    width="190"
                    style="
                        display:block;
                        width:190px;
                        max-width:75%;
                        height:auto;
                        margin:0 auto;
                        border:0;
                        outline:none;
                        text-decoration:none;
                    "
                >

            </td>
        </tr>

        <!-- Black Email Content -->
        <tr>
            <td bgcolor="#000000"
                style="
                    padding:38px 36px 34px;
                    background-color:#000000;
                    color:#ffffff;
                ">

                <!-- Title -->
                <h1 style="
                    margin:0 0 32px;
                    font-size:30px;
                    line-height:1.25;
                    font-weight:700;
                    letter-spacing:-0.6px;
                    color:#ffffff;
                ">
                    {escape(title)}
                </h1>

                <!-- Message -->
                <div style="
                    font-size:16px;
                    line-height:1.8;
                    color:#d0d0d0;
                ">
                    {body}
                </div>

                <!-- Action Button -->
                <table role="presentation"
                       cellspacing="0"
                       cellpadding="0"
                       border="0"
                       style="margin-top:30px;">

                    <tr>
                        <td align="center"
                            bgcolor="#ffffff"
                            style="
                                background-color:#ffffff;
                                border-radius:5px;
                            ">

                            <a href="{safe_url}"
                               style="
                                   display:inline-block;
                                   padding:16px 28px;
                                   font-family:Arial,Helvetica,sans-serif;
                                   font-size:16px;
                                   line-height:1.3;
                                   font-weight:700;
                                   color:#000000;
                                   text-decoration:none;
                                   border-radius:5px;
                               ">
                                {escape(button_label)}
                            </a>

                        </td>
                    </tr>

                </table>

                <!-- Expiry -->
                <p style="
                    margin:28px 0 0;
                    font-size:14px;
                    line-height:1.6;
                    color:#999999;
                ">
                    {escape(expiry)}
                </p>

                <!-- Divider -->
                <div style="
                    height:1px;
                    background-color:#333333;
                    margin:36px 0 28px;
                    font-size:0;
                    line-height:0;
                ">
                    &nbsp;
                </div>

                <!-- Fallback Link -->
                <p style="
                    margin:0 0 12px;
                    font-size:14px;
                    line-height:1.6;
                    color:#999999;
                ">
                    Button not working? Paste this link into your browser:
                </p>

                <a href="{safe_url}"
                   style="
                       display:block;
                       font-size:14px;
                       line-height:1.7;
                       color:#ffffff;
                       text-decoration:underline;
                       overflow-wrap:anywhere;
                       word-break:break-all;
                   ">
                    {safe_url}
                </a>

                <!-- Security Note -->
                <p style="
                    margin:38px 0 0;
                    font-size:14px;
                    line-height:1.7;
                    color:#999999;
                ">
                    {escape(footer_note)}
                </p>

            </td>
        </tr>

    </table>

</td>
</tr>
</table>

</body>
</html>"""


def verification_email_html(
    name: str,
    link: str,
    expiry_hours: int,
) -> str:
    safe_name = escape(name or "there")

    return _email_shell(
        eyebrow="ACCOUNT SECURITY",
        title="Verify your email address",
        body=(
            f"Hello {safe_name},<br><br>"
            "Confirm this is your email address to finish setting up "
            "your Sri Vrindavan account."
        ),
        button_label="Verify email address",
        button_url=link,
        expiry=f"This link expires in {expiry_hours} hours.",
        footer_note=(
            "Weren't expecting this? You can safely ignore this email."
        ),
    )


def password_reset_email_html(
    name: str,
    link: str,
    expiry_minutes: int,
) -> str:
    safe_name = escape(name or "there")

    return _email_shell(
        eyebrow="PASSWORD RESET",
        title="Reset your password",
        body=(
            f"Hello {safe_name},<br><br>"
            "We got a request to reset the password for your "
            "Sri Vrindavan account. Choose a new one using the button below."
        ),
        button_label="Reset password",
        button_url=link,
        expiry=f"This link expires in {expiry_minutes} minutes.",
        footer_note=(
            "Didn't ask for this? Ignore this email and your current "
            "password stays the same."
        ),
    )


async def send_email(to: str, subject: str, html: str) -> bool:
    settings = get_settings()
    api_key = settings.resend_api_key.get_secret_value()

    if not api_key:
        log.error("Email not sent: RESEND_API_KEY is not configured")
        return False

    # Require the actual brand logo so emails are never sent with
    # a missing or broken logo.
    if not LOGO_PATH.is_file():
        log.error(
            "Email not sent: Vastram Trend logo not found at %s",
            LOGO_PATH,
        )
        return False

    try:
        logo_base64 = base64.b64encode(
            LOGO_PATH.read_bytes()
        ).decode("ascii")

        payload = {
            "from": settings.email_from,
            "to": [to],
            "subject": subject,
            "html": html,
            "attachments": [
                {
                    "filename": "vastram_trend_logo.png",
                    "content": logo_base64,
                    "content_type": "image/png",
                    "content_id": LOGO_CONTENT_ID,
                }
            ],
        }

        async with httpx.AsyncClient(timeout=20) as client:
            response = await client.post(
                "https://api.resend.com/emails",
                headers={
                    "Authorization": f"Bearer {api_key}",
                    "Content-Type": "application/json",
                },
                json=payload,
            )

            response.raise_for_status()

        log.info("Email sent successfully to %s", to)
        return True

    except httpx.HTTPStatusError as exc:
        log.error(
            "Resend rejected email: status=%s body=%s",
            exc.response.status_code,
            exc.response.text[:500],
        )

    except httpx.HTTPError:
        log.exception("Resend email delivery request failed")

    except OSError:
        log.exception("Could not read Vastram Trend logo")

    return False
