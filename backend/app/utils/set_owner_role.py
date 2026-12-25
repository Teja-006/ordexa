"""Promote the existing shop owner account after deploying RBAC.

Run: python -m app.utils.set_owner_role
This does not change the password.
"""
import asyncio
from app.database import mongo

async def main():
    username = input("Existing owner username: ").strip().lower()
    if not username:
        raise SystemExit("Username is required")
    await mongo.connect()
    try:
        users = mongo.get_db()["users"]
        result = await users.update_one(
            {"username": username},
            {"$set": {"role": "owner", "display_name": "Main Owner", "is_active": True}},
        )
        if not result.matched_count:
            raise SystemExit("No account found. Check the username.")
        await users.update_many(
            {"username": {"$ne": username}, "role": {"$exists": False}},
            {"$set": {"role": "staff", "is_active": True}},
        )
        print("Owner role assigned. Existing other accounts without a role were set to staff.")
    finally:
        await mongo.close()

asyncio.run(main())
