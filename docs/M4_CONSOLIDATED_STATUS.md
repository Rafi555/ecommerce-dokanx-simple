# Zymerce Simple — M4 consolidated integration candidate

**Base:** M3 (1.0.0-m3); **target:** 1.0.0-m4.

This is a **consolidated development candidate**, NOT a verified live M4 completion. It must not be deployed publicly. The real provider credentials, permissions, webhook contracts and security controls must be tested before changing this status.

## Implemented in the current patch

- The earlier M4 provider adapters: FastSMSBD, Pathao and Steadfast booking, Meta CAPI/Ads Insights and SSLCOMMERZ sessions/validation.
- Atomic JSON integration records in `data/commerce.json` (the same locked document as M3 orders). The existing file is auto-compatible with absent integration records.
- Signed Meta webhook ingestion for supported Messenger, Instagram and WhatsApp message shapes, duplicate message suppression, ad referral storage when supplied.
- Read-only conversation list, moderator assignment, optional recent-message reply with official Meta APIs (requires authorized accounts/tokens), chat-to-order using existing stock reservation engine.
- Customer/group/product-based SMS campaigns with consent and suppression, stored recipient schedules, repurchase-based schedule updates, FastSMSBD dispatch in explicit test mode, accepted/failed/uncertain result storage.
- Courier booking workflow for Steadfast and Pathao, REDX behind provider-confirmed opt-in; tracking lookups; raw unknown statuses never silently change accounting. CarryBee has an adapter boundary but needs provider-approved account documentation and testing.
- SSLCOMMERZ pending attempts, IPN validation against provider, idempotent financial collection on verified payment, refund request initiation separated from refund completion.
- Meta Purchase queue/dispatch for storefront/landing orders with stable dedup ID, guarded test mode; browser Pixel storefront integration remains pending because a working storefront is not present in the M3 repository.
- All outbound provider calls disabled by default.

## Remaining before claiming **complete M4**

1. Provider-authorized sandbox/live contract verification for ALL couriers including CarryBee; live status and COD settlement mappings.
2. Meta App Review and verified production Messenger, Instagram, WhatsApp onboarding, permissions, webhook subscriptions, messaging windows, outbound tests and ad referral IDs.
3. Working storefront Pixel integration with event IDs shared by Browser Pixel and server CAPI; Facebook Events Manager deduplication tests.
4. Production durable worker/cron deployment for automatic SMS (a local opt-in one-minute worker is included for sandbox testing); gateway delivery receipt mechanism if provider supports it.
5. SSLCOMMERZ live IPN/refund lifecycle and reconciliation with bank/refund-completed status; payment methods beyond sandbox.
6. Authenticated RBAC/CSRF/security, production storage migration, full Next.js build and mobile browser acceptance tests.

**Do not call this production-ready.** M5 must implement authentication, production data adapter and deployment hardening. Changes not verified against a provider are reported as pending, not simulated success.

## Local setup

- Keep current M3 installation unchanged unless intentionally testing this candidate.
- Extract the patch OUTSIDE the app directory.
- Run `node apply-patch.cjs "<your-app-folder>" --dry-run` and then `node apply-patch.cjs "<your-app-folder>"` only on a **backup copy** for verification.
- Run `npm test`, `npm run typecheck`, `npm run build`, `npm run dev`.
- No local MySQL. JSON stored in `data/commerce.json`, which is never part of the patch payload.
- For integration tests, use non-production credentials and explicitly set `INTEGRATIONS_MODE=sandbox`, `INTEGRATIONS_TEST_ACCESS=enabled`. Some providers can bill or create actual shipments: do not use real accounts for casual tests.
- Never share API tokens in source control or chat. Rotate the previously exposed FastSMSBD key.

## Local API surfaces

`GET/POST /api/commerce` — existing dev-only commerce actions, now with domain-integrated inbox/SMS/payment commands.

`GET/POST /api/integration-workflows` — development-only workflow UI gateway (localhost + nonproduction guard).

`GET/POST /api/webhooks/meta` — handshake and HMAC-protected messaging webhook, ingestion opt-in.

`POST /api/webhooks/sslcommerz` — SSLCommerz validation through official Validation API; IPN opt-in; no trust in browser redirects.

`GET/POST /api/integrations/{provider}` — integration configuration status and localhost-only tests.

## Architecture notes

- Integrations never write to JSON directly; they call `mutateCommerce` so stock, payment and integration records use one atomic write.
- External HTTP calls are **never** executed inside the JSON transaction. An indeterminate provider success must be reconciled manually rather than automatically repeated.
- Production SaaS conversion can map the documented domain records to relational tables; the current JSON runtime is strictly single-instance local development.
- All figures are stored as integer poisha internally; courier/SMS/payment adapters convert where required.
- Moderators have UI assignment, but real per-user RBAC has not been implemented; never expose the local API publicly.

## Local worker

`npm run sms:worker` starts a local 60-second scheduler only when `M4_SMS_AUTOMATION=enabled`. SMS sending still requires `INTEGRATIONS_MODE=sandbox` and `INTEGRATIONS_TEST_ACCESS=enabled`. Do not run this on production or connect a real billing account accidentally.
