"""Backup:  python -m app.utils.backup
Restore into an EMPTY database:  python -m app.utils.backup backups/<file>.json"""
import asyncio
import sys
from datetime import datetime
from pathlib import Path
from bson import json_util
from app.database import mongo

async def main() -> None:
    await mongo.connect()
    try:
        db = mongo.get_db()
        names = [*mongo.INDEXES, "counters"]
        if len(sys.argv) > 1:
            for name in names:
                if await db[name].count_documents({}):
                    raise SystemExit(f"Not restored: {name} already has data")
            data = json_util.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
            for name, docs in data.items():
                if docs:
                    await db[name].insert_many(docs)
            print("Restored")
        else:
            data = {name: await db[name].find().to_list() for name in names}
            path = Path("backups") / f"{datetime.now():%Y%m%d-%H%M%S}.json"
            path.parent.mkdir(exist_ok=True)
            path.write_text(json_util.dumps(data), encoding="utf-8")
            print(f"Saved {path}")
    finally:
        await mongo.close()

asyncio.run(main())
