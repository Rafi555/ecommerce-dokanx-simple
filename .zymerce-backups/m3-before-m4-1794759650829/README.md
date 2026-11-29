# Zymerce Simple — Milestone 3 (Finance + Courier COD)

**Patch base:** `1.0.0-m2` → `1.0.0-m3`.

## Start locally (no MySQL)

```powershell
npm install
Copy-Item .env.example .env.local
npm run dev
```

Open `http://localhost:3000`. Your existing `data/commerce.json` is kept and finance arrays are added only when finance commands are executed.

Run `npm test`, `npm run typecheck`, and `npm run build` after installing dependencies.

## M3 operational screens

- **হিসাব ও লাভ-ক্ষতি** — delivered net sales, product cost, packaging, advertising, overheads, courier charges, estimated contribution, customer credit, supplier bills/payments, refund liabilities and customer collections.
- **কুরিয়ার ও COD হিসাব** — courier order list, per-order delivery/return fees, recorded COD deposits and remaining receivables.
- All M3 commands share the M2 JSON atomic-write document and idempotent command path.
- Financial amounts are **integer poisha**, never floating point in storage. The UI converts BDT input to poisha.

## Important accounting definitions and limits

1. Orders are recorded immediately, but sale revenue is **recognized for delivered orders and POS checkout**. COD becomes courier receivable after delivery, not cash.
2. The main profit number is **estimated contribution**: recognized order total minus authorized return amounts, product costs, entered advertising/packaging/other expenses and entered courier charges. This is not a certified P&L or accounting-standard income statement. Shipping receipts are included in order total.
3. A return from an undelivered courier order is not counted as delivered revenue. A partial delivered return reduces revenue; restocked returns reverse the associated product cost. Damaged/unrestocked goods retain product cost.
4. Customer payment and courier COD are separate. A manual customer payment is recorded; **no money is moved**. Likewise, courier deposit recording is NOT a provider API transaction.
5. Supplier bill/payable management is a ledger only. Purchasing stock and payable ledger are not yet unified.
6. Full double-entry accounting, bank reconciliation, payment-gateway refunds, ad-cost attribution per order, courier negative balances/payables and hosted MySQL migrations remain outside M3.
7. **Security:** API remains LOCAL-DEVELOPMENT-ONLY and production-blocked, because identity and permission enforcement are not implemented. Never expose this dev endpoint on a public VPS or cPanel deployment.
8. Local JSON supports single-server serialized transactions, not multi-process concurrent writes or production durability guarantees.

## Developer guide

- `src/commerce/finance.ts`: finance contracts, validation, and deterministic summaries.
- `src/commerce/engine.ts`: atomic, idempotent command dispatch; finance commands route to `financeCommand`.
- `src/commerce/model.ts`: existing commerce schema with optional finance record for backwards compatibility.
- `src/components/commerce/FinanceScreens.tsx`: responsive bilingual finance and courier screens.
- `tests/finance-engine.test.mjs`: domain contract tests.

## Commands added

`finance.collection`, `finance.expense`, `courier.charge`, `courier.settle`, `supplier.bill`, `supplier.payment`, `finance.refundPaid`.

All amounts use poisha. All financial actions accept `requestId` idempotency keys through existing `/api/commerce`.

**M4 scope:** external Meta, courier, SMS and SSLCOMMERZ adapters with sandbox integration. No APIs are connected in M3.

## Environment and startup (Windows PowerShell)

```powershell
npm install
Copy-Item .env.example .env.local
npm run dev
```

Open **http://localhost:3000**. Node.js 22 recommended (minimum per Next.js package: Node 20.9). Local backend stores data in `data/commerce.json`, which is created on the first commerce request. There is **no local MySQL dependency or connection**. The dev server binds to `127.0.0.1` by default.

For macOS/Linux, use `cp .env.example .env.local`.

Local environment:

```dotenv
COMMERCE_DEMO_ACCESS=enabled
DATA_DRIVER=json
DATA_DIRECTORY=./data
```

This JSON API is intentionally denied when `NODE_ENV=production`. **Do not bypass the guard for a public deployment**. Milestone 3 will replace it with the authenticated and transactional MySQL production adapter.

## Connected screens in Milestone 2

- Dashboard: actual local JSON orders and stock; clearly labeled estimated margin (not net profit).
- Orders: create, search/filter, update note, edit before packing, guarded transition graph, courier assignment, reserved/committed stock, full বিস্তারিত.
- Products: create, change name/prices/SKU/visibility, simple variant SKUs with parent + attributes, stock count adjustments with ledger.
- POS: creates a fulfilled in-store order and deducts inventory in the same local transaction.
- Customers: create and assign manual groups; orders automatically link by known phone.
- Marketing: valid fixed/percentage coupons, use limits, non-stacking automatic percent product promotions/free-shipping offers, component-based bundles and availability.
- Returns: partial/full quantity returns, optional component restocking, refund amount records (not actual payment transfer).

Existing Milestone 1 screens for Meta, courier API management, accounting, SMS, landing pages, AI, SEO, and tutorials remain UI previews until their respective milestones. The sidebar and language/theme selector remain intact.

## Business rules

- **Money:** integer poisha; UI input accepts ৳ and converts it to poisha; no floating-point financial storage.
- **Stock:** reserve at order creation, release on cancellation, deduct on courier dispatch or completed POS. Bundles consume underlying components, not separate stock.
- **Orders:** `new → call/confirmed/cancelled → packing → courier → delivered`; returns must use the return workflow (not merely set a status).
- **Order edits:** only before packing; the engine releases and rechecks stock in the same atomic transaction.
- **Promotions:** most valuable eligible automatic offer is applied; explicit coupon supersedes automatic offers; advanced stacking/BOGO is deferred.
- **Idempotency:** commands carry a request ID to protect against duplicate submissions.
- **Returns:** restock only inspected, selected returned items; record refunds without claiming money was actually sent.
- **Concurrency:** local JSON state is stored as one document, protected by a short-lived file lock and atomic rename. This is suitable for single-machine local testing, **not for concurrent multi-process production workloads**.

## Testing

```powershell
npm test
npm run typecheck
npm run build
```

`npm test` covers commerce domain and concurrent JSON storage. The production build and browser interaction should be verified on the machine where npm dependencies are installed. No real API provider is connected.

## Reset or back up local JSON

To reset the commerce test store: **stop the dev server**, copy `data/commerce.json` as a backup if needed, then delete it. Restart the dev server. Do not put real customer data in this demonstration.

The previous **Reset UI demo** command only clears Milestone 1 browser fixtures, not `data/commerce.json`.

## Developer ownership

| Path | Responsibility |
|---|---|
| `src/commerce/model.ts` | Canonical data types and command definitions |
| `src/commerce/seed.ts` | Initial sample merchant data |
| `src/commerce/engine.ts` | Pure commerce commands and rule enforcement |
| `src/commerce/storage.ts` | JSON adapter with transaction-style atomic document writes |
| `src/app/api/commerce/route.ts` | Local-only commerce HTTP API |
| `src/components/commerce/CommerceScreens.tsx` | Connected commerce UX, responsive across mobile/tablet/desktop |
| `src/components/AdminApp.tsx` | Milestone 1 app shell plus commerce API state and routing |
| `tests/commerce-domain.test.mjs` | Inventory/order/promotion/return tests |
| `tests/commerce-storage.test.mjs` | Concurrent writer/atomic persistence test |

All future patches should preserve `data/`, `.env.local`, local uploads, and merchant configuration. See `docs/PATCH_POLICY.md` and `docs/MILESTONE_2.md`.

## Upcoming milestones

M3: authenticated production-ready financial core (customer/supplier ledger, actual P&L, return refunds, courier COD reconciliation), secure MySQL production storage; M4: authorized Meta, courier, SMS and SSLCOMMERZ adapters plus publishing; M5: AI analysis, SEO, production QA and release candidate. The V1 scope is unchanged.
