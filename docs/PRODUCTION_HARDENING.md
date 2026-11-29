# Zymerce Simple — Production Hardening Candidate

**This is NOT a production release certification.** The patch addresses several critical blockers but does not establish provider-live, payment-compliant readiness.

## Included
- Single-owner sign-in with scrypt password verifier, HMAC-signed HTTP-only cookie, server checks on admin routes and mutations, same-origin write requests.
- Production MySQL 8 InnoDB **transactional document adapter** using `SELECT ... FOR UPDATE`; local remains JSON. No localhost MySQL.
- Owner-protected theme edit/publish, draft and image uploads; persistent `MEDIA_DIRECTORY` for image storage.
- COD checkout enabled only with production MySQL; server-side coupon/shipping quote; delivery fees shown before payment; rate limiting by phone (MySQL) plus mandatory reverse-proxy IP rate limiting.
- Patched Next.js 15.5.29 (security fixes) and mysql2 dependency. Run `npm audit` after `npm install`.

## Deployment (VPS recommended, Node process on cPanel only where supported)
1. Back up project and MySQL; never upload `.env.local`, `data`, `.zymerce-backups` to public folders.
2. Use Node.js 22 LTS, `npm install`, `npm test`, `npm run typecheck`, `npm run build`.
3. Create MySQL database/user with least privileges; run `sql/001_documents.sql`, `sql/002_checkout_rate.sql`.
4. If importing local data, copy `data/commerce.json` to a secure path; set `NODE_ENV=production`, `MYSQL_URL`, `DATA_DIRECTORY`; run `node scripts/import-json-to-mysql.mjs` exactly once (refuses overwrite). This imports commerce and, when present, published appearance and draft settings; copy media files separately to MEDIA_DIRECTORY. Verify counts, backups and balances.
5. Generate `ADMIN_PASSWORD_SCRYPT` and `SESSION_SECRET` via `npm run auth:generate`; set `ADMIN_EMAIL` and `PUBLIC_BASE_URL=https://yourdomain.com`.
6. Configure `DATA_DRIVER=mysql`, `MEDIA_DIRECTORY=/private/persistent/uploads`, inside/outside Dhaka fee values in poisha. Ensure directory writable by application, but not accessible as static directory listing.
7. Set `COMMERCE_DEMO_ACCESS=disabled`. Keep provider test flags off until authorized and tested. HTTPS only.
8. Configure reverse proxy rate limiting for `/api/auth/login`, `/api/storefront/checkout`, `/api/storefront/quote` and upload endpoints; block oversized bodies. Provide TLS, security headers, origin routing and backups.
9. Make test orders, confirm admin login/logout, coupon, shipping, stock, returns and persistent storage. Perform backup + restore rehearsal before accepting real orders.

## Unresolved requirements — DO NOT sell as provider-connected/fully production-ready
- This MySQL adapter serializes a single commerce JSON document, not normalized accounting tables. It is a **single-merchant transitional solution**, not multi-tenant SaaS and not an ERP-complete ledger migration.
- Public browser checkout, theme publishing, authentication and MySQL have not been verified through production browser tests on this machine.
- Meta / courier / SMS / SSLCOMMERZ provider credentials, approval and reconciliation remain unverified. Live payment should be disabled until sandbox callback/IPN and refunds are audited.
- Login needs reverse-proxy IP-based rate limiting; the app uses a single owner credential, not moderator roles or password recovery/MFA.
- MySQL-backed checkout rate limiting only applies to submitted phone numbers; network/proxy per-IP throttling is still mandatory.
- Existing legacy admin preview sections may still contain illustrative values. Seven storefronts still need localization/design QA.
- Media uploads validate file signatures and size, but implement image processing/re-encoding and malware scanning before high-volume public usage.
- Run dependency vulnerability checks, real browser journeys, security review, disaster recovery tests, performance testing before commercial deployment.

## Rate limiting Nginx sample (adapt to your hosting)
```nginx
limit_req_zone $binary_remote_addr zone=zymerce_login:10m rate=5r/m;
limit_req_zone $binary_remote_addr zone=zymerce_checkout:10m rate=12r/m;
location = /api/auth/login { limit_req zone=zymerce_login burst=5 nodelay; proxy_pass http://127.0.0.1:3000; }
location = /api/storefront/checkout { limit_req zone=zymerce_checkout burst=10 nodelay; proxy_pass http://127.0.0.1:3000; }
```
Actual Nginx configuration must preserve all required forwarding headers and site routes.
