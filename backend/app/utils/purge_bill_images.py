"""One-time cleanup of bill photos saved by the earlier version:  python -m app.utils.purge_bill_images"""
import asyncio
from app.database import mongo

async def main() -> None:
    await mongo.connect()
    try:
        col = mongo.get_db()["bill_scans"]
        if input(f"Delete all {await col.count_documents({})} saved bill photos? Type DELETE: ") == "DELETE":
            print(f"Deleted {(await col.delete_many({})).deleted_count}")
    finally:
        await mongo.close()

asyncio.run(main())
