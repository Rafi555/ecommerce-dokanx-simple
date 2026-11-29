# Zymerce Simple M5 V3 — Merchant Storefront Editor

**Base:** M5 V2 + Fashion/Gadget Flagship patch. **Target:** M5 V3 visual/editor revision.

## Main changes
- Quick Setup / Advanced Customize editor, with seven-theme visual gallery.
- Store name, optional logo upload, primary color, storefront default language and BN font.
- Add/remove/reorder/enable banner slides; desktop and optional mobile image uploads.
- Optional hero kicker, CTA text/href, button visibility, style, and icon (`none` default).
- Home-page sections and select headings toggled or renamed.
- Unsaved live iframe preview via same-origin postMessage; Save Draft (JSON) is distinct from Publish Changes (JSON).
- All existing catalog/cart/checkout/order/inventory rules remain untouched.

## Local demo behavior and security
- Upload: POST `/api/storefront/media`, JPEG/PNG/WebP only, magic-byte validated, 4MB max, random filename under `public/uploads/storefront/`.
- Save draft: `/api/storefront/appearance/draft` writes `data/storefront-draft.json`; published appearance continues in `data/storefront-appearance.json`.
- Developer edits require `COMMERCE_DEMO_ACCESS=enabled` and are **blocked in production**. Do not disable this guard on a public server.
- Live storefront loads only **published** settings. Studio preview sends the current unsaved draft to its iframe, without changing the live store.
- Uploads are in the local project folder. They are not yet S3/media-library ready. M7 needs authenticated owner permissions, media quotas/cleanup, persistent object storage, backups and production publishing endpoints.
- Note: M5 V3 does not resolve previously reported npm vulnerabilities; check `npm audit` before production.

## Local review
1. Open `/admin/storefront-themes`, select Fashion or Gadgets.
2. Set Store Name, upload optional logo and two banner images.
3. Add a second banner. Change headline/CTA; hide the arrow or entire CTA.
4. Switch desktop/tablet/phone preview, move slide order, disable a slide.
5. Save Draft; verify `/shop` is still unchanged. Publish Changes; verify `/shop` now matches.
6. Restart dev server; revisit editor to confirm draft/published JSON persisted.
7. Verify order checkout and existing JSON commerce logic remain functional.

## Run checks
`npm test && npm run typecheck && npm run build`

Tests are source and domain tests, not production/browser QA. Build requires npm dependencies installed in the user's local environment.
