# Architecture technique — Data Sense Pro

> Commit audité : `ffbfb22` · Date : 27/12/2026 · Document descriptif + analyse des responsabilités.

---

## 1. Vue d'ensemble (état réel)

```
                        ┌──────────────────────────────────────────────────────┐
   Navigateur           │  Next.js 15.3.8 (App Router, React 19, Turbopack)     │
                        │                                                      │
   GET /                │  src/app/layout.tsx                                  │
   ────────────────────▶│   ├─ ThemeProvider (next-themes)                     │
                        │   └─ LenisProvider  ──► Lenis (RAF pilotée GSAP)     │
                        │        └─ children                                    │
                        │  src/app/page.tsx                                    │
                        │   ├─ <LandingExperience/>   (client)                 │
                        │   │    ├─ Hero framer-motion                         │
                        │   │    ├─ <PinnedHeadline/> 400vh + GSAP ScrollTrigger│
                        │   │    │    └─ <SceneLazy/> ── dynamic ssr:false     │
                        │   │    │         └─ <HeroScene/> R3F Canvas          │
                        │   │    │              └─ three + drei + postproc.    │
                        │   │    └─ <RevealSection/> ×5 (GSAP scrub)           │
                        │   └─ <WeatherDashboard/>    (client)                 │
                        │        ├─ Sidebar (ville, dates, params, favoris)    │
                        │        ├─ WeatherChart (Recharts)                    │
                        │        ├─ LocationMap (Leaflet, dynamic ssr:false)   │
                        │        └─ generateReportHtml() → Blob HTML           │
                        │                                                      │
                        │  src/app/api/weather/…  (Route Handlers, Node)       │
                        └───────────────┬──────────────────────────────────────┘
                                        │ fetch (sans clé, sans cache explicite)
                                        ▼
                      ┌─────────────────────────────────────────────┐
                      │  Open-Meteo (public, gratuit, sans clé)     │
                      │  • geocoding-api.open-meteo.com/v1/search   │
                      │  • api.open-meteo.com/v1/forecast           │
                      │  • archive-api.open-meteo.com/v1/archive    │
                      └─────────────────────────────────────────────┘

   État client : useState (dashboard) · localStorage ("meteo:saved", max 8)
   Store : zustand useScrollStore { hero, intro }  (intro jamais écrit)
   DB : Prisma SQLite + src/lib/db.ts  →  NON UTILISÉS (scaffold)
```

### Flux d'une analyse

```
[Saisie ville, dates, params]
   │  runAnalysis()  (WeatherDashboard.tsx:360)
   ├─1 GET /api/weather/geocoding?name=…       → route: fetch Open-Meteo geocoding (encodeURIComponent)
   ├─2 GET /api/weather/historical?lat&lon&start&end
   │        → route: fetch Open-Meteo archive (daily + hourly)
   ├─3 GET /api/weather/forecast?lat&lon
   │        → route: fetch Open-Meteo forecast (current + hourly + daily, 10 jours)
   ├─ setWeatherData({ city, country_code, lat, lon, historical, forecast })
   ├─ addSaved()  → localStorage
   └─ useMemo : kpiStats · computeConfidence · detectAnomalies · generateAnalysis
                buildHourlyPoints · buildDailyPoints · slice*
                → WeatherChart / cartes / tableau
```

**À noter** : aucun calcul n'est fait côté serveur (hors proxy). Toute la « data science » s'exécute dans le navigateur, sur le payload brut Open-Meteo.

---

## 2. Stack et versions (vérifiées dans `package.json`)

| Couche | Techno | Version |
|---|---|---|
| Framework | Next.js (App Router) | 15.3.8 |
| UI | React / React DOM | ^19 |
| Langage | TypeScript | ^5 (`strict: true`, `noImplicitAny: false`) |
| Styles | Tailwind CSS v4 (`@import "tailwindcss"`, `@theme inline`) + `tw-animate-css` | ^4 |
| Composants | shadcn/ui + Radix UI (≈30 paquets) | — |
| Icônes | lucide-react | ^0.525 |
| Graphes | recharts | ^2.15.4 |
| Carte | leaflet ^1.9.4 + react-leaflet ^5 | — |
| Animation landing | gsap ^3.15, lenis ^1.3.26, framer-motion ^12.23 | — |
| 3D | three ^0.185, @react-three/fiber ^9.7, drei ^10.7, @react-three/postprocessing ^3, postprocessing ^6.39 | — |
| État | zustand ^5.0.6 (+ useState) | — |
| Thème | next-themes | ^0.4.6 |
| ORM (inutilisé) | prisma ^6.11 + @prisma/client (SQLite) | — |
| Déploiement | Vercel (production), Docker (cassé) | — |

**Dette de dépendances** : 20 paquets sur 76 ne sont référencés nulle part dans `src/` (scan des imports) :
`@dnd-kit/*` (3), `@hookform/resolvers`, `@mdxeditor/editor`, `@reactuses/core`, `@tanstack/react-query`, `@tanstack/react-table`, `date-fns`, `next-auth`, `next-intl`, `react-dom` (faux positif : utilisé par Next), `react-markdown`, `react-syntax-highlighter`, `sharp` (utilisé par Next en interne), `tailwindcss-animate`, `three-stdlib`, `uuid`, `z-ai-web-dev-sdk`, `zod`.
→ Poids install/CI, surface d'attaque npm audit, bruit pour un recruteur.

---

## 3. Organisation du code

```
src/
├─ app/
│  ├─ layout.tsx          métadonnées, polices Geist, ThemeProvider + LenisProvider, Toaster
│  ├─ page.tsx            <LandingExperience/> + <WeatherDashboard/>
│  ├─ globals.css         tokens oklch (light/dark), .glass-card, .glass-panel, .above-the-fold-lazy
│  └─ api/
│     ├─ route.ts                         GET /api → {"message":"Hello, world!"} (scaffold)
│     └─ weather/
│        ├─ geocoding/route.ts            proxy Open-Meteo geocoding
│        ├─ historical/route.ts           proxy Open-Meteo archive
│        └─ forecast/route.ts             proxy Open-Meteo forecast
├─ components/
│  ├─ landing/LandingExperience.tsx       hero, sections, CTA (client)
│  ├─ scroll/
│  │  ├─ LenisProvider.tsx                Lenis + sync ScrollTrigger + ticker GSAP
│  │  ├─ RevealSection.tsx                GSAP fromTo blur/fade scrub
│  │  └─ PinnedHeadline.tsx               section 400vh, pin, setHero(progress)
│  ├─ scenes/
│  │  ├─ SceneLazy.tsx                    dynamic ssr:false + useInView
│  │  └─ HeroScene.tsx                    Canvas R3F : WeatherGlobe, Lightformer env, Bloom
│  ├─ weather/
│  │  ├─ WeatherDashboard.tsx             1130 lignes : orchestration + UI + état
│  │  ├─ WeatherChart.tsx                 Recharts (ComposedChart, fan, trend, MA)
│  │  └─ LocationMap.tsx                  Leaflet
│  ├─ theme-provider.tsx, theme-toggle.tsx
│  └─ ui/                                 ~60 composants shadcn (majoritairement non importés)
├─ hooks/  use-toast, use-mobile, useInView
└─ lib/
   ├─ weather.ts        types + fonctions statistiques pures (481 lignes)
   ├─ report.ts         génération du rapport HTML (299 lignes, template string)
   ├─ gsap.ts           enregistrement ScrollTrigger (~8 lignes)
   ├─ scrollStore.ts    zustand { hero, intro }
   ├─ db.ts             PrismaClient (NON importé ailleurs)
   └─ utils.ts          cn()
prisma/schema.prisma    User, Post (scaffold, sans rapport avec la météo)
Dockerfile (corrompu) · Caddyfile · DEPLOYMENT_GUIDE.md · README.md (scaffold)
examples/ · skills/ · mini-services/ · db/custom.db   (résidus, non utilisés par l'app)
```

**Observation** : `WeatherDashboard.tsx` concentre à lui seul l'état, les appels réseau, la logique de favoris, le calcul dérivé et ~800 lignes de JSX. C'est le principal point de dette structurelle côté front.

---

## 4. Analyse par couche

### 4.1 Next.js / React
- App Router correct, `layout.tsx` serveur, pages client pour l'interactivité.
- **`next.config.ts`** : `typescript.ignoreBuildErrors: true`, `eslint.ignoreDuringBuilds: true`, `reactStrictMode: false`, `output: "standalone"`. Le build affiche explicitement `Skipping validation of types / Skipping linting` (vérifié).
- **`tsconfig.json`** : `strict: true` mais `noImplicitAny: false` ; `include: ["**/*.ts", "**/*.tsx"]` → inclut `examples/`, `skills/`, `billan ecologique/` → `tsc --noEmit` échoue (32 lignes d'erreurs hors `src/`).
- **`eslint.config.mjs`** : ~25 règles désactivées (dont `no-unused-vars`, `exhaustive-deps`, `prefer-const`, `no-console`, `no-empty`, `no-undef`…), neutralisant l'intérêt du linter.
- **`page.tsx`** : rendu statique (`○ /`) ; landing et dashboard sont des client components pré-rendus côté serveur (HTML vérifié en ligne).
- **Layout & metadata** : titre/description corrects, pas d'OpenGraph/Twitter, pas de `manifest`, pas de `sitemap.xml`.

### 4.2 Organisation des composants
- Landing : bien découpée, conventions claires, `gsap.context` + `ctx.revert()` pour le cleanup.
- Dashboard : monolithe `WeatherDashboard.tsx` (1130 lignes), composants internes `MetricCard`, `ConfidenceGauge`, `RangeTabs`, `ParamChip` définis dans le même fichier.
- `src/components/ui/*` : scaffold shadcn peu utilisé (seuls button, card, checkbox, input, label, table, badge, tabs, sonner/toaster et quelques primitives sont importés).

### 4.3 API Routes

| Route | Méthode | Validation | Encodage upstream | Cache | Statut d'erreur |
|---|---|---|---|---|---|
| `/api/weather/geocoding` | GET | présence de `name` | `encodeURIComponent(city)` ✅ | aucun | 400 / 404 / 500 corrects |
| `/api/weather/historical` | GET | présence de 4 params | **concaténation brute** ❌ | aucun | erreurs upstream → **200** |
| `/api/weather/forecast` | GET | présence de 2 params | **concaténation brute** ❌ | aucun | erreurs upstream → **200** |
| `/api` | GET | — | — | — | route « Hello, world! » résiduelle |

- Les `fetch` n'ont ni `next: { revalidate }`, ni `AbortSignal.timeout`, ni `cache`.
- Aucun `try` ne vérifie `response.ok` : `await response.json()` est renvoyé tel quel avec `NextResponse.json(data)` (statut 200 par défaut).
- Aucune limite de taille de période ni de débit (rate limit).

**Preuves en ligne (27/12/2026)** :

```
GET /api/weather/forecast?latitude=abc&longitude=xyz
  → 200 {"error":true,"reason":"Invalid value: Cannot initialize Float from invalid String value abc"}

GET /api/weather/historical?latitude=48.85&longitude=2.35&start_date=2025-13-45&end_date=2025-01-01
  → 200 {"reason":"Invalid date","error":true}

GET /api/weather/historical?latitude=48.85&longitude=2.35&start_date=2025-01-05&end_date=2025-01-01
  → 200 {"reason":"End-date must be larger or equals than start-date","error":true}

GET /api/weather/forecast?latitude=48.85&longitude=2.35%26hourly=foo%26timezone=UTC
  → 200 {"reason":"Invalid value: … invalid String value foo","error":true}
  (le %26 est décodé en & par Next puis concaténé à l'URL Open-Meteo)
```

### 4.4 Services Open-Meteo
- Trois hôtes différents, tous gratuits et sans clé : géocodage, forecast, archive.
- Paramètres forecast : `current`, `hourly`, `daily` avec `forecast_days=10`, `timezone=auto`. Vérifié en ligne : `daily.relative_humidity_2m_mean` est bien fourni ; `hourly.time[0]` au format local `2026-12-27T00:00` (sans offset).
- Paramètres archive : `daily` + `hourly` sur toute la période demandée. Une requête de 5 ans renvoie **1,84 Mo** de JSON (vérifié).
- Aucune gestion de quota (Open-Meteo free tier), aucune mise en cache.

### 4.5 Traitement statistique
- Entièrement dans `src/lib/weather.ts`, exécuté côté client via `useMemo`.
- Voir `docs/ANALYSE_FIABILITE_STATISTIQUE.md` pour le détail scientifique (S-01 → S-12).

### 4.6 Gestion d'état
- `WeatherDashboard` : 14 `useState` + 7 `useMemo` ; pas de reducer, pas de machine à états → états `loading/error/data` implicites.
- `localStorage` pour les favoris (clé `meteo:saved`, max 8) ; chargement au montage, écriture à chaque changement.
- `useScrollStore` (zustand) : `hero` écrit par `PinnedHeadline`, lu par `HeroScene` via `getState()` (bonne pratique) ; `intro` et `setIntro` jamais utilisés ; `useLenis` exporté mais jamais consommé.
- `startDate`/`endDate` dérivés de `new Date()` à chaque render (recalculés, non mémorisés).

### 4.7 Stockage et Prisma
- `prisma/schema.prisma` : modèles `User` et `Post` (scaffold).
- `src/lib/db.ts` : `PrismaClient` avec `log: ['query']` — **importé nulle part**.
- `db/custom.db` (24 Ko) présent localement, non suivi (`.gitignore` → `db/`? Non : `.gitignore` ignore `db` ? vérifié : `.vercelignore` ignore `db/`, `.gitignore` non → le fichier n'apparaît pas dans `git status`, il est donc ignoré ou non suivi ; `git status` ne le montre pas → ignoré globalement). Aucun script de migration n'est utilisé par l'app.
- **Conclusion** : la couche base de données est morte. Elle alourdit l'image (`@prisma/client`, `prisma`) et induit en erreur sur les capacités (le README annonce « Base de données prête »).

### 4.8 Dépendances
- Deux lockfiles : `bun.lock` et `package-lock.json` (dérive possible ; le script `start` utilise `bun`).
- `npm audit` : 25 vulnérabilités (2 critiques : `next`, `cross-spawn` ; 12 hautes dont `sharp`, `zod`, `prisma`).
- Scripts : `dev` et `start` utilisent `tee`, `build` utilise `cp -r` → **cassent sous Windows** (vérifié : `'tee' n'est pas reconnu`, `'cp' n'est pas reconnu`) ; `next lint` est déprécié.

### 4.9 Déploiement Vercel et Docker
- **Vercel** : opérationnel. `https://meteo-orpin.vercel.app` → 200, titre correct, landing + dashboard dans le HTML, `X-Vercel-Cache: HIT`, HSTS présent. Build Vercel via `npm run build` (les commandes `cp` passent car Linux).
- **Docker** : `Dockerfile` **corrompu** = contenu d'un guide de déploiement markdown + un bloc littéral `<tool_call>Write<arg_key>content</arg_key><arg_value># Use Node.js 20 Alpine…`. Les premières lignes ne sont pas des instructions Docker valides → `docker build` échoue. De plus `.dockerignore` exclut `package-lock.json` et le Dockerfile ne reconnaît pas `bun.lock` (il cherche `bun.lockb*`) ni `corepack enable bun` (bun n'est pas distribuée par corepack) → l'étape `deps` sortirait en `exit 1`.
- `Caddyfile` (reverse proxy `:81`, `XTransformPort`) : résidu d'environnement Z.ai, non utilisé.
- `.vercelignore` et `.dockerignore` contiennent des entrées spécifiques (`db/`, `local-*`) cohérentes avec le scaffold.

---

## 5. Responsabilités mal réparties

| Responsabilité | Où elle est aujourd'hui | Où elle devrait être | Conséquence |
|---|---|---|---|
| Validation des paramètres | Absente (routes) / partielle (UI) | Route handlers via zod | Erreurs 200 silencieuses, injection de query upstream |
| Encodage des paramètres upstream | Concaténation de chaînes | `URLSearchParams` / `encodeURIComponent` | Rupture de requête, contournement de paramètres |
| Cache des réponses météo | Aucun | `fetch(..., { next: { revalidate: 600 } })` + `Cache-Control` | 3 appels upstream par analyse, quota |
| Statistiques (KPI, tendance, MA, anomalies, confiance, fan) | Client (`useMemo`) | Serveur (route `/api/analysis`) ou lib partagée testée | 1,84 Mo au client, non partageable, non testé, non caché |
| Génération du rapport | Client (`generateReportHtml`) | Serveur (route `/api/report`) ou au minimum lib pure testée + échappement | XSS théorique, contenu non validé, pas de PDF |
| État d'analyse | 14 `useState` dans un composant de 1130 lignes | Hook `useAnalysis()` + machine d'état | Erreurs silencieuses, couplage UI/logique |
| Identité / config | README scaffold, `package.json` scaffold, guide « Météo Madagascar » | README produit + package name | Confusion recruteur |
| Base de données | Prisma User/Post inutilisé | Supprimer (ou utiliser réellement) | Poids, surface d'attaque, tromperie |

---

## 6. Architecture cible recommandée (proposition)

```
src/
├─ app/
│  ├─ page.tsx                       landing + ancre #dashboard
│  ├─ dashboard/page.tsx (option)    ou section dashboard dans page
│  └─ api/
│     ├─ weather/geocoding|historical|forecast/route.ts
│     │     zod + URLSearchParams + revalidate + statuts corrects + rate limit simple
│     └─ analysis/route.ts           (option) calcul serveur → réponse compacte (~10 Ko)
├─ features/
│  ├─ landing/                       components, scroll, scenes (déplacés tels quels)
│  ├─ weather/
│  │     useAnalysis.ts              état + fetch + erreurs
│  │     WeatherDashboard.tsx        UI seule
│  │     WeatherChart.tsx, LocationMap.tsx
│  └─ report/
│        buildReportModel.ts         modèle de données du rapport (pur, testé)
│        renderReportHtml.ts         rendu + escapeHtml
├─ lib/
│  ├─ weather/stats.ts               mean, std, regression, movingAverage (testés)
│  ├─ weather/intervals.ts           bandes calibrées (ou nommées honnêtement)
│  ├─ weather/anomalies.ts           détection saisonnière
│  └─ schemas.ts                     zod (params API, dates)
└─ test/                             vitest + tests des routes
.github/workflows/ci.yml             tsc + eslint + vitest + build
```

Principes :
1. **Honnêteté** : nommer « bande ±σ » ce qui est une bande ±σ ; ne parler de « prévision » que pour les sorties Open-Meteo.
2. **Frontière serveur** : validation, encodage, cache et éventuellement calculs lourds côté serveur.
3. **Testabilité** : toute logique métier dans des fonctions pures importables (`stats.ts`, `intervals.ts`, `anomalies.ts`, `buildReportModel.ts`).
4. **Un seul lockfile**, scaffold supprimé, Dockerfile réparé ou retiré.

---

## 7. Anomalies architecturales

| ID | P | Problème | Preuve | Impact | Solution | Critère d'acceptation |
|---|---|---|---|---|---|---|
| **A-01** | P1 | Routes proxys sans validation ni vérification du statut upstream ; erreurs Open-Meteo renvoyées en 200 | 4 requêtes en ligne (voir §4.3) | Erreurs silencieuses côté client, API peu fiable | zod (lat/lon bornés, dates ISO, `start ≤ end ≤ today`, plage ≤ 15 ans) ; `if (!response.ok) return NextResponse.json(..., { status: 502 })` ; propager le 400 upstream | `latitude=abc` → 400 JSON `{error}` ; date invalide → 400 ; upstream en panne → 502 |
| **A-02** | P1 | Interpolation brute des paramètres dans l'URL upstream | `forecast/route.ts:16`, `historical/route.ts:17` ; test `%26hourly=foo` → erreur Open-Meteo | Contournement de paramètres, fragilité | `new URL(...)` + `searchParams.set(...)` | test : valeur contenant `&` n'altère plus la requête upstream |
| **A-03** | P2 | Aucun cache sur les appels Open-Meteo | absence de `revalidate` / `Cache-Control` | 3 appels par analyse, quota free tier | `fetch(url, { next: { revalidate: 600 } })` + `Cache-Control: public, s-maxage=600, stale-while-revalidate=3600` | 2 analyses consécutives identiques → 1 seul appel upstream (vérifiable dans les logs) |
| **A-04** | P2 | Pas de timeout/retry sur les fetch upstream | absence d'`AbortSignal.timeout` | Requêtes qui pendent indéfiniment | `signal: AbortSignal.timeout(8000)`, 1 retry | test avec upstream lent → 504 sous 10 s |
| **A-05** | P2 | 1,84 Mo de JSON brut pour 5 ans + calculs côté client | mesure en ligne ; `WeatherDashboard.tsx:383-402` | Charge réseau/CPU mobile, pas de partage | plafonner (ex. 2 ans par défaut), calcul serveur, réponse agrégée | payload analyse ≤ 200 Ko ; TTI amélioré |
| **A-06** | P2 | Monolithe `WeatherDashboard.tsx` (1130 lignes) | fichier | Maintenance, tests impossibles | extraire `useAnalysis`, `KpiGrid`, `ForecastCards`, `ForecastTables` | fichier principal < 300 lignes |
| **A-07** | P2 | Scaffold non supprimé (Prisma `User/Post`, `db.ts`, 20 deps inutilisées, `examples/`, `skills/`, `mini-services/`, `Caddyfile`, `.github` absent) | scan imports, arborescence | Poids, confusion, audit npm | supprimer ou isoler (`skills/` hors dépôt produit) | `grep` zéro référence ; `npm ls --depth=0` sans paquets morts |
| **A-08** | P1 | Deux lockfiles (`bun.lock` + `package-lock.json`), scripts mixtes bun/npm, `tee`/`cp` | `package.json:6-8` | Builds non reproductibles, échecs Windows | choisir npm, retirer `bun.lock`, scripts cross-platform (`node` scripts ou `shx`) | `npm run dev/build/start` fonctionnent sous Windows et Linux |
| **A-09** | P1 | `next.config.ts` désactive TS/ESLint au build, `reactStrictMode: false` ; `tsconfig` inclut tout le dépôt ; ESLint ~25 règles off | 3 fichiers config | Régressions silencieuses | retirer `ignoreBuildErrors`/`ignoreDuringBuilds`, `reactStrictMode: true`, exclure `examples/`, `skills/`, réactiver les règles | `npm run build` échoue sur une erreur TS ; `tsc --noEmit` = 0 erreur |
| **A-10** | P0 | `Dockerfile` corrompu + `.dockerignore` exclut le lockfile + `bun.lock` non détecté | `Dockerfile` (9 596 octets, index 7524 = `<tool_call>`), `.dockerignore:7` | Image non constructible, promesse de portabilité non tenue | réécrire un Dockerfile multi-stage propre (npm ci) ou supprimer Dockerfile/guide | `docker build` puis `docker run` → 200 sur `/` |
| **A-11** | P2 | Pas de CI (`.github/workflows` 404) | API GitHub | Qualité non garantie | workflow `ci.yml` : install, tsc, eslint, vitest, build | workflow vert sur PR |
| **A-12** | P3 | `prisma` et `@prisma/client` en production sans usage | `package.json` | Vulnérabilités npm (`prisma`, `@prisma/config`) | supprimer | audit sans entrées prisma |
| **A-13** | P2 | `src/lib/db.ts` force `log: ['query']` | `db.ts:10` | Fuite de logs, bruit | supprimer le fichier | — |
| **A-14** | P3 | `useScrollStore.intro` et `useLenis` morts | `scrollStore.ts`, `LenisProvider.tsx` | Code mort | supprimer ou utiliser | — |
