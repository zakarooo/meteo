# Plan d'optimisation — Data Sense Pro

> Commit audité : `ffbfb22` · Date : 27/12/2026 · Ce plan découle de `AUDIT_GLOBAL_METEO.md`, `AUDIT_BESOINS_FONCTIONNELS.md`, `ARCHITECTURE_METEO.md` et `ANALYSE_FIABILITE_STATISTIQUE.md`.
> Aucune modification n'a été appliquée : ce document est un backlog actionnable.

---

## 1. Objectif

Rendre Data Sense Pro **présentable sans réserve** dans un portfolio AI Product Builder / Product Engineer :
1. **Vrai** : chaque phrase affichée (landing, UI, rapport, README) correspond à du code réel.
2. **Robuste** : API validées, erreurs gérées, dates/fuseaux corrects, build bloquant sur erreur TS.
3. **Prouvé** : tests + CI + Docker réparé (ou supprimé) + métriques de perf mesurées.
4. **Lisible** : scaffold supprimé, dépôt cohérent, README produit de qualité.

---

## 2. Vue d'ensemble des priorités

| Priorité | Nombre | Effort total estimé | Objectif |
|---|---|---|---|
| **P0** | 2 | 0,5–1 j | Supprimer ce qui détruit la crédibilité (affirmations fictives, build cassé) |
| **P1** | 11 | 2,5–4 j | Fiabilité, validation, honnêteté, garde-fous qualité |
| **P2** | 14 | 2–3 j | Performance, accessibilité, SEO, nettoyage, sécurité |
| **P3** | 5 | 3–5 j | Différenciation portfolio : vraie prévision backtestée, persistance, observabilité |

Estimations indicatives pour une personne, hors temps d'apprentissage.

---

## 3. Sprint 0 — Crédibilité (P0 + P1 critiques) — 1 à 1,5 jour

### T0.1 — Réécrire le rapport HTML sans affirmations fictives — **P0-01**
- **Fichiers** : `src/lib/report.ts` (l. 234–283 principalement), `src/lib/weather.ts` (l. 467–480).
- **Actions** :
  - Supprimer « Inférence bayésienne », « Validation croisée », « Corrélation spatiale avec les stations », « notre modèle prédit », « notre système de prédiction ».
  - Section « Méthodologie » : lister uniquement ce qui est calculé (moyenne, écart-type σ, moyenne mobile, régression linéaire, seuils σ) + « prévisions affichées telles que fournies par Open-Meteo (modèles d'ensemble ECMWF/ICON/GFS) ».
  - Remplacer « intervalle de confiance » par « plage ±σ » (ou attendre T0.4 pour une vraie bande).
  - Remplacer « fiabilité prédictive : certitude 92 % » par une phrase factuelle (ex. « dispersion observée σ = 2,3 °C »).
  - Ajouter un encart « Limites » honnête : réanalyse ERA5, prévision à 10 j d'un tiers, pas de validation.
  - Échapper `city`, `country`, `a.message` avec un `escapeHtml` (P2-04).
  - Ajouter coordonnées (lat/lon) et période exacte dans le rapport.
- **Critère d'acceptation** :
  ```
  grep -riE "bayésien|validation croisée|corrélation spatiale|notre modèle|notre algorithme prédit" src/lib/report.ts src/lib/weather.ts src/components/landing
  ```
  → 0 occurrence **affirmative** (une mention explicitement niée du type « il n'y a ni validation croisée, ni calcul d'intervalle de confiance » est autorisée dans la section « Ce que Data Sense Pro ne fait pas »). Le rapport téléchargé sur Paris ne présente aucune de ces méthodes comme appliquée. Test unitaire sur `generateReportHtml` (snapshot / contenu interdit).
- **Effort** : 0,5 j.

### T0.2 — Reformuler l'indice de confiance et le fan chart — **P1-04, P1-05**
- **Fichiers** : `src/lib/weather.ts` (l. 193–226, 232–368), `WeatherChart.tsx`, `WeatherDashboard.tsx` (l. 875–894), `LandingExperience.tsx` (l. 22–40).
- **Option courte (recommandée en sprint 0)** :
  - Renommer `computeConfidence` → `computeStability` ; UI : « Stabilité observée » ; retirer le `%` (ou afficher σ en °C uniquement) ; retirer « Très élevée 92 % ».
  - `buildDailyPoints` / `buildHourlyPoints` : nommer la bande « plage ±σ » ; la limiter à l'historique, ou la retirer de la prévision ; mettre à jour la légende (`WeatherChart.tsx:373-376`) et le tooltip (`:104-111`).
  - Landing : remplacer « Fan charts de confiance » par « Bandes de dispersion (±σ) » ; « Modèles probabilistes multi-sources » → « Prévisions Open-Meteo à 10 jours » ; « Indice de confiance » (carte) → « Stabilité climatique ».
- **Option longue (P3, T3.1)** : implémenter de vraies bandes calibrées + backtest.
- **Critère d'acceptation** : aucun pourcentage de « confiance » sans métrique prouvée ; libellé du tooltip honnête ; test unitaire : `bandLow/bandHigh` de prévision ne dépassent pas une borne configurable (ou absents).
- **Effort** : 0,5–1 j.

### T0.3 — Réparer ou supprimer Docker — **P0-02**
- **Fichiers** : `Dockerfile`, `.dockerignore`, `DEPLOYMENT_GUIDE.md`.
- **Actions** :
  - Réécrire `Dockerfile` : multi-stage `node:22-alpine`, `COPY package.json package-lock.json ./`, `RUN npm ci`, build, copie `.next/standalone` + `.next/static` + `public`, `USER nextjs`.
  - `.dockerignore` : retirer `package-lock.json` ; ajouter `.next`, `node_modules`, `examples`, `skills`, `billan ecologique`, `*.log`, `docs` (si non nécessaire).
  - Choisir **un** gestionnaire de paquets : npm → supprimer `bun.lock`, utiliser `npm ci` partout.
  - Supprimer `DEPLOYMENT_GUIDE.md` (contenu obsolète « Météo Madagascar ») ou le réécrire.
- **Critère d'acceptation** : `docker build -t meteo .` puis `docker run -p 3000:3000 meteo` → `GET /` = 200 ; `GET /api/weather/forecast?latitude=48.85&longitude=2.35` = 200.
- **Effort** : 0,5 j.

---

## 4. Sprint 1 — Robustesse & honnêteté (P1) — 2 à 3 jours

### T1.1 — Validation, encodage et statuts des routes API — **P1-01, P1-02**
- **Fichiers** : `src/app/api/weather/{forecast,historical,geocoding}/route.ts`, nouveau `src/lib/schemas.ts`.
- **Actions** :
  - Schémas zod : `latitude` ∈ [−90, 90], `longitude` ∈ [−180, 180] (coercition numérique), `start_date`/`end_date` regex `YYYY-MM-DD` + dates réelles, `end_date ≥ start_date`, `end_date ≤ today`, plage ≤ 5 ans (ou 10 ans), `name` 1–100 caractères.
  - Construire l'URL upstream avec `new URL()` + `searchParams.set()` (jamais de concaténation).
  - `AbortSignal.timeout(8000)` ; `if (!response.ok) return NextResponse.json({ error: … }, { status: 502 })` ; si Open-Meteo renvoie `error: true` → statut 400 (erreur de paramètre) ou 502 (upstream).
  - Supprimer `/api/route.ts` (« Hello, world! ») ou en faire un healthcheck `{ status: "ok" }`.
- **Critère d'acceptation** (tests à écrire) :
  - `latitude=abc` → 400 `{ error: "Invalid latitude" }`
  - `start_date=2025-13-45` → 400
  - `end_date < start_date` → 400
  - plage > 5 ans → 400
  - `longitude=2.35%26hourly=foo` → 400 (longitude invalide) et aucun appel upstream
  - upstream en échec → 502
- **Effort** : 0,5–1 j.

### T1.2 — Cache et résilience des appels upstream — **P2-01, P2-02**
- **Fichiers** : routes API.
- **Actions** : `fetch(url, { next: { revalidate: 600 } })` (forecast 10 min, archive 1 h, géocodage 24 h) + en-têtes `Cache-Control: public, s-maxage=600, stale-while-revalidate=3600` ; rate limiting simple par IP (Upstash ou in-memory bucket) ou au minimum `robots`/limite documentée ; timeout.
- **Critère d'acceptation** : deux appels identiques rapprochés ne déclenchent qu'un appel upstream (log/mock) ; en-tête `Cache-Control` présent ; test de timeout → 504.
- **Effort** : 0,5 j.

### T1.3 — Gestion d'erreurs et états UI — **P1-08**
- **Fichier** : `src/components/weather/WeatherDashboard.tsx` (l. 360–410, 608–645), hook extrait `src/hooks/useWeatherAnalysis.ts`.
- **Actions** :
  - Vérifier `res.ok` et `data.error` ; états `idle | loading | success | error` ; message d'erreur dans l'UI (toast Sonner + encart), rester sur la dernière analyse valide.
  - Supprimer `alert()` et `console.error` en production.
  - Validation UI : `startDate ≤ endDate`, date ≤ aujourd'hui, ville non vide.
  - Désactiver le bouton si invalide.
- **Critère d'acceptation** : date invalide → message inline, pas de changement d'état ; erreur réseau simulée → message + bouton « Réessayer » ; test React Testing Library.
- **Effort** : 0,5 j.

### T1.4 — Dates, fuseaux horaires, libellés — **P1-07, P2-08**
- **Fichiers** : `src/lib/weather.ts` (l. 115–133, 245–252, 302–368, 376–381), `WeatherDashboard.tsx`, `report.ts`.
- **Actions** :
  - Utiliser `data.timezone` (retourné par Open-Meteo) pour formater : `new Intl.DateTimeFormat("fr-FR", { timeZone, ... })` ou parser localement.
  - Dates `YYYY-MM-DD` : `new Date(Date.UTC(y, m−1, d))` + formatage `timeZone: "UTC"`.
  - Dates par défaut : formatage local (pas `toISOString()`), ou `Intl.DateTimeFormat("fr-CA")`.
  - « 24h » : dédupliquer par timestamp, ne garder qu'une série continue (fin de l'historique → prévision), ou clarifier le titre « 24 h hist. + 24 h prév. ».
  - `isToday` : badge sur la date du jour réelle.
  - Pays : `location.country` (nom) au lieu de `country_code`.
  - « Rafale » → soit demander `wind_gusts_10m_max` à Open-Meteo, soit libeller « vent moyen max (10 m) ».
- **Critère d'acceptation** : test avec `timezone: "Indian/Antananarivo"` et navigateur en UTC−5 → heures et jours corrects ; badge « aujourd'hui » sur `daily.time[0]` ; libellés revus.
- **Effort** : 0,5–1 j.

### T1.5 — Réactiver les garde-fous qualité — **P1-03**
- **Fichiers** : `next.config.ts`, `tsconfig.json`, `eslint.config.mjs`.
- **Actions** :
  - `next.config.ts` : retirer `typescript.ignoreBuildErrors`, `eslint.ignoreDuringBuilds` ; `reactStrictMode: true`.
  - `tsconfig.json` : `exclude: ["node_modules", "examples", "skills", "billan ecologique", "mini-services"]` ; remettre `noImplicitAny: true` (ou au moins le documenter) ; `tsc --noEmit` → 0 erreur.
  - `eslint.config.mjs` : réactiver `no-unused-vars` (warn), `exhaustive-deps` (warn), `prefer-const`, `no-console` (warn), `no-empty` ; garder off uniquement ce qui est justifié.
  - Vérifier que `npm run build` échoue bien si on introduit une erreur TS (test manuel).
- **Critère d'acceptation** : `npx tsc --noEmit` = 0 erreur ; `npm run lint` = 0 erreur ; build OK sans « Skipping validation of types ».
- **Effort** : 0,5 j.

### T1.6 — Nettoyer le scaffold et les dépendances — **P1-09, P2-10**
- **Actions** :
  - Supprimer : `prisma/`, `src/lib/db.ts`, `db/`, `examples/`, `mini-services/`, `Caddyfile`, `DEPLOYMENT_GUIDE.md`, `skills/` (hors dépôt produit, ou le déplacer), `billan ecologique/` (non suivi), `bun.lock` (garder npm).
  - `package.json` : renommer en `data-sense-pro`, retirer les 20 paquets inutilisés (après vérification `depcheck`), retirer `z-ai-web-dev-sdk`, `@mdxeditor/editor`, `next-auth`, `next-intl`, `@dnd-kit/*`, `@tanstack/*`, `@reactuses/core`, etc.
  - Scripts cross-platform : `dev` = `next dev -p 3000 --turbopack`, `build` = `next build`, `start` = `next start -p 3000` (ou script node pour copier en standalone).
  - Mettre à jour `next` vers la dernière version corrigée, `npm audit fix` (puis vérifier les 2 critiques).
- **Critère d'acceptation** : `npm ls --depth=0` sans paquet mort ; `npm run dev/build/start` OK sous Windows et Linux ; `package-lock.json` unique ; audit sans critique.
- **Effort** : 0,5 j.

### T1.7 — CTA landing → dashboard — **P1-11**
- **Fichiers** : `LandingExperience.tsx` (l. 161–168), `WeatherDashboard.tsx`.
- **Actions** : `<a href="#dashboard">` + `id="dashboard"` sur le conteneur du dashboard ; texte du CTA aligné ; ajouter un lien « Voir le dashboard » dans la section Capacités ou dans le hero de la landing ; envisager un auto-scroll via `useLenis().scrollTo("#dashboard")`.
- **Critère d'acceptation** : clic sur le CTA → arrivée sur le dashboard, focus clavier visible ; test manuel.
- **Effort** : 0,25 j.

---

## 5. Sprint 2 — Qualité, tests, accessibilité, perf (P1/P2) — 2 à 3 jours

### T2.1 — Tests unitaires (Vitest) — **P1-10**
- **Fichiers** : `src/lib/weather.ts` → `src/lib/weather/__tests__/weather.test.ts` (ou colocalisé) ; `src/lib/report.ts` → test snapshot + assertions d'absence de termes interdits.
- **Cas minimaux** :
  - `mean([1,2,3]) = 2`, `std`, `variance` ; séries vides → `null` (après S-02).
  - `linearRegression` sur `[1,2,3]` → pente 1, intercept 1 ; `[2,2,2]` → pente 0.
  - `movingAverage([1,2,3,4,5], 3)` → `[null, null, 2, 3, 4]` (comportement cible).
  - `buildDailyPoints` : fusion sans doublon ; `isForecast` correct.
  - `detectAnomalies` : série annuelle normale sans anomalie ; pic évident détecté ; `null` ne plante pas.
  - `generateReportHtml` : contient la ville échappée ; ne contient pas « bayésien ».
- **Critère d'acceptation** : `npm test` vert, couverture `weather.ts` ≥ 80 %.
- **Effort** : 0,5–1 j.

### T2.2 — Tests d'intégration API + CI GitHub Actions — **P1-10**
- **Fichiers** : `.github/workflows/ci.yml`, `src/app/api/weather/**/__tests__/route.test.ts` (Vitest + `Request` mock, `vi.stubGlobal('fetch', …)`).
- **CI** : `npm ci` → `tsc --noEmit` → `npm run lint` → `npm test` → `npm run build`. Déclencher sur `push` et `pull_request` vers `main`.
- **Critère d'acceptation** : workflow vert sur une PR de test ; une erreur TS ou un test cassé fait échouer la CI.
- **Effort** : 0,5 j.

### T2.3 — Accessibilité — **P2-05, P2-07**
- **Fichiers** : `WeatherDashboard.tsx`, `WeatherChart.tsx`, `LandingExperience.tsx`, `PinnedHeadline.tsx`, `LenisProvider.tsx`.
- **Actions** :
  - `Label htmlFor` ↔ `Input id` ; `aria-label` sur les boutons icônes (favori, supprimer, thème) ; `aria-pressed` sur `RangeTabs` et chips ; `role="img"` + `aria-label` sur `ConfidenceGauge` ; `<canvas aria-hidden="true">` dans `HeroScene` ; `aria-hidden` sur les emojis décoratifs.
  - Un seul `<h1>` par page : hero de landing en `h1`, `PinnedHeadline` en `h2` (ou l'inverse), dashboard en `h2`.
  - Résumé textuel des données du graphe (tableau accessible repliable) ou `aria-describedby`.
  - `LandingExperience` : `useReducedMotion()` de framer-motion pour désactiver les animations.
  - Contraste : vérifier `text-muted-foreground` sur fonds glass (AA).
- **Critère d'acceptation** : audit Lighthouse a11y ≥ 95 ; navigation clavier complète ; `prefers-reduced-motion` respecté partout.
- **Effort** : 0,5–1 j.

### T2.4 — Lenis et les zones scrollables imbriquées — **P2-06**
- **Fichiers** : `WeatherDashboard.tsx` (sidebar `overflow-y-auto` l. 450, tables l. 1014/1056).
- **Actions** : ajouter `data-lenis-prevent` sur les conteneurs scrollables internes ; tester molette et tactile ; si conflit persiste, limiter Lenis au parcours landing (`prevent` ou ne l'activer que sur `#landing`).
- **Critère d'acceptation** : la table horaire défile à la molette sans faire défiler la page ; vérifié Chrome + Safari iOS.
- **Effort** : 0,25 j.

### T2.5 — Performance landing & bundle — **P2-11, A-05**
- **Actions** :
  - Mesurer Lighthouse mobile sur `/` (baseline à documenter) ; cible Perf ≥ 85 mobile.
  - `HeroScene` : `frameloop="demand"` + `invalidate()` sur changement de scroll, ou réduction `multisampling` à 0/2, Bloom moins coûteux, `Sparkles` désactivé sur mobile (`useMediaQuery`), `ContactShadows` `frames={1}` (déjà par défaut ? vérifier) ; conditionner `EffectComposer` au desktop.
  - Charger `HeroScene` seulement quand la section pinée est proche (déjà fait via `useInView`), et le démonter quand elle sort (déjà fait).
  - Réduire le payload d'analyse : plafond de période + calcul serveur (A-05).
- **Critère d'acceptation** : rapport Lighthouse avant/après ; FPS ≥ 50 sur un appareil mobile milieu de gamme ; chunk 3D inchangé mais exécution mesurée.
- **Effort** : 0,5–1 j.

### T2.6 — SEO & identité — **P2-12, P2-14**
- **Fichiers** : `src/app/layout.tsx`, `README.md`.
- **Actions** : `openGraph`, `twitter`, `metadataBase`, `alternates.canonical`, `robots.ts`, `sitemap.ts`, icône `icon.svg` (le `public/logo.svg` existe) ; README produit (pitch, captures, stack, architecture, limites, roadmap) à la place du README Z.ai.
- **Critère d'acceptation** : `/sitemap.xml` 200 ; partage social affiche titre + image ; README compréhensible en 2 min.
- **Effort** : 0,5 j.

---

## 6. Sprint 3 — Différenciation portfolio (P3) — 3 à 5 jours

| Tâche | Description | Critère d'acceptation | Effort |
|---|---|---|---|
| **T3.1 — Vraie prévision backtestée** | Climatologie saisonnière (±7 j), bandes quantiles calibrées par horizon, backtest MAE/RMSE + couverture (PICP) ; endpoint `/api/analysis` ; panneau « Backtest » dans le rapport | Tableau de métriques reproductible par test ; intervalles 80 % avec couverture observée ±5 pts ; expliqué dans le README | 2–3 j |
| **T3.2 — Persistance & partage** | Vercel KV/Postgres : favoris, analyses partageables par URL (`?city=…&start=…&end=…`), éventuellement comptes légers | URL partageable recharge la même analyse ; favoris synchronisés | 1–2 j |
| **T3.3 — Rapport PDF & impression** | Génération serveur (Playwright/reportlab) ou `window.print()` soigné (CSS print déjà présent dans `report.ts`) | PDF téléchargeable identique au HTML | 0,5–1 j |
| **T3.4 — Observabilité & Lighthouse CI** | Sentry (front + API), Plausible/Umami, Lighthouse CI dans le workflow | Erreurs tracées ; budget perf en CI | 0,5–1 j |
| **T3.5 — 3D data-driven** | La scène réagit à la ville/aux données (couleur = température, rotation = vent) ou fallback statique | La landing raconte les données ; Lighthouse mobile ≥ 85 | 1 j |

---

## 7. Matrice anomalies → tâches

| Anomalie | P | Tâche | Sprint |
|---|---|---|---|
| P0-01 / S-11 / F-01→F-03 | P0 | T0.1 | 0 |
| P0-02 / A-10 | P0 | T0.3 | 0 |
| P1-04 / S-05 | P1 | T0.2 (option courte) ou T3.1 | 0 / 3 |
| P1-05 / S-06 / F-11 | P1 | T0.2 / T3.1 | 0 / 3 |
| P1-01 / P1-02 / A-01 / A-02 | P1 | T1.1 | 1 |
| P2-01 / P2-02 / A-03 / A-04 | P2 | T1.2 | 1 |
| P1-08 / F-06 | P1 | T1.3 | 1 |
| P1-07 / P2-08 / S-09 / S-10 / F-07 | P1 | T1.4 | 1 |
| P1-03 / A-09 | P1 | T1.5 | 1 |
| P1-09 / P2-10 / A-07 / A-08 / F-08 | P1 | T1.6 | 1 |
| P1-11 / F-10 | P1 | T1.7 | 1 |
| P1-10 | P1 | T2.1, T2.2 | 2 |
| P2-05 / P2-07 / U-05 / U-07 | P2 | T2.3 | 2 |
| P2-06 / U-06 | P2 | T2.4 | 2 |
| P2-11 / P2-03 / A-05 / U-08 | P2 | T2.5 | 2 |
| P2-12 / P2-14 / U-09 | P2 | T2.6 | 2 |
| P2-04 / Q-05 | P2 | T0.1 (escapeHtml) | 0 |
| P2-09 / Q-07 | P2 | T1.6 (upgrade deps) | 1 |
| P2-13 / Q-08 | P2 | T1.5 | 1 |
| P1-06 / S-07 | P1 | T1.4 / T3.1 (normales saisonnières) | 1 / 3 |
| S-08 | P1 | T0.1 | 0 |
| S-01, S-02, S-03, S-04, S-14 | P1/P2 | T0.1, T2.1, T3.1 | 0–3 |
| P3-01→P3-05 | P3 | T3.1→T3.5 | 3 |

---

## 8. Commandes de vérification attendues après optimisation

```bash
# Qualité
npx tsc --noEmit                      # 0 erreur
npm run lint                          # 0 erreur (warnings tolérés)
npm test                              # Vitest vert
npm run build                         # sans "Skipping validation of types"

# Sécurité / dépendances
npm audit                             # 0 critique, 0 haute
grep -riE "bayésien|validation croisée|corrélation spatiale" src/   # 0 occurrence affirmative (négations autorisées)

# API (local ou prod)
curl -i "http://localhost:3000/api/weather/forecast?latitude=abc&longitude=xyz"          # 400
curl -i "http://localhost:3000/api/weather/historical?latitude=48.85&longitude=2.35&start_date=2025-13-45&end_date=2025-01-01"  # 400
curl -i "http://localhost:3000/api/weather/forecast?latitude=48.85&longitude=2.35%26hourly=foo"  # 400

# Packaging
docker build -t meteo . && docker run --rm -p 3000:3000 meteo   # GET / = 200
```

---

## 9. Positionnement portfolio (ce qu'il faut pouvoir dire)

**Pitch honnête (à mettre dans le README)** :
> Data Sense Pro est une application d'analyse météorologique qui combine une landing immersive (Lenis, GSAP ScrollTrigger, Three.js/R3F) et un dashboard d'exploration : séries historiques Open-Meteo, KPI, tendance par régression linéaire, moyenne mobile, détection d'anomalies par seuils σ, prévisions à 10 jours et rapport HTML. Les statistiques sont descriptives ; les prévisions proviennent d'Open-Meteo.

**Ce qu'il faut savoir défendre en entretien** :
- Pourquoi Lenis + ScrollTrigger et comment la boucle unique (ticker GSAP) évite les conflits.
- Pourquoi `getState()` dans `useFrame` plutôt qu'un hook (zéro re-render).
- Pourquoi `next/dynamic ssr:false` + IntersectionObserver + `dpr` plafonné.
- Pourquoi une régression linéaire n'est pas une prévision, et ce qu'est un backtest (MAE, PICP).
- Pourquoi les erreurs upstream doivent être propagées et les entrées validées.

**Ce qu'il ne faut plus jamais montrer** : la section 5 actuelle du rapport HTML, le README Z.ai, un `Dockerfile` qui ne build pas, un indice de confiance en % sans métrique.

**Checklist de démo (5 min)** : landing (scroll + 3D) → CTA → dashboard préchargé → changement de ville → graphe + tooltip → anomalies → carte → rapport téléchargé (relire la méthodologie) → README GitHub.

---

## 10. Définition de « prêt portfolio »

- [ ] Aucune affirmation non implémentée (grep de contrôle = 0).
- [ ] `tsc`, `eslint`, `vitest`, `next build` verts en CI.
- [ ] API validées (tests 400/502) + cache.
- [ ] Dates/fuseaux corrects pour au moins 3 fuseaux (Paris, Antananarivo, New York).
- [ ] CTA landing fonctionnel, dashboard préchargé.
- [ ] Rapport HTML relu ligne à ligne.
- [ ] Dockerfile opérationnel ou supprimé ; dépôt sans scaffold.
- [ ] README produit avec captures, architecture, limites, roadmap.
- [ ] Lighthouse mobile documenté (Perf, A11y, SEO) avec captures avant/après.
- [ ] Licence ajoutée (MIT) et description GitHub renseignée.
