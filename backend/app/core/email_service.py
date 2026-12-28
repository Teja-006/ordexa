"""Branded transactional email delivery through Resend."""
import logging
from html import escape

import httpx
from app.core.config import get_settings

log = logging.getLogger(__name__)


def _email_shell(*, eyebrow: str, title: str, body: str, button_label: str,
                 button_url: str, expiry: str, footer_note: str) -> str:
    """Responsive, table-based email markup for reliable Gmail rendering."""
    safe_url = escape(button_url, quote=True)
    return f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f5f1eb;font-family:Arial,Helvetica,sans-serif;color:#211b2b;">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f5f1eb;padding:34px 12px;">
<tr><td align="center">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#fffdfa;border:1px solid #e8dfd5;border-radius:20px;overflow:hidden;">
<tr><td style="padding:27px 32px 20px;background:#eee3d2;border-bottom:1px solid #e6d8c5;">
<div style="font-size:12px;letter-spacing:2px;font-weight:700;color:#6b5362;">SRI VRINDAVAN · ORDEXA</div>
<div style="font-size:25px;line-height:1.25;font-weight:800;margin-top:12px;color:#211b2b;">{title}</div>
<div style="font-size:12px;letter-spacing:1.5px;text-transform:uppercase;color:#765c6b;margin-top:10px;">{eyebrow}</div>
</td></tr>
<tr><td style="padding:30px 32px 12px;font-size:15px;line-height:1.7;color:#514956;">{body}</td></tr>
<tr><td align="center" style="padding:18px 32px 24px;">
<a href="{safe_url}" style="display:inline-block;background:#54264b;color:#ffffff;text-decoration:none;font-size:15px;font-weight:700;padding:15px 27px;border-radius:11px;">{button_label}</a>
</td></tr>
<tr><td style="padding:0 32px 26px;font-size:12px;line-height:1.65;color:#827986;">
<p style="margin:0 0 9px;">{expiry}</p>
<p style="margin:0;">If the button doesn't open, copy and paste this link into your browser:<br><a href="{safe_url}" style="color:#6b3c61;word-break:break-all;">{safe_url}</a></p>
<p style="margin:14px 0 0;">{footer_note}</p>
</td></tr>
<tr><td style="padding:17px 32px;background:#faf7f2;border-top:1px solid #eee7df;font-size:11px;line-height:1.5;color:#958b91;text-align:center;">This is an automated message from Ordexa for Sri Vrindavan. Please do not reply to this email.</td></tr>
</table></td></tr></table></body></html>'''


def verification_email_html(name: str, link: str, expiry_hours: int) -> str:
    safe_name = escape(name or "there")
    return _email_shell(
        eyebrow="ACCOUNT SECURITY",
        title="Verify your email address",
        body=(f"Hello {safe_name},<br><br>Welcome to Ordexa. Please confirm this email address "
              "to activate email verification for your Sri Vrindavan account."),
        button_label="Verify email address",
        button_url=link,
        expiry=f"This one-time link expires in {expiry_hours} hours.",
        footer_note="If you weren't expecting an Ordexa account invitation, you can ignore this email.",
    )


def password_reset_email_html(name: str, link: str, expiry_minutes: int) -> str:
    safe_name = escape(name or "there")
    return _email_shell(
        eyebrow="PASSWORD RESET",
        title="Reset your password",
        body=(f"Hello {safe_name},<br><br>We received a request to reset the password "
              "for your Ordexa account. Use the button below to choose a new password."),
        button_label="Reset password",
        button_url=link,
        expiry=f"This one-time link expires in {expiry_minutes} minutes.",
        footer_note="If you did not request this change, ignore this email. Your current password will remain unchanged.",
    )


async def send_email(to: str, subject: str, html: str) -> bool:
    settings = get_settings()
    api_key = settings.resend_api_key.get_secret_value()
    if not api_key:
        log.error("Email not sent: RESEND_API_KEY is not configured")
        return False
    try:
        async with httpx.AsyncClient(timeout=20) as client:
            response = await client.post(
                "https://api.resend.com/emails",
                headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
                json={"from": settings.email_from, "to": [to], "subject": subject, "html": html},
            )
            response.raise_for_status()
        return True
    except httpx.HTTPStatusError as exc:
        log.error("Resend rejected email: status=%s body=%s", exc.response.status_code, exc.response.text[:500])
    except httpx.HTTPError:
        log.exception("Resend email delivery request failed")
    return False
