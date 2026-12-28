
import hashlib
import logging
import secrets
import uuid
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import HTMLResponse
from pymongo import ReturnDocument

from app.core.config import get_settings
from app.core.email_service import (
    send_email,
    verification_email_html,
    password_reset_email_html,
)
from app.core.security import (
    create_token,
    current_user,
    hasher,
    verify_password,
)
from app.database import mongo
from app.schemas.auth import (
    ChangePasswordRequest,
    ForgotPasswordRequest,
    LoginRequest,
    ProfileUpdate,
    ResendVerificationRequest,
    ResetPasswordRequest,
    TokenActionRequest,
    TokenResponse,
    UserResponse,
)

router = APIRouter(prefix="/auth", tags=["auth"])
log = logging.getLogger(__name__)

MAX_ATTEMPTS, LOCK_MINUTES = 5, 15
DUMMY_HASH = hasher.hash("not-a-real-password")

GENERIC_RECOVERY = (
    "If the account exists and has an email address, "
    "instructions will be sent shortly."
)


def _hash_token(raw: str) -> str:
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def _app_link(path: str, token: str) -> str:
    base = get_settings().app_public_url.rstrip("/")
    return f"{base}/api/v1/auth/{path}?token={token}"


def _action_page(
    title: str,
    message: str,
    *,
    action_html: str = "",
) -> str:
    return f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title} · Ordexa</title>
<style>
body {{
    margin: 0;
    background: #f5f1eb;
    font-family: Arial, sans-serif;
    color: #211b2b;
    min-height: 100vh;
    display: grid;
    place-items: center;
    padding: 20px;
    box-sizing: border-box;
}}
.card {{
    width: 100%;
    max-width: 460px;
    background: #fffdfa;
    border: 1px solid #e8dfd5;
    border-radius: 20px;
    padding: 30px;
    box-sizing: border-box;
    box-shadow: 0 12px 35px #30223812;
}}
.brand {{
    font-size: 12px;
    letter-spacing: 2px;
    color: #765c6b;
    font-weight: 700;
}}
h1 {{
    font-size: 26px;
    margin: 18px 0 12px;
}}
p {{
    color: #625a65;
    line-height: 1.65;
}}
button {{
    border: 0;
    background: #54264b;
    color: white;
    border-radius: 10px;
    padding: 14px 20px;
    font-weight: 700;
    font-size: 15px;
    cursor: pointer;
    width: 100%;
}}
input {{
    width: 100%;
    box-sizing: border-box;
    border: 1px solid #d8cfc7;
    border-radius: 9px;
    padding: 13px;
    margin: 7px 0 16px;
    font-size: 15px;
}}
label {{
    font-size: 13px;
    font-weight: 700;
}}
.note {{
    font-size: 12px;
    color: #8b8189;
    margin-top: 22px;
}}
</style>
</head>
<body>
<main class="card">
    <div class="brand">SRI VRINDAVAN · ORDEXA</div>
    <h1>{title}</h1>
    <p>{message}</p>
    {action_html}
    <div class="note">
        Secure account service · You can close this page when finished.
    </div>
</main>
</body>
</html>'''


async def _issue_email_token(
    user: dict,
    purpose: str,
) -> str | None:
    settings = get_settings()
    now = datetime.now(timezone.utc)

    token_collection = mongo.get_db()["auth_email_tokens"]

    recent = await token_collection.count_documents({
        "user_id": user["_id"],
        "purpose": purpose,
        "created_at": {
            "$gte": now - timedelta(hours=1)
        },
    })

    latest = await token_collection.find_one(
        {
            "user_id": user["_id"],
            "purpose": purpose,
        },
        sort=[("created_at", -1)],
    )

    if recent >= 5 or (
        latest
        and latest.get("created_at")
        and latest["created_at"] > now - timedelta(seconds=60)
    ):
        return None

    raw = secrets.token_urlsafe(48)

    expires = now + (
        timedelta(minutes=settings.password_reset_expire_minutes)
        if purpose == "password_reset"
        else timedelta(hours=settings.email_verify_expire_hours)
    )

    await token_collection.insert_one({
        "user_id": user["_id"],
        "purpose": purpose,
        "token_hash": _hash_token(raw),
        "created_at": now,
        "expires_at": expires,
        "used_at": None,
    })

    return raw


async def _send_verification(user: dict) -> bool:
    if not user.get("email"):
        return False

    raw = await _issue_email_token(
        user,
        "email_verification",
    )

    if not raw:
        return False

    link = _app_link("verify-email-link", raw)

    html = verification_email_html(
        user.get("display_name") or user["username"],
        link,
        get_settings().email_verify_expire_hours,
    )

    return await send_email(
        user["email"],
        "Verify your Ordexa email",
        html,
    )


# --------------------------------------------------
# LOGIN
# Email verification must NOT block login.
# --------------------------------------------------

@router.post("/login", response_model=TokenResponse)
async def login(body: LoginRequest):
    db = mongo.get_db()
    users = db["users"]

    user = await users.find_one({
        "username": body.username.strip().lower()
    })

    now = datetime.now(timezone.utc)

    if user and user.get("is_active") is False:
        raise HTTPException(
            403,
            "This account is disabled. Contact the owner",
        )

    if (
        user
        and user.get("locked_until")
        and user["locked_until"] > now
    ):
        raise HTTPException(
            429,
            f"Too many attempts. Try again in {LOCK_MINUTES} minutes",
        )

    valid = verify_password(
        user["password_hash"] if user else DUMMY_HASH,
        body.password,
    )

    if not user or not valid:
        if user:
            updated = await users.find_one_and_update(
                {"_id": user["_id"]},
                {"$inc": {"failed_attempts": 1}},
                return_document=ReturnDocument.AFTER,
            )

            if updated["failed_attempts"] >= MAX_ATTEMPTS:
                await users.update_one(
                    {"_id": user["_id"]},
                    {
                        "$set": {
                            "failed_attempts": 0,
                            "locked_until": now + timedelta(
                                minutes=LOCK_MINUTES
                            ),
                        }
                    },
                )

        log.warning("Failed login")
        raise HTTPException(
            401,
            "Wrong username or password",
        )

    # IMPORTANT:
    # Do not reject users whose email is unverified.
    # They can access the app and verify their email later.

    await users.update_one(
        {"_id": user["_id"]},
        {
            "$set": {
                "failed_attempts": 0,
                "locked_until": None,
            }
        },
    )

    session_id = uuid.uuid4().hex

    expires_at = now + timedelta(
        days=get_settings().jwt_expire_days
    )

    await db["user_sessions"].insert_one({
        "session_id": session_id,
        "user_id": user["_id"],
        "device_name": body.device_name.strip() or "Unknown device",
        "platform": body.platform.strip().lower() or "unknown",
        "app_version": body.app_version.strip(),
        "created_at": now,
        "last_active_at": now,
        "expires_at": expires_at,
        "revoked_at": None,
        "token_version": user.get("token_version", 0),
    })

    return TokenResponse(
        access_token=create_token(user, session_id)
    )


# --------------------------------------------------
# FORGOT PASSWORD
# Independent of email verification.
# --------------------------------------------------

@router.post("/forgot-password")
async def forgot_password(body: ForgotPasswordRequest):
    db = mongo.get_db()

    user = await db["users"].find_one({
        "email": body.email,
        "is_active": {"$ne": False},
    })

    if user:
        raw = await _issue_email_token(
            user,
            "password_reset",
        )

        if raw:
            link = _app_link("reset-password-link", raw)

            html = password_reset_email_html(
                user.get("display_name") or user["username"],
                link,
                get_settings().password_reset_expire_minutes,
            )

            await send_email(
                body.email,
                "Reset your Ordexa password",
                html,
            )

    return {"message": GENERIC_RECOVERY}


# --------------------------------------------------
# EMAIL VERIFICATION PAGE
# --------------------------------------------------

@router.get(
    "/verify-email-link",
    response_class=HTMLResponse,
)
async def verify_email_link_page(
    token: str = Query(min_length=20, max_length=200),
):
    import json

    safe_token = json.dumps(token)

    action = f'''<button id="verify">Verify email address</button>
<p id="result" role="status"></p>

<script>
const token = {safe_token};

document.getElementById('verify').addEventListener('click', async () => {{
    const b = document.getElementById('verify');
    const r = document.getElementById('result');

    b.disabled = true;
    b.textContent = 'Verifying…';

    try {{
        const res = await fetch('/api/v1/auth/verify-email', {{
            method: 'POST',
            headers: {{'Content-Type': 'application/json'}},
            body: JSON.stringify({{token}})
        }});

        const data = await res.json();

        if (!res.ok) {{
            throw new Error(data.detail || 'Verification failed');
        }}

        r.textContent = data.message || 'Email verified.';
        b.textContent = 'Email verified';
    }} catch (e) {{
        r.textContent = e.message;
        b.disabled = false;
        b.textContent = 'Try again';
    }}
}});
</script>'''

    return _action_page(
        "Confirm your email",
        "Tap the button below to verify your Ordexa account email address.",
        action_html=action,
    )


# --------------------------------------------------
# PASSWORD RESET PAGE
# --------------------------------------------------

@router.get(
    "/reset-password-link",
    response_class=HTMLResponse,
)
async def reset_password_link_page(
    token: str = Query(min_length=20, max_length=200),
):
    import json

    safe_token = json.dumps(token)

    action = f'''<form id="reset-form">
<label for="password">New password</label>
<input id="password" type="password" minlength="8"
autocomplete="new-password" required>

<label for="confirm">Confirm new password</label>
<input id="confirm" type="password" minlength="8"
autocomplete="new-password" required>

<button type="submit">Update password</button>
</form>
<p id="result" role="status"></p>

<script>
const token = {safe_token};

document.getElementById('reset-form').addEventListener('submit', async (e) => {{
    e.preventDefault();

    const p = document.getElementById('password').value;
    const c = document.getElementById('confirm').value;
    const r = document.getElementById('result');
    const b = e.target.querySelector('button');

    if (p.length < 8) {{
        r.textContent = 'Password must be at least 8 characters.';
        return;
    }}

    if (p !== c) {{
        r.textContent = 'Passwords do not match.';
        return;
    }}

    b.disabled = true;
    b.textContent = 'Updating…';

    try {{
        const res = await fetch('/api/v1/auth/reset-password', {{
            method: 'POST',
            headers: {{'Content-Type': 'application/json'}},
            body: JSON.stringify({{token, new_password: p}})
        }});

        const data = await res.json();

        if (!res.ok) {{
            throw new Error(data.detail || 'Password reset failed');
        }}

        e.target.hidden = true;
        r.textContent = data.message || 'Password updated. You can now sign in.';
    }} catch (err) {{
        r.textContent = err.message;
        b.disabled = false;
        b.textContent = 'Update password';
    }}
}});
</script>'''

    return _action_page(
        "Reset your password",
        "Choose a new password for your Ordexa account. "
        "This secure link can only be used once.",
        action_html=action,
    )


# --------------------------------------------------
# RESET PASSWORD
# Does not require the account to be email verified.
# --------------------------------------------------

@router.post("/reset-password")
async def reset_password(body: ResetPasswordRequest):
    db = mongo.get_db()
    now = datetime.now(timezone.utc)

    token_doc = await db["auth_email_tokens"].find_one({
        "token_hash": _hash_token(body.token),
        "purpose": "password_reset",
        "used_at": None,
        "expires_at": {"$gt": now},
    })

    if not token_doc:
        raise HTTPException(
            400,
            "This password reset link is invalid or has expired. Request a new one.",
        )

    claimed = await db["auth_email_tokens"].update_one(
        {
            "_id": token_doc["_id"],
            "used_at": None,
            "expires_at": {"$gt": now},
        },
        {"$set": {"used_at": now}},
    )

    if claimed.modified_count != 1:
        raise HTTPException(
            400,
            "This password reset link has already been used.",
        )

    result = await db["users"].update_one(
        {
            "_id": token_doc["user_id"],
            "is_active": {"$ne": False},
        },
        {
            "$set": {
                "password_hash": hasher.hash(body.new_password),
                "failed_attempts": 0,
                "locked_until": None,
            },
            "$inc": {"token_version": 1},
        },
    )

    if result.modified_count != 1:
        raise HTTPException(
            400,
            "This account is unavailable. Contact the owner.",
        )

    await db["auth_email_tokens"].update_many(
        {
            "user_id": token_doc["user_id"],
            "purpose": "password_reset",
            "used_at": None,
        },
        {"$set": {"used_at": now}},
    )

    return {
        "message": "Password updated. Please sign in with your new password."
    }


# --------------------------------------------------
# VERIFY EMAIL
# --------------------------------------------------

@router.post("/verify-email")
async def verify_email(body: TokenActionRequest):
    db = mongo.get_db()
    now = datetime.now(timezone.utc)

    token_doc = await db["auth_email_tokens"].find_one({
        "token_hash": _hash_token(body.token),
        "purpose": "email_verification",
        "used_at": None,
        "expires_at": {"$gt": now},
    })

    if not token_doc:
        raise HTTPException(
            400,
            "This verification link is invalid or has expired. Request another email.",
        )

    claimed = await db["auth_email_tokens"].update_one(
        {
            "_id": token_doc["_id"],
            "used_at": None,
        },
        {"$set": {"used_at": now}},
    )

    if claimed.modified_count != 1:
        raise HTTPException(
            400,
            "This verification link has already been used.",
        )

    await db["users"].update_one(
        {"_id": token_doc["user_id"]},
        {
            "$set": {
                "email_verified": True,
                "email_verified_at": now,
            }
        },
    )

    await db["auth_email_tokens"].update_many(
        {
            "user_id": token_doc["user_id"],
            "purpose": "email_verification",
            "used_at": None,
        },
        {"$set": {"used_at": now}},
    )

    return {
        "message": "Email verified successfully."
    }


# --------------------------------------------------
# RESEND VERIFICATION
# --------------------------------------------------

@router.post("/resend-verification")
async def resend_verification(body: ResendVerificationRequest):
    user = await mongo.get_db()["users"].find_one({
        "email": body.email,
        "is_active": {"$ne": False},
    })

    if user and not user.get("email_verified", True):
        await _send_verification(user)

    return {"message": GENERIC_RECOVERY}


# --------------------------------------------------
# CURRENT USER
# --------------------------------------------------

@router.get("/me", response_model=UserResponse)
async def me(user: dict = Depends(current_user)):
    return {
        "username": user["username"],
        "display_name": user.get(
            "display_name",
            user["username"],
        ),
        "email": user.get("email"),
        "role": user.get("role", "staff"),
        "is_active": user.get("is_active", True),
        "email_verified": user.get("email_verified", True),
    }


# --------------------------------------------------
# UPDATE PROFILE
# Changing email does not invalidate existing sessions.
# --------------------------------------------------

@router.patch("/me", response_model=UserResponse)
async def update_my_profile(
    body: ProfileUpdate,
    user: dict = Depends(current_user),
):
    changes = body.model_dump(exclude_unset=True)

    if not changes:
        raise HTTPException(
            400,
            "No profile changes supplied",
        )

    updates = {}
    changed_fields = []
    email_changed = False

    if "display_name" in changes:
        name = (changes["display_name"] or "").strip()

        if not name:
            raise HTTPException(
                422,
                "Display name cannot be empty",
            )

        if name != user.get(
            "display_name",
            user["username"],
        ):
            updates["display_name"] = name
            changed_fields.append("display_name")

    if "email" in changes:
        email = changes["email"]

        if email:
            email = str(email).strip().lower()

            duplicate = await mongo.get_db()["users"].find_one({
                "email": email,
                "_id": {"$ne": user["_id"]},
            })

            if duplicate:
                raise HTTPException(
                    409,
                    "Email address is already used by another account",
                )

        if email != user.get("email"):
            updates.update({
                "email": email,
                "email_verified": False,
                "email_verified_at": None,
            })

            changed_fields.append("email")
            email_changed = bool(email)

    if not updates:
        return {
            "username": user["username"],
            "display_name": user.get(
                "display_name",
                user["username"],
            ),
            "email": user.get("email"),
            "role": user.get("role", "staff"),
            "is_active": user.get("is_active", True),
            "email_verified": user.get("email_verified", True),
        }

    db = mongo.get_db()

    # Do not increment token_version for an email change.
    # Existing sessions remain valid.
    await db["users"].update_one(
        {"_id": user["_id"]},
        {"$set": updates},
    )

    now = datetime.now(timezone.utc)

    await db["audit_logs"].insert_one({
        "actor_id": user["_id"],
        "actor_username": user.get("username", "unknown"),
        "event": "PROFILE",
        "action": "profile.updated",
        "entity_type": "user",
        "entity_id": user.get("username"),
        "created_at": now,
        "details": {
            "changed_fields": changed_fields,
        },
    })

    updated = await db["users"].find_one({
        "_id": user["_id"]
    })

    if email_changed:
        # Invalidate old pending verification links.
        await db["auth_email_tokens"].update_many(
            {
                "user_id": user["_id"],
                "purpose": "email_verification",
                "used_at": None,
            },
            {"$set": {"used_at": now}},
        )

        await _send_verification(updated)

    return {
        "username": updated["username"],
        "display_name": updated.get(
            "display_name",
            updated["username"],
        ),
        "email": updated.get("email"),
        "role": updated.get("role", "staff"),
        "is_active": updated.get("is_active", True),
        "email_verified": updated.get("email_verified", True),
    }


# --------------------------------------------------
# ACTIVE DEVICES
# --------------------------------------------------

@router.get("/sessions")
async def list_sessions(
    user: dict = Depends(current_user),
):
    now = datetime.now(timezone.utc)

    rows = await mongo.get_db()["user_sessions"].find({
        "user_id": user["_id"],
        "revoked_at": None,
        "expires_at": {"$gt": now},
        "token_version": user.get("token_version", 0),
    }).sort(
        "last_active_at",
        -1,
    ).to_list(length=50)

    return {
        "items": [
            {
                "session_id": row["session_id"],
                "device_name": row.get(
                    "device_name",
                    "Unknown device",
                ),
                "platform": row.get("platform", "unknown"),
                "app_version": row.get("app_version", ""),
                "created_at": row["created_at"].isoformat(),
                "last_active_at": row["last_active_at"].isoformat(),
                "is_current": (
                    row["session_id"] == user.get("_session_id")
                ),
            }
            for row in rows
        ]
    }


@router.delete("/sessions/{session_id}")
async def revoke_session(
    session_id: str,
    user: dict = Depends(current_user),
):
    if session_id == user.get("_session_id"):
        raise HTTPException(
            400,
            "Use Sign out to end your current session",
        )

    result = await mongo.get_db()["user_sessions"].update_one(
        {
            "session_id": session_id,
            "user_id": user["_id"],
            "revoked_at": None,
        },
        {
            "$set": {
                "revoked_at": datetime.now(timezone.utc)
            }
        },
    )

    if result.modified_count != 1:
        raise HTTPException(
            404,
            "Session not found or already signed out",
        )

    return {"message": "Device signed out"}


@router.post("/sessions/revoke-others")
async def revoke_other_sessions(
    user: dict = Depends(current_user),
):
    result = await mongo.get_db()["user_sessions"].update_many(
        {
            "user_id": user["_id"],
            "session_id": {"$ne": user.get("_session_id")},
            "revoked_at": None,
        },
        {
            "$set": {
                "revoked_at": datetime.now(timezone.utc)
            }
        },
    )

    return {
        "message": "Other devices signed out",
        "revoked_count": result.modified_count,
    }


# --------------------------------------------------
# CHANGE PASSWORD
# Requires verified email.
# Signs out all devices.
# --------------------------------------------------

@router.post("/change-password")
async def change_password(
    body: ChangePasswordRequest,
    user: dict = Depends(current_user),
):
    if not user.get("email_verified", True):
        raise HTTPException(
            403,
            "Please verify your email address before changing your password.",
        )

    if not verify_password(
        user["password_hash"],
        body.current_password,
    ):
        raise HTTPException(
            400,
            "Current password is incorrect",
        )

    if verify_password(
        user["password_hash"],
        body.new_password,
    ):
        raise HTTPException(
            400,
            "Choose a password different from your current password",
        )

    now = datetime.now(timezone.utc)

    await mongo.get_db()["users"].update_one(
        {"_id": user["_id"]},
        {
            "$set": {
                "password_hash": hasher.hash(body.new_password)
            },
            "$inc": {
                "token_version": 1
            },
        },
    )

    await mongo.get_db()["user_sessions"].update_many(
        {
            "user_id": user["_id"],
            "revoked_at": None,
        },
        {
            "$set": {
                "revoked_at": now
            }
        },
    )

    return {
        "message": "Password changed. Please sign in again on all devices."
    }


# --------------------------------------------------
# LOGOUT
# --------------------------------------------------

@router.post("/logout", status_code=204)
async def logout(
    user: dict = Depends(current_user),
):
    session_id = user.get("_session_id")

    if session_id:
        await mongo.get_db()["user_sessions"].update_one(
            {
                "session_id": session_id,
                "user_id": user["_id"],
                "revoked_at": None,
            },
            {
                "$set": {
                    "revoked_at": datetime.now(timezone.utc)
                }
            },
        )
