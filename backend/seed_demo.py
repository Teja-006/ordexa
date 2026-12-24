"""
Sri Vrindavan demo database seeder.

Run from the backend directory:
    python seed_demo.py

Uses backend/.env for MONGODB_URI, but ALWAYS writes to the separate
database `sri_vrindavan_demo` (never the configured production DB).

Optional:
    python seed_demo.py --reset   # deletes ONLY demo records in the demo DB
"""
import argparse
import asyncio
import random
from datetime import datetime, timedelta, timezone, date
from pathlib import Path

from bson import ObjectId
from pymongo import ASCENDING, DESCENDING, AsyncMongoClient, IndexModel
from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import SecretStr


DEMO_DB_NAME = "sri_vrindavan_demo"
MARKER = "ordexa_demo_v1"
RNG = random.Random(20261215)

NAMES = [
    "Aarav Sharma", "Aditi Reddy", "Arjun Rao", "Ananya Mehta", "Aditya Kumar",
    "Akash Varma", "Anjali Gupta", "Bhavana Reddy", "Charan Teja", "Divya Nair",
    "Farhan Khan", "Gautham Reddy", "Harika Rao", "Ishita Shah", "Jaya Lakshmi",
    "Karthik Reddy", "Keerthi Varma", "Lavanya Rao", "Manoj Kumar", "Meghana Das",
    "Nikhil Sharma", "Pooja Gupta", "Pranav Reddy", "Priya Nair", "Rahul Verma",
    "Sahana Rao", "Sai Kiran", "Sanjana Mehta", "Shreya Iyer", "Siddharth Rao",
    "Sneha Reddy", "Srinivas Rao", "Swathi Kumar", "Tanmay Shah", "Tejaswi Reddy",
    "Uday Kumar", "Varun Mehta", "Vasavi Rao", "Vijay Sharma", "Yamini Reddy",
    "Abhinav Joshi", "Amrutha Nair", "Bharath Reddy", "Chandana Rao", "Deepak Varma",
    "Harsha Kumar", "Kavya Sharma", "Madhavi Reddy", "Rohit Nair", "Sravya Rao",
]
AREAS = ["Kukatpally", "Miyapur", "Madhapur", "Kondapur", "Ameerpet", "SR Nagar",
         "Banjara Hills", "Jubilee Hills", "Secunderabad", "Himayatnagar", "Manikonda",
         "Gachibowli", "Begumpet", "Dilsukhnagar", "LB Nagar"]
GARMENTS = [
    ("Blouse", "BLOUSE", 65000, True), ("Kurta", "KURTA", 90000, False),
    ("Shirt", "SHIRT", 45000, False), ("Pant", "PANT", 50000, False),
    ("Lehenga", "LEHENGA", 250000, True), ("Salwar Suit", "SUIT", 140000, True),
    ("Churidar", "CHURIDAR", 80000, False), ("Dress", "DRESS", 120000, True),
]
METHODS = ["CASH", "UPI", "BANK", "OTHER"]
CLOSED = {"DELIVERED", "CANCELLED"}
CUTTING = ["ORDER_PLACED", "CUTTING_PENDING", "CUTTING_IN_PROGRESS", "CUTTING_COMPLETED"]
MAGGAM = ["MAGGAM_PENDING", "MAGGAM_IN_PROGRESS", "MAGGAM_COMPLETED"]
STITCHING = ["STITCHING_PENDING", "STITCHING_IN_PROGRESS", "STITCHING_COMPLETED"]
READY = "READY_FOR_DELIVERY"
OUT = "OUT_FOR_DELIVERY"


class Env(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")
    mongodb_uri: SecretStr
    mongodb_db: str = "sri_vrindavan"


def utc(dt):
    return dt.astimezone(timezone.utc)


def stage_flow(has_maggam):
    return CUTTING + (MAGGAM if has_maggam else []) + STITCHING + [READY]


def stage_for(has_maggam, index):
    flow = stage_flow(has_maggam)
    return flow[min(index, len(flow)-1)]


def money_amount(base, spread=0.25):
    return max(15000, int(base * RNG.uniform(1-spread, 1+spread)))


async def main(reset=False):
    env = Env()
    client = AsyncMongoClient(env.mongodb_uri.get_secret_value(), serverSelectionTimeoutMS=10000, tz_aware=True)
    try:
        await client.admin.command("ping")
        if env.mongodb_db == DEMO_DB_NAME:
            raise RuntimeError("MONGODB_DB already points to the demo database. Set it back to your production DB before seeding.")
        source_db = client[env.mongodb_db]
        db = client[DEMO_DB_NAME]
        if reset:
            # Delete only documents carrying this script's marker.
            for collection in ["customers", "orders", "order_items", "payments", "order_history"]:
                await db[collection].delete_many({"demo_seed": MARKER})
            await db["counters"].delete_one({"_id": "order_demo"})
        existing = await db["customers"].count_documents({"demo_seed": MARKER})
        if existing:
            print(f"Demo database already contains {existing} seeded customers.")
            print("Nothing changed. Run `python seed_demo.py --reset` to rebuild demo records.")
            return

        now = datetime.now(timezone.utc)
        today = date.today()
        customers = []
        for i, name in enumerate(NAMES):
            # Clearly fictional, non-routable-looking test numbers; do not use for real contact.
            phone = f"+910000{100000 + i:06d}"
            created = now - timedelta(days=RNG.randint(30, 360))
            customers.append({
                "_id": ObjectId(), "name": name, "phone": phone,
                "address": f"Demo address {i+1}, {RNG.choice(AREAS)}, Hyderabad",
                "location": RNG.choice(AREAS),
                "notes": "DEMO DATA — fictional customer. Do not contact.",
                "created_at": created, "demo_seed": MARKER,
            })
        await db["customers"].insert_many(customers)

        # Copy the existing owner's password hash so the same owner can sign in
        # after temporarily switching the app to the demo database. No plaintext
        # password is read or stored. Increment token_version to invalidate old tokens.
        owner = await source_db["users"].find_one({})
        if owner:
            owner = dict(owner)
            owner["token_version"] = int(owner.get("token_version", 0)) + 1
            owner["failed_attempts"] = 0
            owner["locked_until"] = None
            await db["users"].replace_one({"_id": owner["_id"]}, owner, upsert=True)
        else:
            print("WARNING: No owner account found in the configured source database.")
            print("Create an owner in the demo DB with: python -m app.utils.create_owner")

        orders, items, payments, histories = [], [], [], []
        order_counter = 0
        for n in range(150):
            order_counter += 1
            customer = RNG.choice(customers)
            # Ensure a mix of historical, current, upcoming and overdue deliveries.
            if n < 105:
                age_days = RNG.randint(10, 330)
                created_at = now - timedelta(days=age_days, hours=RNG.randint(0, 10))
                delivery_date = (created_at.date() + timedelta(days=RNG.randint(5, 18))).isoformat()
                delivered = True
                cancelled = (n % 23 == 0)
            else:
                age_days = RNG.randint(0, 24)
                created_at = now - timedelta(days=age_days, hours=RNG.randint(0, 8))
                delivery_offset = RNG.choice([-8, -3, -1, 0, 1, 2, 4, 7, 10, 14])
                delivery_date = (today + timedelta(days=delivery_offset)).isoformat()
                delivered = False
                cancelled = False

            delivery_method = "HOME" if n % 4 == 0 else "PICKUP"
            order_id = ObjectId()
            order_items = []
            item_count = RNG.randint(1, 3)
            subtotal = 0
            all_ready = True
            item_statuses = []
            for j in range(item_count):
                garment, category, base_rate, maggam = RNG.choice(GARMENTS)
                has_maggam = bool(maggam and RNG.random() < 0.65)
                quantity = RNG.randint(1, 3)
                rate = money_amount(base_rate)
                extra = RNG.choice([0, 0, 5000, 10000, 15000]) if has_maggam else 0
                line_total = quantity * rate + extra
                subtotal += line_total

                if cancelled:
                    status = "CANCELLED"
                elif delivered:
                    status = "DELIVERED"
                elif n >= 145:
                    status = READY
                elif n >= 140:
                    status = "STITCHING_COMPLETED"
                else:
                    flow = stage_flow(has_maggam)
                    # Distribute live items across production stages.
                    max_idx = min(len(flow)-2, max(0, (n - 105) // 7))
                    status = flow[RNG.randint(0, max_idx)]
                item_statuses.append(status)
                if status not in (READY, OUT, "DELIVERED", "CANCELLED"):
                    all_ready = False
                order_items.append({
                    "_id": ObjectId(), "order_id": order_id,
                    "name": garment, "category": category,
                    "fabric": RNG.choice(["Cotton", "Silk", "Georgette", "Linen", "Customer supplied"]),
                    "colour": RNG.choice(["Blue", "Maroon", "Black", "Green", "Cream", "Pink"]),
                    "size": RNG.choice(["S", "M", "L", "XL", "Custom"]),
                    "measurements": "Demo measurements — verify before production",
                    "instructions": RNG.choice(["", "Regular fit", "Custom neck design", "Extra lining"]),
                    "quantity": quantity, "rate_paise": rate, "extra_paise": extra,
                    "maggam": has_maggam, "status": status,
                    "demo_seed": MARKER,
                })
            discount = RNG.choice([0, 0, 0, 5000, 10000])
            total = max(0, subtotal - discount)
            if cancelled:
                paid = 0
                order_status = "CANCELLED"
            elif delivered:
                paid = total
                order_status = "DELIVERED"
            else:
                paid = int(total * RNG.choice([0.25, 0.4, 0.5, 0.7, 1.0]))
                if all_ready:
                    order_status = READY
                else:
                    # Use earliest item stage to represent the overall order stage.
                    flow_all = CUTTING + MAGGAM + STITCHING + [READY]
                    current = [x for x in item_statuses if x not in ("CANCELLED", "DELIVERED")]
                    order_status = min(current, key=lambda x: flow_all.index(x)) if current else READY

            expected = delivery_date
            order = {
                "_id": order_id,
                "order_number": f"SV-D{order_counter:05d}",
                "customer_id": customer["_id"],
                "customer_name": customer["name"],
                "customer_phone": customer["phone"],
                "address": customer["address"],
                "expected_delivery_date": expected,
                "delivery_method": delivery_method,
                "notes": "DEMO ORDER — fictional data",
                "discount_paise": discount,
                "gst_percent": 0,
                "status": order_status,
                "subtotal_paise": subtotal,
                "total_paise": total,
                "paid_paise": paid,
                "created_at": created_at,
                "demo_seed": MARKER,
            }
            if order_status in (READY, OUT, "DELIVERED"):
                order["ready_at"] = created_at + timedelta(days=RNG.randint(2, 8))
            if order_status == "DELIVERED":
                order["delivered_at"] = created_at + timedelta(days=RNG.randint(5, 18))
            orders.append(order)
            items.extend(order_items)

            # Multiple collections on some orders; amount sum always equals paid_paise.
            if paid > 0:
                first_amount = paid if RNG.random() < 0.45 else max(1, int(paid * RNG.uniform(0.3, 0.7)))
                payment_amounts = [first_amount]
                if paid > first_amount:
                    payment_amounts.append(paid - first_amount)
                for k, amount in enumerate(payment_amounts):
                    paid_at = created_at + timedelta(days=min(k * 2, 3))
                    payments.append({
                        "_id": ObjectId(), "order_id": order_id,
                        "amount_paise": amount, "method": RNG.choice(METHODS),
                        "reference": f"DEMO-{order_counter:05d}-{k+1}",
                        "idempotency_key": f"demo-{order_counter:05d}-{k+1}",
                        "paid_at": paid_at, "demo_seed": MARKER,
                    })
            histories.append({
                "_id": ObjectId(), "order_id": order_id,
                "from": None, "to": order_status, "changed_at": created_at,
                "note": "Demo seed record", "demo_seed": MARKER,
            })

        await db["orders"].insert_many(orders)
        await db["order_items"].insert_many(items)
        if payments:
            await db["payments"].insert_many(payments)
        await db["order_history"].insert_many(histories)
        await db["counters"].update_one(
            {"_id": "order"}, {"$set": {"n": order_counter}}, upsert=True
        )

        # Indexes matching the application's normal query patterns.
        await db["customers"].create_indexes([
            IndexModel("phone"), IndexModel("name")
        ])
        await db["orders"].create_indexes([
            IndexModel("order_number", unique=True),
            IndexModel([("customer_id", ASCENDING), ("created_at", DESCENDING)]),
            IndexModel([("status", ASCENDING), ("expected_delivery_date", ASCENDING)]),
        ])
        await db["order_items"].create_indexes([IndexModel("order_id"), IndexModel("status")])
        await db["payments"].create_indexes([
            IndexModel("order_id"), IndexModel("paid_at"),
            IndexModel("idempotency_key", unique=True),
        ])
        await db["order_history"].create_indexes([
            IndexModel([("order_id", ASCENDING), ("changed_at", DESCENDING)])
        ])

        print(f"\nCreated demo database: {DEMO_DB_NAME}")
        print(f"Customers: {len(customers)}")
        print(f"Orders: {len(orders)}")
        print(f"Garment items: {len(items)}")
        print(f"Payment transactions: {len(payments)}")
        print("\nAll generated records are marked demo_seed='ordexa_demo_v1'.")
        print(f"Source database `{env.mongodb_db}` was read only to copy the owner login hash.")
        print("The configured production database business data was NOT modified.")
        print("\nTo view this data in the app, temporarily set MONGODB_DB=sri_vrindavan_demo")
        print("in backend/.env, restart FastAPI, and sign in with your existing owner account.")
    finally:
        await client.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--reset", action="store_true",
                        help="Delete only this script's marked demo records, then recreate them.")
    args = parser.parse_args()
    asyncio.run(main(args.reset))
