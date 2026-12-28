
from datetime import datetime, timedelta, timezone

from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, Query

from app.core.security import current_user, hasher, require_roles
from app.database import mongo
from app.schemas.admin import UserCreate, UserUpdate


router = APIRouter(tags=["admin"])


def safe_user(doc: dict, now: datetime) -> dict:
    seen = doc.get("last_seen_at")

    online = bool(
        seen
        and seen >= now - timedelta(minutes=2)
        and doc.get("is_active", True)
    )

    role = doc.get("role", "staff")

    result = {
        "id": str(doc["_id"]),
        "username": doc["username"],
        "display_name": doc.get("display_name", doc["username"]),
        "email": doc.get("email"),
        "role": role,
        "is_active": doc.get("is_active", True),
        "online": online,
        "last_seen_at": seen,
        "created_at": doc.get("created_at"),
        "email_verified": doc.get("email_verified", True),
    }

    if role == "family":
        result["permissions"] = {
            "view_financial_reports": doc.get(
                "permissions", {}
            ).get("view_financial_reports", False)
        }

    return result


@router.get("/admin/users")
async def list_users(
    actor: dict = Depends(require_roles("owner")),
):
    now = datetime.now(timezone.utc)

    docs = (
        await mongo.get_db()["users"]
        .find({})
        .sort("username", 1)
        .to_list()
    )

    items = [safe_user(doc, now) for doc in docs]

    return {
        "items": items,
        "total": len(items),
        "online": sum(1 for item in items if item["online"]),
    }


@router.post("/admin/users", status_code=201)
async def create_user(
    body: UserCreate,
    actor: dict = Depends(require_roles("owner")),
):
    db = mongo.get_db()

    username = body.username.strip().lower()
    email = str(body.email).strip().lower()

    if await db["users"].find_one({"username": username}):
        raise HTTPException(409, "Username already exists")

    if await db["users"].find_one({"email": email}):
        raise HTTPException(409, "Email address already exists")

    now = datetime.now(timezone.utc)

    doc = {
        "username": username,
        "display_name": body.display_name.strip(),
        "email": email,
        "password_hash": hasher.hash(body.password),
        "role": body.role,
        "is_active": True,
        "token_version": 0,
        "failed_attempts": 0,
        "locked_until": None,
        "created_at": now,
        "email_verified": False,
"email_verified_at": None,
    }

    if body.role == "family":
        doc["permissions"] = {
            "view_financial_reports": body.view_financial_reports
        }

    result = await db["users"].insert_one(doc)

    await db["audit_logs"].insert_one({
        "actor_id": actor["_id"],
        "actor_username": actor["username"],
        "action": "user.created",
        "entity_type": "user",
        "entity_id": str(result.inserted_id),
        "created_at": now,
        "details": {
            "username": username,
            "role": body.role,
            "email": email,
            "view_financial_reports": (
                body.view_financial_reports
                if body.role == "family"
                else None
            ),
        },
    })

    doc["_id"] = result.inserted_id

    return safe_user(doc, now)


@router.patch("/admin/users/{user_id}")
async def update_user(
    user_id: str,
    body: UserUpdate,
    actor: dict = Depends(require_roles("owner")),
):
    if not ObjectId.is_valid(user_id):
        raise HTTPException(404, "User not found")

    db = mongo.get_db()

    target = await db["users"].find_one({
        "_id": ObjectId(user_id)
    })

    if not target:
        raise HTTPException(404, "User not found")

    if target["_id"] == actor["_id"]:
        raise HTTPException(
            409,
            "You cannot change your own account here",
        )

    if target.get("role") == "owner":
        raise HTTPException(
            403,
            "The Main Owner account is protected",
        )

    changes = body.model_dump(
        exclude_unset=True,
        exclude_none=True,
    )

    if not changes:
        return safe_user(target, datetime.now(timezone.utc))

    old_role = target.get("role", "staff")
    new_role = changes.get("role", old_role)

    if (
        "view_financial_reports" in changes
        and new_role != "family"
    ):
        raise HTTPException(
            400,
            "Financial report access is available only for Family accounts",
        )

    update_fields = {}

    for field in ("display_name", "email", "is_active", "role"):
        if field in changes:
            update_fields[field] = changes[field]

    if "email" in update_fields:
        update_fields["email"] = str(
            update_fields["email"]
        ).strip().lower()
        duplicate = await db["users"].find_one({
            "email": update_fields["email"],
            "_id": {"$ne": target["_id"]},
        })

        if duplicate:
            raise HTTPException(
                409,
                "Email address already exists",
            )

        if update_fields["email"] != target.get("email"):
            update_fields["email_verified"] = False
            update_fields["email_verified_at"] = None

    # Build the permissions object as one update field.
    # This avoids conflicting MongoDB parent/dotted-path updates.
    if old_role == "family" and new_role == "family":
        current_permissions = target.get("permissions", {})
        permissions = {
            "view_financial_reports": current_permissions.get(
                "view_financial_reports", False
            )
        }

        if "view_financial_reports" in changes:
            permissions["view_financial_reports"] = (
                changes["view_financial_reports"]
            )

        update_fields["permissions"] = permissions

    elif new_role == "family":
        update_fields["permissions"] = {
            "view_financial_reports": changes.get(
                "view_financial_reports", False
            )
        }

    elif old_role == "family":
        update_fields["permissions"] = {}

    update_query = {"$set": update_fields}

    # Invalidate existing tokens when deactivating an account
    # or changing its role.
    if (
        changes.get("is_active") is False
        or new_role != old_role
    ):
        update_query["$inc"] = {"token_version": 1}

    await db["users"].update_one(
        {"_id": target["_id"]},
        update_query,
    )

    now = datetime.now(timezone.utc)

    audit_details = {
        key: value
        for key, value in changes.items()
    }

    await db["audit_logs"].insert_one({
        "actor_id": actor["_id"],
        "actor_username": actor["username"],
        "action": "user.updated",
        "entity_type": "user",
        "entity_id": user_id,
        "created_at": now,
        "details": audit_details,
    })

    updated = await db["users"].find_one({
        "_id": target["_id"]
    })
    return safe_user(updated, now)


@router.get("/admin/audit")
async def audit_logs(
    actor: dict = Depends(require_roles("owner", "developer")),
    user_id: str | None = None,
    action: str | None = None,
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=100),
):
    # Exclude old generic middleware records such as api.post,
    # api.patch and api.delete. Keep the original records in MongoDB.
    match = {
        "action": {
            "$not": {
                "$regex": "^api\\."
            }
        }
    }

    if user_id and ObjectId.is_valid(user_id):
        match["actor_id"] = ObjectId(user_id)

    if action:
        match["action"] = action

    col = mongo.get_db()["audit_logs"]

    docs = (
        await col.find(match)
        .sort("created_at", -1)
        .skip((page - 1) * page_size)
        .limit(page_size)
        .to_list()
    )

    items = []

    for item in docs:
        item["id"] = str(item.pop("_id"))

        if isinstance(item.get("actor_id"), ObjectId):
            item["actor_id"] = str(item["actor_id"])

        # Developers can read audit events but should not see
        # financial information inside audit details.
        if actor.get("role") == "developer":
            details = item.get("details") or {}

            sensitive_keys = {
                "amount",
                "amount_paise",
                "total_paise",
                "paid_paise",
                "balance_paise",
                "sales_paise",
                "pending_paise",
                "collected_paise",
                "profit",
                "revenue",
            }

            item["details"] = {
                key: value
                for key, value in details.items()
                if key.lower() not in sensitive_keys
            }

        items.append(item)

    return {
        "items": items,
        "total": await col.count_documents(match),
        "page": page,
    }


@router.get("/admin/sessions")
async def active_sessions(
    actor: dict = Depends(require_roles("owner", "developer")),
):
    now = datetime.now(timezone.utc)

    docs = await mongo.get_db()["users"].find({
        "is_active": {"$ne": False}
    }).to_list()

    items = [safe_user(doc, now) for doc in docs]

    return {
        "items": items,
        "online": sum(1 for item in items if item["online"]),
    }
