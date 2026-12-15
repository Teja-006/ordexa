import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI
from app.api.routes import auth, customers, dashboard, health, orders
from app.database import mongo

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")

@asynccontextmanager
async def lifespan(_: FastAPI):
    await mongo.connect()
    yield
    await mongo.close()

app = FastAPI(title="Sri Vrindavan API", version="0.8.0", lifespan=lifespan)
for module in (health, auth, dashboard, customers, orders):
    app.include_router(module.router, prefix="/api/v1")
