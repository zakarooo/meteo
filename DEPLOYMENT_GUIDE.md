# Guide de déploiement — Data Sense Pro

Application Next.js 15 (App Router) avec `output: "standalone"`. Aucune variable d'environnement n'est requise : les données proviennent de l'API publique Open-Meteo (sans clé).

## Prérequis

- Node.js 20+ (22 recommandé) et npm
- Aucun compte, aucune clé API

## Local

```bash
npm ci
npm run dev        # http://localhost:3000
```

Production locale :

```bash
npm run build      # next build + copie des assets dans .next/standalone
npm start          # node .next/standalone/server.js → http://localhost:3000
```

## Vercel (recommandé)

1. Importer le dépôt `zakarooo/meteo` dans Vercel (framework détecté : Next.js).
2. Laisser les réglages par défaut : `npm install` / `npm run build`, aucune variable d'environnement.
3. Chaque push sur `main` déclenche un déploiement.

## Docker

```bash
docker build -t data-sense-pro .
docker run --rm -p 3000:3000 data-sense-pro
# http://localhost:3000
```

L'image multi-stage utilise `node:22-alpine`, `npm ci`, puis le serveur standalone en utilisateur non-root (`nextjs`).
Le fichier `.dockerignore` exclut le code non nécessaire au runtime (docs, skills, examples, prisma).

## Vérification post-déploiement

```bash
curl -I http://localhost:3000                                   # 200
curl -I http://localhost:3000/api/weather/forecast?latitude=48.85&longitude=2.35  # 200
```

## Limites connues

- Le rate limiting des API est en mémoire (par instance serverless) : best-effort.
- Aucune base de données n'est utilisée : les favoris restent dans le `localStorage` du navigateur.
