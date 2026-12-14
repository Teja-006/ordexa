import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI
from app.api.routes import health
from app.database import mongo

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")

@asynccontextmanager
async def lifespan(_: FastAPI):
    await mongo.connect()
    yield
    await mongo.close()

app = FastAPI(title="Sri Vrindavan API", version="0.1.0", lifespan=lifespan)
app.include_router(health.router, prefix="/api/v1")
