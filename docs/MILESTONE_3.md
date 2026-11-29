# M3 — Accounting, profitability and courier COD

- Delivery status != money received. Customer credit and courier receivable are different ledgers.
- Collection, expense, courier charge, courier settlement, supplier bill and payment, authorized refund paid are backed by JSON.
- Courier per-order COD caps; partial settlements; unique references per order; idempotency keys.
- Profit uses stored line costs and item returns; refund funds are not moved by software.
- Concurrency: existing single-document atomic JSON writes and lock.
- API remains disabled in production. Real merchant payments and public deployment are not safe yet.
- No local MySQL is required or started.
