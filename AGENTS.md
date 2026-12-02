# Ifleur storefront

React 19 + Vite 8 + Tailwind v4 storefront in `frontend/`, Fastify 5 API in `backend/`, and PostgreSQL migrations/container assets in `db/`. UI copy and comments are French. `CLAUDE.md` just points here.

## Commands

- No root `package.json`: root `pnpm run ...` fails. Run `pnpm install` from the root, then scripts per package with `pnpm --filter <pkg> ...`.
- Frontend (`figma-make-app`): `dev`, `build`, `preview`, `format` (oxfmt, no config). Port `$PORT`/8443; dev uses `strictPort`. `vite build` does not typecheck; use `pnpm --filter figma-make-app exec tsc --noEmit` (strict).
- Backend (`backend`): `dev` (`tsx watch src/server.ts`), `build`/`typecheck` (strict TS), `start` (built `dist/server.js`), `migrate`, `seed`, `admin:create`. Default port 3000. `test` points at `src/**/*.test.ts` but no tests exist yet.
- No frontend tests or lint. Node 22 is intended; pnpm pins conflict (mise 10.34.3, frontend 12.18.0) — use the pnpm that resolves locally. Node 24 works but warns for frontend.

## Backend architecture

- Entry: `backend/src/server.ts` -> `backend/src/app.ts`. Env is validated with Zod in `src/config/env.ts`; `DATABASE_URL` must be `postgresql://` or `postgres://`.
- Public API is under `/api`, admin under `/api/admin`, auth under `/api/auth`, Swagger UI at `/docs`, uploads at `/uploads`. Routes live in `backend/src/routes`; business logic in `src/services`; Zod schemas in `src/schemas`.
- DB helpers in `src/db/query.ts` camelize PostgreSQL rows automatically; `pg` `INT8` is parsed to JS numbers in `src/db/pool.ts`. Keep SQL snake_case but TypeScript interfaces camelCase.
- Auth uses JWT access tokens plus revocable refresh sessions (`admin_sessions` stores SHA-256 token hashes); `authenticate` guards admin routes and loads the active admin.
- Schema is `db/migrations/001_initial.sql`, tracked in `schema_migrations`. `seed` is idempotent, reads `frontend/src/config/config.json` and `frontend/src/imports`, copies images to `backend/uploads/seed`, and optionally creates the admin from `ADMIN_EMAIL`/`ADMIN_PASSWORD`.

## Frontend architecture

- Entry: `frontend/src/main.tsx` -> `frontend/src/App.tsx`. No router: `App` holds `page`, `cart`, `toast`, `menu`, `detail`, `contactIntent`; adding a page requires both the `Page` union in `src/types.ts` and the render switch in `App.tsx`. `@/` aliases `frontend/src`.
- Pages live in `src/pages`, shared UI in `src/components`. `login`, `admin`, `confirmation` skip Header/Footer; other pages use them. `delivery`/`legal`/`privacy` all use `InformationPage`.
- Login/admin/contact/checkout/confirmation are demo UI only: no API calls, auth, or persistence; reload clears the cart.
- `src/config/config.json` is the source of truth for Ariary prices, WhatsApp, delivery zones/fees, FAQ, and contact options. Format with `formatPrice()` from `src/data/format.ts`. Checkout shows `fee: null` as "À confirmer" but adds 0 to totals.
- Catalog data is static. `photo()` resolves only top-level `frontend/src/imports/` files, ignores accents/extensions, prefers avif/webp/jpeg, and throws for unknown names. Photos are Git LFS-managed (`.gitattributes`).
- "Nouveautés" is derived from the current month (`currentSeason()` + `seasonalIds` in `src/data/catalog.ts`); there is no manual current-season field.

## Styling and metadata

- Tailwind v4 via `@tailwindcss/vite`; no Tailwind/PostCSS config. Theme tokens live in `@theme` in `frontend/src/index.css`; most styling is hand-written CSS there, not utility-first. Keep global element defaults in `@layer base`.
- Site metadata is root `.figma/make/site.json`; a Vite plugin fills `<!-- figma:... -->` slots in `frontend/index.html`. Don't hardcode metadata tags. The site is `noindex`.
- Use French change markers `// NOUVEAU :` and `// MODIFIÉ :` for code changes.

## Current migration caveats

- The tree is mid-restructure: the old root app is deleted and `frontend/`, `backend/`, `db/`, and `pnpm-workspace.yaml` are untracked. Check `git status`; don't assume the HEAD layout or run `git add .`.
- `.figma/make/*` wrappers still call root `pnpm run ...` and fail here. `frontend/vite.config.ts` imports `./.figma/make/site.json`, but only root `.figma/make/site.json` exists, so Vite/`tsc` currently fail; fix/verify those paths before running.
- Backend now needs a valid PostgreSQL `DATABASE_URL`; `backend/.env` exists locally and is gitignored. Use `db/Dockerfile` or a local Postgres, then run `migrate` and `seed`.
- The frontend is still static/demo: pages do not call the new API yet. Keep catalogue/config behavior intact until wiring is explicitly requested.
- Deployment config is `frontend/vercel.json`; there is no root Vercel config.
