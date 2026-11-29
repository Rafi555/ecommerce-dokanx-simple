# Zymerce Simple v1.0.12 — cPanel preparation

This patch changes routes and presentation labels only. It does **not** certify production readiness. Do not enable live orders, payments, courier bookings or CAPI on the basis of this patch.

## Routes
- / = main storefront; /shop = retained storefront compatibility route
- /admin = owner dashboard; /admin/login = owner sign-in
- /login redirects to /admin/login
- Existing /admin/storefronts and /admin/storefront-themes remain protected.
- Existing checkout, cart, product, and success routes under /shop remain unchanged.

## cPanel staging prerequisites
- Node.js 22 supported by Setup Node.js App; configured application entrypoint depends on cPanel provider.
- HTTPS host and matching PUBLIC_BASE_URL set in the Node.js application environment.
- Separate staging MySQL database and restricted database user; only set DATA_DRIVER=mysql after tested schema/import verification.
- Dedicated staging secrets, owner credentials, uploads, and data. Never upload .env.local or data/ files from the supplied development ZIP.
- Ensure public_html does not expose source, .env, backups, or data files.
- Because the development platform is Windows, do not upload Windows node_modules or assume a Windows native build runs on Linux. Build on Linux CI or a verified cPanel deployment builder.
- Verify the hosting provider's supported standalone startup script and process monitoring.
- Set INTEGRATIONS_MODE so test environments never trigger external side effects. Validate each integration independently before activation.

## Release gates (not yet passed)
1. npm test, npm run typecheck, npm run build on the target baseline.
2. Confirm / shows storefront; /admin redirects unauthenticated users to /admin/login in hosted Node production mode.
3. Confirm admin API access rejects unauthenticated requests.
4. Complete MySQL migration reconciliation, concurrent checkout verification and backup/restore drill.
5. Verify webhook authentication, SSLCommerz, courier, SMS, Meta conversion and consent behavior with isolated fixtures.
6. Implement and validate request throttling for admin login, session revocation and durable integration queue before live launch.

## UI caveat
Some legacy sections use browser-local sample records. Their data is not authoritative and should not be used for real business decisions. The patch retains clear sample-data disclosure rather than making those sections appear connected to live business data.
