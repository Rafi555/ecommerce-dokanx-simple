# Milestone 4: Integration adapters — development tranche

This patch provides **real provider request adapters and a guarded Integration Hub UI**, not full production connectivity. It deliberately fails closed for operations that lack sufficient verified documentation or a durable authenticated transaction pipeline.

## Implemented and testable

- FastSMSBD: GET SMS sending, Bangladesh phone normalization, Unicode/long-message parameters, provider response status mapping. POST JSON endpoint and balance endpoint left unsupported because exact URLs were not supplied.
- Steadfast: order booking through documented API. Must be verified with issued credentials.
- Pathao: sandbox courier booking with issued bearer token and required merchant area/store data. Token acquisition/refresh is not yet automated.
- SSLCOMMERZ: sandbox session creation + validation method that checks reference, amount, currency and risk level. **No unverified callback can mark an order paid.** Checkout integration requires pending-payment record and durable IPN transaction processing.
- Meta: signed webhook handshake/verification; browser/server Purchase event ID helper and CAPI delivery adapter; ads insight request adapter. Webhook ingestion is **not** activated because message/order persistence, Meta account authorizations, and secure public authentication remain outstanding. Never treat HTTP 200 to CAPI as confirmed attribution/deduplication.
- REDX and CarryBee: explicit unsupported adapters until provider-issued specifications are verified.

## Local development

Copy desired env variables from `.env.example` to `.env.local`. Do NOT copy keys to chat or git.

`INTEGRATIONS_MODE=disabled` (default) makes all outbound calls fail closed.

To test locally, set `INTEGRATIONS_MODE=sandbox` AND `INTEGRATIONS_TEST_ACCESS=enabled`. The test route allows requests only from localhost, in non-production; **FastSMSBD and Steadfast do not provide a dedicated simulated sandbox** and may bill or create real objects even in this test mode. Do not use those with active production credentials until ready.

The configuration status cards show only whether necessary environment variables exist; this does NOT prove connection health.

## Pending work to finish the agreed M4 scope

1. Authentication/permissions for merchant API credentials and externally reachable mutation endpoints, plus secure token storage.
2. Meta App permissions, Page/IG/WABA onboarding, webhook ingestion into conversations, moderator routing and actual chat-to-order flow.
3. Credential/token renewal and full courier normalization, booking/return/settlement mapping for all four providers.
4. Durable SMS scheduling worker with consent/opt-out, campaign recipient delivery status and cost accounting.
5. Payment session persistence, signed/idempotent IPN processing and SSLCommerz validated payments/refunds linked to accounting.
6. Provider mock servers, sandbox contract tests and complete Next.js build/browser QA.

**This is NOT a completed Milestone 4 release**. Do not activate production APIs from this patch.
