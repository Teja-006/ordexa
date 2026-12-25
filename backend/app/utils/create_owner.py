"""Create the owner account, or reset its password: python -m app.utils.create_owner"""
import asyncio
from getpass import getpass
from app.core.security import hasher
from app.database import mongo

async def main() -> None:
    username = input("Owner username: ").strip().lower()
    password = getpass("Password ( 5+ characters, hidden): ")
    if not username or len(password) < 5 or password != getpass("Repeat password: "):
        raise SystemExit("Not saved: empty username, short password or passwords differ")
    await mongo.connect()
    try:
        users = mongo.get_db()["users"]
        if await users.find_one({"username": {"$ne": username}}):
            raise SystemExit("Not saved: an owner with another username already exists")
        await users.update_one({"username": username}, {
            "$set": {"password_hash": hasher.hash(password), "failed_attempts": 0, "locked_until": None, "role": "owner", "display_name": "Main Owner", "is_active": True},
            "$inc": {"token_version": 1}}, upsert=True)
        print("Owner saved")
    finally:
        await mongo.close()

asyncio.run(main())
