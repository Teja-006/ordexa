
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.api.routes import (
    scans,
    auth,
    customers,
    reports,
    dashboard,
    health,
    invoices,
    notifications,
    orders,
    version,
    studio,
    admin,
)
from app.database import mongo
import logging
import re


class MaskAccessTokenFilter(logging.Filter):
    def filter(self, record):
        message = record.getMessage()
        message = re.sub(
            r"(access_token=)[^&\s\"']+",
            r"\1***MASKED***",
            message
        )
        record.msg = message
        record.args = ()
        return True


logging.getLogger("httpx").addFilter(MaskAccessTokenFilter())


logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s %(message)s",
)


@asynccontextmanager
async def lifespan(_: FastAPI):
    await mongo.connect()
    yield
    await mongo.close()


app = FastAPI(
    title="Sri Vrindavan API",
    version="1.0.0",
    lifespan=lifespan,
)


for module in (
    health,
    auth,
    dashboard,
    customers,
    orders,
    invoices,
    notifications,
    version,
    reports,
    studio,
    admin,
):
    app.include_router(module.router, prefix="/api/v1")

# Publicly reachable only with the independent CRON_SECRET header.
app.include_router(studio.scheduler_router, prefix="/api/v1")

app.include_router(scans.router, prefix="/api/v1")
