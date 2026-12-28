from pymongo import ASCENDING as UP, DESCENDING as DOWN, AsyncMongoClient, IndexModel
from pymongo.asynchronous.database import AsyncDatabase
from app.core.config import get_settings

_client: AsyncMongoClient | None = None

INDEXES = {
    "users": [IndexModel("username", unique=True)],
    "user_sessions": [IndexModel("session_id", unique=True), IndexModel([("user_id", UP), ("created_at", DOWN)]), IndexModel("expires_at", expireAfterSeconds=0)],
    "audit_logs": [IndexModel([("created_at", DOWN)]), IndexModel([("actor_id", UP), ("created_at", DOWN)])],
    "customers": [IndexModel("phone"), IndexModel("name")],  # phone is NOT unique
    "orders": [IndexModel("order_number", unique=True),
               IndexModel("request_id", unique=True, partialFilterExpression={"request_id": {"$type": "string"}}),
               IndexModel([("customer_id", UP), ("created_at", DOWN)]),
               IndexModel([("status", UP), ("expected_delivery_date", UP)])],
    "order_items": [IndexModel("order_id"), IndexModel("status")],
    "production_tasks": [IndexModel("order_item_id"),
                         IndexModel([("type", UP), ("status", UP), ("expected_return_date", UP)])],
    "payments": [IndexModel("order_id"), IndexModel("paid_at"),
                 IndexModel("idempotency_key", unique=True)],  # blocks double submits
    "invoices": [IndexModel("invoice_number", unique=True), IndexModel("order_id")],
    "bill_scans": [IndexModel("order_id"), IndexModel("verification_status")],
    "studio_drafts": [IndexModel([("owner_id", UP), ("created_at", DOWN)]), IndexModel("status")],
    "order_history": [IndexModel([("order_id", UP), ("changed_at", DOWN)])],
    "notifications": [IndexModel([("user_id", UP), ("created_at", DOWN)])],
}

async def connect() -> None:
    """Open the connection and create indexes. Fails loudly if Atlas is unreachable."""
    global _client
    s = get_settings()
    _client = AsyncMongoClient(s.mongodb_uri.get_secret_value(),
                               serverSelectionTimeoutMS=5000, tz_aware=True)
    await ping()
    for name, indexes in INDEXES.items():
        await get_db()[name].create_indexes(indexes)

async def close() -> None:
    global _client
    if _client:
        await _client.close()
        _client = None

def get_db() -> AsyncDatabase:
    if _client is None:
        raise RuntimeError("Database is not connected")
    return _client[get_settings().mongodb_db]

async def ping() -> None:
    await get_db().command("ping")
