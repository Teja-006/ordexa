# Scanning tests (Dashboard > New Order)
| # | Case | Expected |
|---|---|---|
| 1 | New customer, both documents | Customer and order created together; measurements appear on each garment |
| 2 | Phone of a saved customer | "Use <name>" selected; no new customer |
| 3 | Receipt with no phone | Red warning; Confirm needs a phone |
| 4 | Unreadable amount | Empty or orange field; cannot confirm without a rate or amount |
| 5 | Unreadable measurement | Orange value; edit or remove it |
| 6 | Several garments | One card each |
| 7 | Several measurement groups | Matched to garments; leftovers listed to move |
| 8 | Total differs from garments | Red warning |
| 9 | Receipt only | Works; add measurements by hand |
| 10 | Measurement sheet only | Not supported yet (needs an existing order) |
| 11 | Tap Confirm twice | One order (same request id) |
| 12 | Network off while reading | Error, photos kept, Try again works |
After a scan, `db.bill_scans` must have no new documents and no image data anywhere in MongoDB.
