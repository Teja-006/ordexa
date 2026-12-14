# Architecture

    Android app (Expo, TypeScript) --HTTPS/JWT--> FastAPI --> MongoDB Atlas
                                                    |--> OCR provider, PDF, Expo Push

The app never talks to MongoDB and holds no secrets.

## Folders
    backend/app/api/routes  HTTP endpoints
    backend/app/core        configuration, security
    backend/app/database    connection and indexes
    backend/app/models      stored document shapes
    backend/app/schemas     request and response validation
    backend/app/services    business rules
    backend/app/utils       shared helpers
    mobile/app              screens (Expo Router)
    mobile/src              API client, theme, components

## Rules for later phases
- Money is stored as integer paise, never floating point.
- Timestamps are stored in UTC. "Today" means the Asia/Kolkata day.
- The advance is the first payment record, so it is never counted twice.
- total = items + extra charges - discount + GST; balance = total - sum(payments).
- Production status lives on each garment. The order status is derived from its garments.
- Invoices keep a snapshot of customer, item and price data.
- Order and invoice numbers come from a small `counters` collection (atomic increment).
- Bill images need persistent storage, not the server's local disk.
