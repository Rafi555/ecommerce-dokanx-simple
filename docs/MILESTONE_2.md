# Milestone 2 — Functional Commerce Engine

## Working on local JSON

- `src/commerce/engine.ts` is the pure validation and business-rule layer.
- `src/commerce/storage.ts` is the single-document atomic JSON development adapter.
- `src/app/api/commerce/route.ts` is a **local-only** mutation API, disabled in production.
- `src/components/commerce/CommerceScreens.tsx` contains connected commerce screens.
- `data/commerce.json` appears on first API request; it is ignored by Git and excluded from patches.

## Supported

Product create/edit; stock counts with reservations; bundle component stock; coupon validation and limits; create order; order quick notes; limited pre-dispatch order correction; strict status graph; courier selection + stock deduction; POS checkout; partial/full quantity returns with optional restock; refunds recorded but **not executed**; idempotent command IDs.

## Not completed in M2

Production identity/authentication/MySQL, actual payment collection, COD settlement, production shipping APIs, BOGO / tiered discounts / advanced coupon stacking, variants media uploader, exchanges that generate replacement orders, invoicing, advanced dynamic customer grouping, SMS/Meta/AI/SEO integrations. Some Milestone 1 screens still display UI demo data. **Do not use M2 to process real merchant money or expose the dev API on a publicly accessible host.**

## Status transition

`new → call/confirmed/cancelled`, `call → confirmed/cancelled`, `confirmed → packing/cancelled`, `packing → courier/cancelled`, `courier → delivered/returned`, `delivered → returned` via return workflow. Stock is reserved at creation and committed at dispatch, released on cancellation. Order edits are restricted to pre-packing stages. Returns restock components if inspection allows it.

## Migration contract for M3

Replace `getCommerce`/`mutateCommerce` with a MySQL repository and real transaction isolation; preserve command contracts. Add permissions, accounting entries, payment/COD settlement and user authentication. Never deploy `COMMERCE_DEMO_ACCESS=enabled` publicly.
