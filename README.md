# i.fleur

Boutique en ligne de fleurs (Antananarivo, Madagascar).

- `frontend/` : storefront + interface admin (React 19, Vite 8, Tailwind CSS v4)
- `backend/` : API REST (Fastify 5, TypeScript, PostgreSQL)
- `db/` : migrations SQL et conteneur PostgreSQL local

Le frontend consomme l'API (`GET /api/bootstrap` pour le storefront, routes `/api/*` pour commandes/devis/auth/admin).

## Prérequis

- Node.js 22
- pnpm
- Docker (pour PostgreSQL local) ou une instance PostgreSQL accessible

## Structure

```text
.
├── frontend/          # Application web (Vite)
├── backend/           # API Fastify
├── db/
│   ├── migrations/    # Migrations SQL numérotées
│   ├── compose.yaml   # PostgreSQL local (Docker)
│   └── Dockerfile
├── .figma/make/
│   └── site.json      # Métadonnées du site (injectées au build)
└── SEO_GUIDE.md
```

## Installation

Depuis la racine du dépôt :

```bash
pnpm install
```

> Il n'y a pas de `package.json` à la racine : lancez les scripts avec `pnpm --filter ...`.

## Configuration

### Backend

Copiez l'exemple d'environnement puis adaptez les valeurs :

```bash
cp backend/.env.example backend/.env
```

Variables principales (`backend/.env`) :

| Variable | Description |
|---|---|
| `DATABASE_URL` | Connexion PostgreSQL (`postgresql://...` ou `postgres://...`) |
| `PORT` | Port API (défaut `3000`) |
| `HOST` | Hôte d'écoute (défaut `0.0.0.0`) |
| `JWT_SECRET` | Secret JWT (**obligatoire**, min. 32 caractères) |
| `JWT_ACCESS_TTL` | Durée du token d'accès (défaut `15m`) |
| `JWT_REFRESH_DAYS` | Durée de session refresh (défaut `30`) |
| `CORS_ORIGIN` | Origine(s) frontend autorisée(s), séparées par virgule |
| `UPLOAD_DIR` | Dossier des uploads (défaut `backend/uploads`) |
| `ADMIN_EMAIL` | Email admin initial (seed / création admin) |
| `ADMIN_PASSWORD` | Mot de passe admin initial (min. 12 caractères) |
| `ADMIN_NAME` | Nom admin initial |

Ne commitez jamais `backend/.env`.

### Frontend

Le frontend utilise `/api` par défaut en dev (proxy Vite). Variables optionnelles :

| Variable | Description |
|---|---|
| `VITE_API_URL` | URL de base de l'API (ex. `https://api.exemple.com/api`) |
| `VITE_PROXY_TARGET` | Cible du proxy dev Vite (défaut `http://localhost:3000`) |
| `PORT` | Port du serveur Vite (défaut `8443`) |

## Base de données (local)

Démarrer PostgreSQL :

```bash
docker compose -f db/compose.yaml up -d --build
```

La configuration fournie est prévue pour du développement local (Postgres 16, base `appdb`, utilisateur `appboutique`).

Appliquer les migrations :

```bash
pnpm --filter backend migrate
```

Charger les données initiales (idempotent) :

```bash
pnpm --filter backend seed
```

Le seed importe le catalogue/config depuis `frontend/src/config/config.json` et les médias depuis `frontend/src/imports`, puis peut créer un compte admin si `ADMIN_EMAIL` / `ADMIN_PASSWORD` sont définis.

## Lancer en développement

API (port 3000 par défaut) :

```bash
pnpm --filter backend dev
```

Frontend (port 8443 par défaut) :

```bash
pnpm --filter figma-make-app dev
```

En dev, Vite proxifie `/api` et `/uploads` vers `http://localhost:3000`.

## Scripts utiles

### Frontend (`figma-make-app`)

```bash
pnpm --filter figma-make-app dev
pnpm --filter figma-make-app build
pnpm --filter figma-make-app preview
pnpm --filter figma-make-app format
pnpm --filter figma-make-app exec tsc --noEmit
```

### Backend (`backend`)

```bash
pnpm --filter backend dev
pnpm --filter backend build
pnpm --filter backend typecheck
pnpm --filter backend start
pnpm --filter backend migrate
pnpm --filter backend seed
pnpm --filter backend admin:create
pnpm --filter backend test
```

## Vérification recommandée

```bash
pnpm --filter figma-make-app exec tsc --noEmit
pnpm --filter backend typecheck
```

## API

- Santé : `GET /health`
- Bootstrap storefront : `GET /api/bootstrap`
- Catalogue public : `GET /api/categories`, `GET /api/products`, etc.
- Commandes : `POST /api/orders`
- Devis : `POST /api/quotes`
- Auth admin : `/api/auth/*`
- Admin (JWT) : `/api/admin/*`
- Documentation Swagger : `/docs`
- Fichiers uploadés : `/uploads/*`

## Administration

Créer un compte admin manuellement :

```bash
pnpm --filter backend admin:create
```

La connexion admin se fait depuis l'interface web (page login). Les tokens d'accès sont gardés en mémoire côté client ; le refresh token est stocké localement pour la session admin.

## Déploiement (notes)

- Le frontend se build avec `pnpm --filter figma-make-app build` (sortie `frontend/dist`).
- Le backend se compile avec `pnpm --filter backend build` puis se lance avec `pnpm --filter backend start`.
- En production, définir un `JWT_SECRET` fort et un `CORS_ORIGIN` explicite.
- Servir le frontend derrière la même origine que l'API, ou configurer `VITE_API_URL` + CORS correctement.
- Les uploads sont stockés sur le système de fichiers (`UPLOAD_DIR`) : prévoir un volume persistant en production.

## Sécurité / mise en public

- Ne pas committer `.env`, secrets, clés, ni exports de base.
- Les dossiers `uploads/` et `backend/uploads/` sont ignorés par Git (contenu runtime).
- `backend/.env.example` ne contient que des placeholders : remplacez-les localement.
- Les migrations SQL sont versionnées ; ne modifiez pas une migration déjà appliquée.

## Licence

Aucune licence définie pour le moment. Ajoutez un fichier `LICENSE` avant toute distribution publique si nécessaire.
