# Ifleur storefront

React 19 + Vite 8 + Tailwind v4 storefront in `frontend/` (pnpm name `figma-make-app`), Fastify 5 API in `backend/`, PostgreSQL migrations/container assets in `db/`. UI copy and comments are French. `CLAUDE.md` just points here.

## Commands

- No root `package.json`: root `pnpm run ...` fails (including `.figma/make/*` wrappers, which still call `pnpm run dev|build|format`). Run `pnpm install` from the root, then scripts per package with `pnpm --filter <pkg> ...`.
- Frontend (`figma-make-app`): `dev`, `build`, `preview`, `format` (oxfmt, no config file). Port `$PORT`/8443; dev uses `strictPort`. `vite build` does not typecheck; use `pnpm --filter figma-make-app exec tsc --noEmit` (strict).
- Backend (`backend`): `dev` (`tsx watch src/server.ts`), `build`/`typecheck` (strict TS), `start` (built `dist/server.js`), `migrate`, `seed`, `admin:create`. Default port 3000. `test` points at `src/**/*.test.ts` but no tests exist yet.
- No frontend tests or lint. Node 22 is intended (`.mise.toml`); pnpm pins conflict (mise 10.34.3, frontend `packageManager` 12.18.0) — use the pnpm that resolves locally. Node 24 works but warns for frontend engines.
- Suggested verify order: frontend `tsc --noEmit`, backend `typecheck`, then `migrate`/`seed` if touching DB.

## Local stack

- Dev: backend on 3000, Vite proxies `/api` and `/uploads` to `http://localhost:3000` (override with `VITE_PROXY_TARGET`). CORS default `http://localhost:8443`.
- Frontend API base: `VITE_API_URL` if set, else relative `/api` (`frontend/src/lib/api.ts`, `lib/media.ts`).
- DB: `db/compose.yaml` builds `db/Dockerfile` (Postgres 16, local trust auth, db `appboutique`/`appdb`). Copy `backend/.env.example` → `backend/.env` (gitignored); `DATABASE_URL` must be `postgresql://` or `postgres://`. Then `pnpm --filter backend migrate` and `seed`.
- Uploads land in `backend/uploads/` (gitignored). Seed copies images from `frontend/src/imports` there.

## Backend architecture

- Entry: `backend/src/server.ts` → `backend/src/app.ts`. Env validated with Zod in `src/config/env.ts`; paths resolved ESM-stable in `src/config/path.ts` (migrations = repo `db/migrations`, seed reads `frontend/src/config/config.json` + `frontend/src/imports`).
- Routes: public `/api` (incl. one-shot `GET /api/bootstrap` for the storefront), orders `/api/orders`, quotes `/api/quotes`, auth `/api/auth`, admin `/api/admin/*` (products with nested variants/images, categories, contact-options, media, gallery, seasonal, delivery, settings, faqs, content-pages, quotes, orders, users). Swagger UI at `/docs`, static uploads at `/uploads`.
- Business logic in `src/services`; Zod schemas in `src/schemas`; generic admin CRUD helper in `src/lib/crud.ts`.
- DB helpers in `src/db/query.ts` camelize PostgreSQL rows automatically; `pg` `INT8` → JS number in `src/db/pool.ts`. Keep SQL snake_case but TypeScript interfaces camelCase.
- Auth: JWT access tokens (memory-only on client) + revocable refresh sessions (`admin_sessions` stores SHA-256 hashes). `authenticate` guard loads the active admin; each admin route registers its own `preHandler`.
- Migrations: `db/migrations/001_initial.sql`, `002_quotes.sql`, `003_product_choices.sql`, `004_product_choices_per_product.sql`, `005_order_item_card.sql`, tracked in `schema_migrations` (idempotent runner `src/db/migrate.ts`; add a numbered `.sql` file, never edit applied ones). `seed` is idempotent (also inserts the global Couleur/Forme options) and optionally creates the admin from `ADMIN_EMAIL`/`ADMIN_PASSWORD`.
- Product choices (Couleur/Forme): hybrid model. `product_choice_options` holds global defaults; `product_choices` holds per-product overrides (`product_id`, `kind` `color`/`shape`, `label_fr`, `sort_order`, `is_active`). Per kind, any override rows win (active ones only; empty = intentionally empty), otherwise the product inherits the global list. `loadProductChoices()` batch-loads effective values (labels) into `Product.choices`; `GET /api/bootstrap` keeps global `productChoices.{colors,shapes}` for fallback. Admin: `GET/PUT/DELETE /api/admin/products/:id/choices[/:kind]` (PUT replaces one kind transactionally, deactivating removed labels; DELETE removes overrides → re-inherit). Order items persist `color_choice`/`shape_choice`; `createOrder` validates them against the product's effective active options (`INVALID_PRODUCT_CHOICE`).
- Carte personnalisée : option gratuite réservée aux bouquets (`category.slug === 'bouquets'`). `order_items.card_message` (nullable, CHECK length ≤ 300) stocke le texte saisi sur la fiche produit ; `orderCreateSchema` accepte `cardMessage` par item et `createOrder` joint `categories` puis refuse les non-bouquets (`CARD_NOT_AVAILABLE`). La ligne de panier porte `cardMessage` (inclus dans `lineKey`), la fiche produit affiche une case + textarea (compteur 300), et le message apparaît au checkout, sur la confirmation et dans les commandes admin.
- `src/lib/app.error.ts` defines AppError/NotFoundError/etc.; Fastify error handler maps them to `{ statusCode, error, message }`.

## Frontend architecture

- Entry: `frontend/src/main.tsx` → `App.tsx`. No router: `App` wraps `AuthProvider` → `ShopProvider` → `CartProvider`; `AppContent` holds `page`, `toast`, `menu`, `detail`, `contactIntent`, `lastOrder`. Adding a page requires both the `Page` union in `src/types.ts` and the render switch in `App.tsx`. `@/` aliases `frontend/src`.
- **The storefront is API-backed** (not demo): `ShopContext` loads `GET /api/bootstrap` (settings, categories, products, gallery, faqs, contact, delivery, seasonal, productChoices) and gates the whole UI on loading/error. Orders, quotes, content pages, login, and all admin panels call the API via `apiFetch` in `src/lib/api.ts` (auto refresh on 401; refresh token in `localStorage` key `ifleur.admin.refresh`). La page « Actualité » (interne `nouveautes`) utilise `data.seasonal` sans libellés de saison.
- Pages in `src/pages`, admin screens in `src/pages/admin/*`, shared UI in `src/components`. `login`, `admin`, `confirmation` skip Header/Footer; other pages use them. `delivery`/`legal`/`privacy` all use `InformationPage` (fetches `/api/content-pages/:type`).
- Cart is in-memory only (`CartContext`), keyed by composite `lineKey(line)` = `variantId::colorChoice::shapeChoice::cardMessage` — same variant with different choices or card messages are separate lines; `setQuantity`/`removeItem` take that key, not a bare `variantId`. Reload clears it; stock caps quantities. Checkout `POST /api/orders` then routes to `confirmation` with the created order.
- Product cards/detail no longer show a variant selector: they use `primaryVariant(product)` plus Couleur/Forme `<select>`s fed by `product.choices` (effective per-product labels), falling back to `data.productChoices` then hardcoded arrays duplicated in `ProductCard.tsx`/`ProductDetail.tsx` (an existing but empty `product.choices` means hide the select, not inherit). L'UI affiche « Variété » pour le choix `color`. Les produits `plantes` n'affichent aucun sélecteur ; les `tiges` n'affichent que Variété (pas de Forme) et n'envoient pas `shapeChoice`. Checkout sends `colorChoice`/`shapeChoice`; confirmation and admin orders display them. The admin "Gérer" modal has matching Couleur/Forme editors (add/remove/reorder/reset to global defaults) calling the choices endpoints, then `ShopContext.reload()`.
- Photos: `photo()` in `src/data/images.ts` resolves only top-level `frontend/src/imports/` files, ignores accents/extensions, prefers avif/webp/jpeg, throws for unknown names. Runtime product/gallery images come from API media (`mediaUrl()` in `src/lib/media.ts`). Photos are Git LFS-managed (`.gitattributes`).
- `src/data/catalog.ts` still holds static photo pools and demo bouquets used as fallbacks, but no seasonal data anymore. The Actualité page products come from `data.seasonal` returned by bootstrap; season labels/notes and the old `SeasonStamp`/admin Saisonnalité UI were removed (backend `/api/admin/seasonal` routes remain).
- `src/config/config.json` is the seed input (prices, WhatsApp, shop, delivery zones, FAQ, contact options) and fallbacks for static catalog data. Runtime UI settings come from API bootstrap/admin settings. Format prices with `formatPrice()` from `src/data/format.ts`. Checkout shows `feeAriary: null` as "À confirmer" but adds 0 to totals.

## Styling and metadata

- Tailwind v4 via `@tailwindcss/vite`; no Tailwind/PostCSS config. Theme tokens live in `@theme` in `frontend/src/index.css`; most styling is hand-written CSS there, not utility-first. Keep global element defaults in `@layer base`.
- Site metadata is root `.figma/make/site.json`; a Vite plugin in `frontend/vite.config.ts` fills `<!-- figma:... -->` slots in `frontend/index.html` (import is `../.figma/make/site.json`). Don't hardcode metadata tags. The site is `noindex`.
- Use French change markers `// NOUVEAU :` and `// MODIFIÉ :` for code changes.

## Gotchas

- Check `git status` before staging; current branch `feat/v1`. Don't assume HEAD layout or run `git add .` blindly.
- `frontend/vercel.json` is the deploy config (Vite, `pnpm build`, output `dist`); there is no root Vercel config. Root `dist/` is a stale build artifact, not source.
- `AuthContext` still has `console.info('[auth-debug] ...')` logs — temporary, not a convention.
- Workspace declares `packages/*` but that directory does not exist yet.
- Keep catalogue/bootstrap wiring intact unless asked to change API contract or data flow.
