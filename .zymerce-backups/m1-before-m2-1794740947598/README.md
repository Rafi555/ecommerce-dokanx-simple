# Zymerce Simple — Milestone 1 (UI complete)

A Bangla-first, bilingual, responsive e-commerce admin UI for client demonstrations and as the UI contract for the remaining V1 milestones.

## Requirements
- Node.js 20.9+ (Node 22 LTS recommended)
- npm
- **No local MySQL**. No database setup is needed for Milestone 1.

## Local startup
```bash
npm install
cp .env.example .env.local     # Windows PowerShell: Copy-Item .env.example .env.local
npm run dev
```
Visit `http://localhost:3000`.

Production build:
```bash
npm run typecheck
npm run build
npm start
```

## Milestone 1 scope
- Fully navigable 18-section responsive app with sidebar, mobile bottom nav, tablet-friendly cards, hybrid critical notices, colored KPIs.
- Bangla/English switch under Settings → Language & Appearance; theme selector.
- Orders: search, filters, inline status, quick edit and notes, full বিস্তারিত dialog, create demo order, CSV.
- Products: product grid, add/edit demo product, stock warnings, CSV.
- Customers: list, groups, dues, opt-in status, add demo customer.
- POS, accounting/profit, courier/COD, returns, suppliers, promotions, coupons, offers, bundles, scheduled SMS, landing pages, Meta inbox/moderators, Ads/Pixel/CAPI, AI workspace, SEO, settings, tutorials, reports.
- Demo state is stored in **browser localStorage** for convenience; Reset demo restores fixtures. No real orders, messages, money movement, API calls or background jobs happen.

## Milestone responsibilities
| Milestone | Completion definition |
| --- | --- |
| 1 | Entire polished responsive UI and interaction contract; illustrative data only |
| 2 | Real commerce operations, local JSON persistence, validated order/inventory, product/variant/bundle/coupon logic |
| 3 | Financial ledger, returns, supplier accounting, courier COD reconciliation, actual profitability |
| 4 | Authorized Meta inbox/ads/Pixel/CAPI, courier APIs, SMS, SSLCOMMERZ, landing publishing |
| 5 | AI analysis providers, storefront SEO/sitemap/robots, tutorials polish, production MySQL adapter and deployment QA |

**Milestone 1 is not an operational e-commerce backend.** Its UI save buttons affect browser fixtures only. External integrations show Not Connected explicitly.

## Code ownership
- `src/app` — Next.js entry points and global responsive styling.
- `src/components/AdminApp.tsx` — shell, navigation, language and theme preference, demo persistence.
- `src/components/BusinessScreens.tsx` — Orders, Products, Customers, Dashboard.
- `src/components/OperationalScreens.tsx` — remaining workflows.
- `src/components/ui.tsx` — reusable UI primitives.
- `src/features/navigation.ts` — all main nav group definitions.
- `src/lib/types.ts` — demo domain types; future service contracts originate here.
- `src/lib/seed.ts` — illustrative Bengali fixtures.
- `src/lib/demo-store.ts` — demo localStorage; replace with JSON backend repository in Milestone 2.

## Development guardrails
1. Do not mix tenant or user identity into UI demo fixtures; V1 remains single-business.
2. Keep commercial business rules out of React components after Milestone 1. Move real operations into TypeScript services in Milestone 2.
3. Local development backend is JSON-only; production MySQL is activated only via environment configuration when ready. Never overwrite real store files in a patch.
4. Do not call a provider Connected without verified live authorization; no real credentials should be entered in this UI demonstration.
5. Store all money as integer minor units (paisa) once the production ledger is introduced; avoid floating-point calculations.
6. Test responsive workflows on 360px phone, 768px tablet, 1024px tablet landscape, and desktop.
7. Semantic labels and keyboard controls remain part of the long-term accessibility target.

## Patch process
Every future patch should include: compatible base version, changed paths, change log, preflight checks, schema/data migration notes, rollback instructions, and tests. Preserve `.env*`, merchant files and data. See `docs/PATCH_POLICY.md`.

## Caveats
- A Google Fonts connection is used for Hind Siliguri and Inter; offline fallback is system fonts. Vendor fonts in production if consistent rendering is required.
- Date-specific figures and financial numbers are illustrative for the client demo, not real merchant analytics.
- Screen-level English translation is a UI baseline, subject to native-language QA before V1 release.
