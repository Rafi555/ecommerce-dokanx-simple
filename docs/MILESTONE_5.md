# Zymerce Simple — Milestone 5 V2 (Seven distinct storefronts + UI/UX)

## V2 Design Revision — Seven actual storefront compositions

Unlike the original M5 candidate, V2 contains **seven separate hero layout implementations**, different category merchandising, tailored product-card density and visual treatment, and mobile-specific layouts in `src/components/storefront/NicheHome.tsx` and `src/app/niche-storefront.css`.

- Fashion: asymmetric fashion editorial and portrait-focused fashion cards.
- Gadgets: dark technical hero and five-column desktop catalog with specification cues.
- Furniture: lifestyle image plus inset editorial card and room navigation.
- Beauty: pink-toned wellness editorial and curved beauty product imagery.
- Grocery: fast-shopping layout, category shortcuts, compact product cards, visible Add buttons.
- Baby & Kids: playful age-oriented shopping presentation.
- Accessories: refined luxury composition and product-first visual merchandising.

The design implementation is native React/CSS, not screenshots; products come from the same public inventory catalog and all carts/checkout routes still use the existing commerce engine.

This patch **installs directly over M4**. Do not install the prior M5 package first.

### Register a future eighth theme

Add the theme to `src/storefront/custom-themes.ts` and choose a `layout` from the available designs. For a genuinely new composition, create a React hero in `NicheHome.tsx`, add it to `nicheHeroRegistry` and extend `niche-storefront.css`. You do **not** need to edit the order engine or checkout logic. This is a developer-extensible theme registry, not an uploadable zip/plugin marketplace yet.

## Included

- Seven extendable category storefront themes: fashion, gadgets, furniture, beauty, grocery, kids and accessories
- Customer storefront routes: `/shop`, `/shop/product/[id]`, `/shop/cart`, `/shop/checkout`, `/shop/success`
- Customizable store name, theme, color, Hind Siliguri/Tiro Bangla, home sections and desktop/mobile banners
- Theme manager at `/admin/storefront-themes`; desktop/tablet/phone previews
- Server-sanitized catalog API (public products only) and development-only checkout through the existing `order.create` commerce command
- Local JSON `data/storefront-appearance.json` for saved theme settings, no local MySQL
- Compact admin density settings and selectable Bangla fonts
- shadcn/ui setup (`components.json`, Tailwind, Radix Slot, CVA) and reusable shadcn Button/Card primitives
- Translation of notification bell demo messages in EN/BN, with the canonical commerce dashboard already using `bi(locale,...)`

## Add another theme WITHOUT rewriting commerce

1. Open `src/storefront/custom-themes.ts`.
2. Add a `StoreTheme` object to the `additionalThemes` array (the commented `books` example shows all required fields).
3. Choose a unique `id` and specify `layout`, palette, font, category, hero and highlights.
4. Customize CSS for your niche by adding `.sf-<layout>` selectors in `src/app/storefront.css`, or reuse an existing layout.
5. Launch `/admin/storefront-themes` and select your new theme. The existing public catalog, cart, checkout and order engine work without changes.

Do not use runtime `registerTheme()` to persist new themes across server/client bundles. Register additional production themes through the static `additionalThemes` module and rebuild. This avoids coupling to process-global state.

## How to demo

1. Start M5 locally with `COMMERCE_DEMO_ACCESS=enabled`, as for M4.
2. Visit `/admin/storefront-themes`, choose a niche, save to `data/storefront-appearance.json`.
3. Visit `/shop` and switch to mobile viewport.
4. Add a product and proceed through cart and checkout. The order appears in M4 Order Management via JSON `order.create`.
5. Change appearance independently of the Admin theme in Settings; review the compact cards and EN/BN notifications.

### Important limitations

- This is the **M5 development patch**, not a publicly deployable storefront. Checkout writes to local JSON and is blocked in `NODE_ENV=production` until authenticated, rate-limited production persistence and secure checkout are implemented in M7.
- Only COD demo checkout is wired. SSLCOMMERZ production checkout and live courier/payment flows must be verified in M4/M7.
- Uploaded images are specified via valid HTTP(S) URL; authenticated media upload/storage is deferred to M7.
- SEO metadata, indexed routes, structured data and sitemap belong to M6.
- Theme settings are single-store only. Multi-tenant distribution is not in scope.
- M5 includes a functioning shadcn component foundation and design tokens; legacy M1–M4 screens are compacted and partially translated, **not fully rewritten in shadcn** yet.
- Public catalog provides price in poisha; storefront totals are formatted into BDT.
- Themes need category-specific real imagery and product data to demonstrate full visual impact. Current samples are placeholders/merchant catalog records.

## Verification

Run `npm install && npm test && npm run typecheck && npm run build` locally. The development environment that assembled this patch could run the node test suite and TSX parse checks but not install npm packages (registry DNS blocked), so a full Next.js build is **not independently verified**.

## Optional high-impact sales demo content

Use **"২১টি নমুনা পণ্য যোগ করুন"** inside the theme studio to insert three real JSON-backed products for each of the seven niches. The endpoint `/api/storefront/showcase` is available **only in localhost development with `COMMERCE_DEMO_ACCESS=enabled`**, and it checks SKU before creating items. No fake prices are sent to checkout: these sample items live in the same product inventory as the rest of the application. Existing merchant products are preserved.

To customize images for a client, edit the product's image URL in Admin → Products, and use theme-specific banner URLs in the Theme Studio.
