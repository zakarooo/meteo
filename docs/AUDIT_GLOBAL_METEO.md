# Audit global — Data Sense Pro (Météo)

> **Date de l'audit** : 27 décembre 2026
> **Commit audité** : `ffbfb22` (`main`, identique au commit déployé sur GitHub — vérifié via l'API GitHub le 27/12/2026)
> **Dépôt** : https://github.com/zakarooo/meteo (public, sans licence)
> **Application en ligne** : https://meteo-orpin.vercel.app (HTTP 200, `X-Vercel-Cache: HIT`)
> **Nature** : audit en lecture seule. Aucun fichier source, aucune dépendance, aucun réglage Vercel, aucune migration n'a été modifié. Seuls les 5 documents de `docs/` ont été créés.

---

## 1. Résumé exécutif

**Data Sense Pro** est une application Next.js 15 / React 19 de visualisation et d'analyse météorologique alimentée par l'API publique **Open-Meteo** (sans clé). Elle combine :

1. une **landing page immersive** (Lenis + GSAP ScrollTrigger + scène 3D React Three Fiber + reveals blur/fade) ajoutée lors des derniers commits ;
2. un **dashboard d'analyse** : recherche de ville, période historique, KPI, graphique Recharts, carte Leaflet, tableau horaire/journalier, rapport HTML téléchargeable.

**Verdict global : PRODUIT PROMETTEUR MAIS SUR-PROMIS DANS SON DISCOURS.** La vitrine (landing 3D, UI verre/dark mode) a un niveau portfolio crédible. Le socle fonctionnel réel existe (données Open-Meteo, KPI, graphiques, carte, rapport). En revanche, la couche « science » affichée est **descriptive et non prédictive**, mais vendue comme un modèle algorithmique avancé (inférence bayésienne, validation croisée, corrélation spatiale, indice de confiance « 92 % »). Tant que ce décalage n'est pas corrigé — dans l'UI, dans le rapport HTML et dans le README — le projet expose son auteur à une question fatale en entretien : *« Montrez-moi le modèle. »*

### Scores (sur 10)

| Domaine | Note | Commentaire |
|---|---|---|
| Besoin & valeur produit | 6/10 | Besoin réel (analyse météo accessible), mais cible et cas d'usage mal définis |
| Fonctionnel | 6/10 | Le cœur marche ; CTA mort, pas d'autochargement, erreurs silencieuses |
| Architecture | 5/10 | Séparation landing propre ; calculs statistiques côté client, API proxys sans validation, scaffold non nettoyé |
| Scientifique / data | 4/10 | Statistiques descriptives correctes ; « confiance » et « fan chart » non fondés ; affirmations fictives dans le rapport |
| Sécurité | 6/10 | Pas de secrets, géocodage encodé ; validation d'entrées absente, injection de paramètres upstream, XSS théorique dans le rapport |
| Qualité / tests / CI | 3/10 | 0 test, 0 CI, TypeScript et ESLint désactivés au build, 25 vulnérabilités npm |
| UX / UI | 7/10 | Landing et dashboard soignés ; accessibilité incomplète, cohérence des libellés |
| Déploiement / packaging | 4/10 | Vercel OK ; Dockerfile corrompu et non constructible ; scripts Unix sous Windows |

### Top 5 forces (vérifiées)

1. **Landing technique maîtrisée** : `LenisProvider` synchronise Lenis au ticker GSAP (`lenis.on("scroll", ScrollTrigger.update)` + une seule RAF), store zustand lu via `getState()` dans `useFrame` (zéro re-render), scène 3D chargée en `next/dynamic ssr:false` et montée uniquement au viewport (`useInView`), `dpr={[1, 1.5]}`, `pointer-events: none`, environnement HDR **offline** via `Lightformer` (pas de CDN).
2. **Séparation des responsabilités de la landing** : `src/lib/gsap.ts`, `src/lib/scrollStore.ts`, `src/components/scroll/*`, `src/components/scenes/*`, `src/components/landing/*` — lisible, extensible, respect de `prefers-reduced-motion` dans Lenis, RevealSection et PinnedHeadline.
3. **Fonctions statistiques pures et isolées** dans `src/lib/weather.ts` : testables en unitaire sans DOM ni réseau (moyenne, écart-type, régression, moyenne mobile, détection d'anomalies).
4. **Aucun secret exposé** : pas de `.env*` suivi (`.gitignore` couvre `.env*`), aucune clé API dans le code, API Open-Meteo gratuite sans clé.
5. **Expérience visuelle cohérente** : thème dark/light via `next-themes`, `glass-card`/`glass-panel`, responsive, carte Leaflet chargée côté client uniquement (`ssr: false`), favoris limités à 8 entrées en `localStorage`.

### Top 5 problèmes (vérifiés)

1. **P0 — Rapport « scientifique » mensonger** : `src/lib/report.ts` (lignes 244–250) affirme « Inférence bayésienne », « Validation croisée », « Corrélation spatiale avec les stations météorologiques adjacentes » — aucune de ces méthodes n'existe dans le code.
2. **P0 — Dockerfile corrompu** : le fichier contient le guide de déploiement puis un littéral `<tool_call>Write…`, et `.dockerignore` exclut `package-lock.json` → l'image ne se construit pas.
3. **P1 — API sans validation** : `latitude=abc` renvoie **HTTP 200** avec l'erreur brute d'Open-Meteo ; une date invalide renvoie 200 ; des paramètres injectés dans l'URL upstream sont acceptés (vérifié en ligne).
4. **P1 — Indice de confiance et fan chart non fondés** : l'indice ne dépend que de la variance historique avec des seuils arbitraires (92/75/55) ; la bande « intervalle de confiance » est `±σ` constante en historique et croît de `+35 % σ` par pas d'horizon sans calibration.
5. **P1 — Qualité désactivée** : `next.config.ts` ignore les erreurs TypeScript et ESLint au build, `reactStrictMode: false` ; 0 test, 0 workflow CI, `npm audit` rapporte 25 vulnérabilités (2 critiques, 12 hautes).

---

## 2. Périmètre et méthode

### Ce qui a été vérifié directement

| Vérification | Méthode | Résultat |
|---|---|---|
| Contenu du dépôt (`src/`, `prisma/`, `docs/`, configs) | Lecture directe des fichiers | Fait |
| TypeScript | `npx tsc --noEmit --skipLibCheck` | **0 erreur dans `src/`** ; 32 lignes d'erreur hors `src/` (`billan ecologique/`, `examples/`, `skills/`) car `tsconfig.json` inclut `**/*.ts` |
| ESLint | `npx eslint src/...` | 0 erreur sur les fichiers applicatifs ; `npm run lint` : 1 warning `use-toast.ts` |
| Build production | `npm run build` (exécuté avant l'audit, même arbre source) | Compile ; `Skipping validation of types` et `Skipping linting` ; route `/` = 173 kB / First Load 334 kB ; échec final de `cp` sous Windows |
| Dépendances | `npm audit --json` | 25 vulnérabilités : 2 critiques, 12 hautes, 11 modérées |
| Dépendances inutilisées | Script de scan des imports dans `src/` | 20 paquets sur 76 jamais référencés |
| Tests | Recherche `*.test.*` / `*.spec.*` dans `src/` | **Aucun test**, aucun script `test` |
| CI | `api.github.com/.../contents/.github/workflows` | 404 — aucun workflow |
| Protection de branche `main` | API GitHub non authentifiée | 401 → **non vérifiable** |
| Alertes vulnérabilités GitHub | API GitHub non authentifiée | 401 → **non vérifiable** |
| Site en ligne | `GET https://meteo-orpin.vercel.app` | 200, cache HIT, landing + dashboard présents dans le HTML |
| Routes API en ligne | 14 requêtes HTTP (nominales et invalides) | Voir §3 et `AUDIT_BESOINS_FONCTIONNELS.md` |
| Réponse Open-Meteo forecast | Clés `daily`, `hourly`, `timezone` | `relative_humidity_2m_mean` bien fourni ; `timezone=auto` → dates locales sans offset |
| Charge historique 5 ans | `GET /api/weather/historical?...2020-01-01..2025-12-31` | 200, **1,84 Mo** de JSON |
| Taille des chunks 3D | `.next/static/chunks` | Chunk principal `554-*.js` ≈ **538 KB** (three/drei/postprocessing) |

### Ce qui n'a pas été vérifié (et ne doit pas être affirmé)

- Rendu visuel réel, comportement tactile, FPS mobile, Core Web Vitals → non mesurés en navigateur (pas de Lighthouse ni de trace de performance).
- Fonctionnement effectif du scroll Lenis au-dessus des tableaux internes du dashboard → à confirmer en navigateur (voir `U-06`).
- Protection de branche GitHub, règles de merge, alertes Dependabot → nécessitent un accès authentifié.
- Détail de l'historique de déploiement Vercel et variables d'environnement → non accessibles en lecture.
- L'expérience réelle des données pour des villes autres que Paris/Antananarivo.

---

## 3. Registre consolidé des anomalies

Légende : **P0** critique (bloquant portfolio / confiance / build), **P1** important, **P2** amélioration, **P3** évolution future.
Chaque anomalie est détaillée dans le document thématique indiqué : `F` = `AUDIT_BESOINS_FONCTIONNELS.md`, `A` = `ARCHITECTURE_METEO.md`, `S` = `ANALYSE_FIABILITE_STATISTIQUE.md`, `Q` = présent document §4 et `PLAN_OPTIMISATION_METEO.md`, `U` = présent document §5.

| ID | P | Anomalie | Fichier(s) | Doc |
|---|---|---|---|---|
| **P0-01** | P0 | Rapport HTML : méthodes fictives (inférence bayésienne, validation croisée, corrélation spatiale) + « indice de confiance prédictif » sans modèle | `src/lib/report.ts:209-260`, `src/lib/weather.ts:200-226,467-480` | S-11, F-05 |
| **P0-02** | P0 | Dockerfile corrompu (guide markdown + `<tool_call>`) ; `.dockerignore` exclut le lockfile ; `bun.lock` non détecté | `Dockerfile`, `.dockerignore:7` | A-10 |
| **P1-01** | P1 | API sans validation des entrées ; erreurs upstream renvoyées en HTTP 200 ; dates incohérentes acceptées | `src/app/api/weather/**/route.ts` | A-02, Q-01 |
| **P1-02** | P1 | Injection de paramètres dans l'URL Open-Meteo (interpolation brute de `latitude`, `longitude`, dates) | `api/weather/forecast/route.ts:16`, `historical/route.ts:17` | A-02, Q-02 |
| **P1-03** | P1 | Qualité court-circuitée : `ignoreBuildErrors`, `ignoreDuringBuilds`, `reactStrictMode: false`, ESLint ~25 règles off, `noImplicitAny: false` | `next.config.ts`, `eslint.config.mjs`, `tsconfig.json` | Q-03 |
| **P1-04** | P1 | Indice de confiance = heuristique sur variance (seuils 15/30 → 92/75/55) sans lien avec une prévision | `src/lib/weather.ts:200-226` | S-05 |
| **P1-05** | P1 | Fan chart non calibré : bande historique `±σ` constante, élargissement arbitraire `+0,35 σ` par pas (jusqu'à ×9,4) | `src/lib/weather.ts:247,323-324,345` | S-06 |
| **P1-06** | P1 | Anomalies : z-score global ignorant la saisonnalité, tronqué aux 6 premières, seuils arbitraires | `src/lib/weather.ts:390-442` | S-07 |
| **P1-07** | P1 | Dates/fuseaux : parsing `new Date()` sur chaînes locales/date-only, défauts via `toISOString()`, fuseau ville ignoré | `WeatherDashboard.tsx:256-261,944-947`, `weather.ts:115-133,245-252` | S-09 |
| **P1-08** | P1 | Erreurs silencieuses : `res.ok` jamais testé, payload d'erreur Open-Meteo stocké comme données, dashboard vide | `WeatherDashboard.tsx:375-402` | F-06 |
| **P1-09** | P1 | Séquelles de scaffold : README générique, guide « Météo Madagascar », Caddyfile, Prisma User/Post inutilisé, 20 deps inutilisées | `README.md`, `DEPLOYMENT_GUIDE.md`, `prisma/schema.prisma`, `package.json` | A-07, A-08 |
| **P1-10** | P1 | Aucun test, aucune CI, aucune licence ; protection de branche non vérifiable | dépôt | Q-06 |
| **P1-11** | P1 | Landing : CTA « Commencer l'analyse » non cliquable + promesses surévaluées (« modèles probabilistes multi-sources ») | `LandingExperience.tsx:161-168` | F-04, U-04 |
| **P2-01** | P2 | Aucun cache HTTP sur les 3 routes proxys → 3 appels Open-Meteo par analyse | `api/weather/**/route.ts` | A-04 |
| **P2-02** | P2 | Aucun rate limiting sur les routes publiques | `src/app/api/**` | Q-04 |
| **P2-03** | P2 | 1,84 Mo de JSON pour 5 ans envoyés au client ; calculs stats côté navigateur ; pas de plafond de période | `WeatherDashboard.tsx:383-402`, `weather.ts` | A-05 |
| **P2-04** | P2 | XSS théorique dans le rapport HTML (`city`, `country` non échappés) | `src/lib/report.ts:47,160` | Q-05 |
| **P2-05** | P2 | Accessibilité : labels non associés, boutons-icônes sans `aria-label`, pas d'`aria-pressed`, aucun équivalent tabulaire du graphe, 2 `<h1>` | `WeatherDashboard.tsx`, `LandingExperience.tsx`, `PinnedHeadline.tsx` | U-05 |
| **P2-06** | P2 | Lenis global sans `data-lenis-prevent` sur les zones scrollables internes (tables, sidebar) — à confirmer | `WeatherDashboard.tsx:450,1014,1056` | U-06 |
| **P2-07** | P2 | `prefers-reduced-motion` ignoré par les animations framer-motion du hero de landing | `LandingExperience.tsx:8-21` | U-07 |
| **P2-08** | P2 | Bugs fonctionnels : `isToday` sur J+1 ; « Rafale la plus élevée » = vent moyen max ; pays = code pays ; « stable » sans test de tendance ; libellé moyenne mobile ≠ code | `WeatherDashboard.tsx:947,761,397`, `weather.ts:184-191,472` | S-10, F-07 |
| **P2-09** | P2 | 25 vulnérabilités npm (2 critiques : `next`, `cross-spawn` ; 12 hautes) | `package-lock.json` | Q-07 |
| **P2-10** | P2 | Deux lockfiles (`bun.lock` + `package-lock.json`) ; scripts `tee`/`cp` cassés sous Windows | `package.json:6-8` | A-09 |
| **P2-11** | P2 | Landing 3D : chunk ~538 KB, `EffectComposer multisampling=4`, Bloom + ContactShadows + Sparkles, `useFrame` permanent | `HeroScene.tsx` | U-08 |
| **P2-12** | P2 | SEO : pas de `sitemap.xml`, pas de manifest, pas d'OpenGraph/Twitter, `robots.txt` par défaut | `src/app/layout.tsx` | U-09 |
| **P2-13** | P2 | `next lint` déprécié, 1 warning `use-toast.ts`, pas de Prettier | `package.json:9`, `use-toast.ts` | Q-08 |
| **P2-14** | P2 | Identité incohérente : `nextjs_tailwind_shadcn_ts`, « Data Science », « Météo Madagascar » | `package.json:2`, `layout.tsx:18`, `DEPLOYMENT_GUIDE.md` | F-08 |
| **P3-01** | P3 | Vraie prévision : climatologie saisonnière, ARIMA/ETS, régression quantile, conformal prediction, backtesting | — | S-12 |
| **P3-02** | P3 | Persistance serveur (comptes, favoris, rapports), partage par URL | — | F-09 |
| **P3-03** | P3 | Export PDF, unités impériales, i18n | — | F-09 |
| **P3-04** | P3 | Observabilité (Sentry, analytics), Lighthouse CI, tests E2E | — | Q-09 |
| **P3-05** | P3 | Scène 3D data-driven (température → couleur/rotation) ou fallback allégé | `HeroScene.tsx` | U-10 |

---

## 4. Sécurité et qualité — synthèse

Détail et preuves : voir `PLAN_OPTIMISATION_METEO.md` (backlog) et `ARCHITECTURE_METEO.md` (A-02, A-03).

- **Aucun secret** dans le dépôt (pas de `.env*` suivi, pas de clé en dur, `.gitignore` correct).
- **Entrées API non validées** : `latitude=abc` → `HTTP 200 {"error":true,"reason":"Invalid value: …"}` (vérifié en ligne). Les routes propagent aveuglément le statut upstream.
- **Injection de paramètres upstream** : `?...&longitude=2.35%26hourly=foo%26timezone=UTC` → l'URL construite par concaténation casse et Open-Meteo répond `Invalid value … foo`. Pas de SSRF (hôte fixe), mais contournement des paramètres prévus.
- **XSS théorique** : le rapport téléchargé est construit par template string avec `weatherData.city` non échappé. Le nom provient d'Open-Meteo (source fiable en pratique) → P2, à corriger par `escapeHtml`.
- **En-têtes** : HSTS présent (Vercel) ; pas de CSP, X-Frame-Options, Permissions-Policy. `X-Powered-By` non exposé.
- **npm audit** : 25 vulnérabilités (2 critiques, 12 hautes, 11 modérées) ; `next@15.3.8` signalé critique, `cross-spawn`, `sharp`, `zod`, `prisma`, `@prisma/config` hautes.
- **Qualité** : TypeScript strict désactivé au build ; ESLint passée en mode « tout off » ; 0 test ; 0 CI ; aucune licence sur le dépôt.

### Registre sécurité & qualité (Q-xx)

| ID | P | Problème | Preuve | Correctif | Critère d'acceptation |
|---|---|---|---|---|---|
| **Q-01** | P1 | Entrées API non validées ; erreurs upstream en HTTP 200 | `latitude=abc` → 200 (vérifié) ; dates invalides → 200 | zod + propagation des statuts (T1.1) | 400/502 conformes |
| **Q-02** | P1 | Injection de paramètres upstream | `%26hourly=foo` accepté (vérifié) | `URLSearchParams` (T1.1) | valeur avec `&` inoffensive |
| **Q-03** | P1 | TS/ESLint désactivés au build, 25 règles off, `noImplicitAny: false` | `next.config.ts`, `eslint.config.mjs`, `tsconfig.json` | Réactiver (T1.5) | build bloque sur erreur |
| **Q-04** | P2 | Aucun rate limiting ni timeout upstream | routes API | T1.2 | 429 au-delà du seuil ; 504 sous 10 s |
| **Q-05** | P2 | XSS théorique dans le rapport (`city`, `country` non échappés) | `report.ts:47,160` | `escapeHtml` + test | entrée `<script>` inerte dans le rapport |
| **Q-06** | P1 | 0 test, 0 CI, aucune licence, protection de branche non vérifiable (401) | scan + API GitHub | T2.1, T2.2, ajout LICENSE | CI verte, licence MIT |
| **Q-07** | P2 | 25 vulnérabilités npm (2 critiques, 12 hautes) | `npm audit --json` | Upgrade Next + `npm audit fix` (T1.6) | 0 critique, 0 haute |
| **Q-08** | P2 | `next lint` déprécié ; 1 warning `use-toast.ts` ; pas de Prettier | `npm run lint` | Migrer vers ESLint CLI + Prettier | lint 0 warning |
| **Q-09** | P3 | Pas d'observabilité (erreurs, analytics, Lighthouse CI) | — | T3.4 | Sentry + budget perf CI |

---

## 5. UX/UI — synthèse

- **Landing** : très bonne première impression, hiérarchie typographique `clamp()` forte, dark mode premium, glassmorphism, scroll piné 400vh. Défauts : CTA final inerte, `pointer-events-none` sur la scène 3D (volontaire), deux `<h1>` (hero + pin), hero framer-motion sans `reduced-motion`, promesses produit surévaluées.
- **Parcours** : landing → dashboard nécessite de scroller ~5 écrans puis de saisir une ville et de cliquer « Générer l'analyse » (aucun préchargement). Le CTA ne mène nulle part.
- **Dashboard** : lisible, responsive, cartes KPI, fan chart, carte Leaflet, tableau 48 h / 10 j, favoris. Défauts : `alert()` pour les erreurs, états d'erreur absents, libellés inexacts, accessibilité incomplète.
- **3D** : architecture performante sur le papier (lazy, unmount hors viewport, dpr plafonné) ; chunk de 538 KB et post-processing coûteux → à mesurer sur mobile.

### Registre UX/UI (U-xx)

| ID | P | Problème | Fichier | Correctif | Critère d'acceptation |
|---|---|---|---|---|---|
| **U-01** | P1 | CTA « Commencer l'analyse » inerte | `LandingExperience.tsx:161-168` | Ancre `#dashboard` (T1.7) | clic → dashboard |
| **U-02** | P2 | Aucun préchargement, état vide après ~5 écrans de landing | `WeatherDashboard.tsx:250-270` | Précharger une ville par défaut (F-13) | données visibles sans clic |
| **U-03** | P1 | `alert()` et erreurs silencieuses | `WeatherDashboard.tsx:367,406` | États d'erreur UI (T1.3) | message inline + retry |
| **U-04** | P1 | Promesses surévaluées (probabiliste, multi-sources, fan chart de confiance) | `LandingExperience.tsx:22-40` | Réécrire (T0.2) | aucun terme non étayé |
| **U-05** | P2 | Accessibilité incomplète (labels, aria, aria-pressed, graphe, 2 `<h1>`) | voir T2.3 | T2.3 | Lighthouse a11y ≥ 95 |
| **U-06** | P2 | Lenis global sans `data-lenis-prevent` sur zones scrollables | `WeatherDashboard.tsx:450,1014,1056` | T2.4 | scroll table OK à la molette |
| **U-07** | P2 | `prefers-reduced-motion` ignoré par le hero framer-motion | `LandingExperience.tsx:8-21` | `useReducedMotion()` | aucune animation si reduce |
| **U-08** | P2 | 3D : chunk 538 KB, `multisampling=4`, Bloom + ContactShadows + Sparkles permanents | `HeroScene.tsx` | T2.5 + mesure Lighthouse | Perf mobile ≥ 85, FPS ≥ 50 |
| **U-09** | P2 | Pas de sitemap, manifest, OG/Twitter ; `robots.txt` par défaut | `layout.tsx`, `public/robots.txt` | T2.6 | `/sitemap.xml` 200, carte sociale OK |
| **U-10** | P3 | Scène 3D décorative non reliée aux données | `HeroScene.tsx` | T3.5 | la 3D réagit aux données ou fallback |

---

## 6. Recommandation finale

### Ce qu'il faut **conserver**
- La **landing immersive** et son architecture (`scroll/`, `scenes/`, `gsap.ts`, `scrollStore.ts`) : c'est le meilleur atout portfolio.
- Le **dashboard** dans sa structure UI (sidebar, KPI, chart, carte, tableaux).
- Les **fonctions statistiques pures** de `src/lib/weather.ts` (à corriger, pas à jeter).
- Le choix **Open-Meteo** (gratuit, sans clé, fiable).

### Ce qu'il faut **simplifier**
- Supprimer tout le **scaffold Z.ai** (Prisma/User/Post, `db.ts`, 20 dépendances inutilisées, `examples/`, `Caddyfile`, `mini-services/`, `DEPLOYMENT_GUIDE.md`, README générique, lockfile en double).
- Remplacer le **« moteur d'analyse »** par une formulation honnête : statistiques descriptives + prévisions Open-Meteo, sans indice de confiance inventé.

### Ce qu'il faut **refactoriser**
- `src/lib/report.ts` : retirer toutes les affirmations fictives, échapper le HTML, supprimer « Inférence bayésienne », « Validation croisée », « Corrélation spatiale ».
- `src/lib/weather.ts` : renommer « intervalle de confiance » en « plage ±σ observée » ou implémenter une vraie bande calibrée ; recalculer l'« indice de confiance » pour qu'il reflète réellement la dispersion des prévisions (ou le supprimer).
- Routes API : validation zod (lat ∈ [-90,90], lon ∈ [-180,180], dates ISO, plage max), encodage via `URLSearchParams`, propagation correcte des statuts, cache (`next: { revalidate }`).
- `WeatherDashboard.tsx` : vérification des `res.ok`, états d'erreur, `isToday`, libellés, accessibilité.
- `next.config.ts` / `eslint.config.mjs` / `tsconfig.json` : réactiver les garde-fous.
- Ajouter **tests unitaires** (Vitest) sur `weather.ts` + tests d'intégration API + **CI GitHub Actions**.
- Réparer `Dockerfile` + `.dockerignore`, ou le supprimer s'il n'est pas utilisé.

### Ce qu'il faut **reconstruire**
- La **couche « Data Science » narrative** : soit l'assumer comme descriptive (et le dire), soit construire une vraie brique prédictive évaluée (climatologie saisonnière + intervalles quantiles + backtest MAE/RMSE et couverture). Sans cela, le titre « Data Sense Pro — Data Science » n'est pas soutenable en entretien.
- Le **parcours landing → dashboard** : ancre réelle, préchargement d'une ville par défaut, ou dashboard directement accessible.

### Verdict
**Conserver la vitrine, refactoriser le cœur, reconstruire le discours scientifique, supprimer le scaffold.**
Après les P0 et P1 (estimés à 3–5 jours de travail ciblé), Data Sense Pro devient un projet portfolio solide en tant que **Product Engineer** démontrant : architecture front avancée (3D/scroll), intégration API tierce, visualisation de données et honnêteté technique. En l'état, il donne une impression de « façade impressionnante, fond fragile » — exactement ce qu'un recruteur technique testera en premier.

---

## 7. Feuille de route synthétique

| Phase | Contenu | Effort indicatif |
|---|---|---|
| **Sprint 0 — Crédibilité (P0)** | Réécrire le rapport sans méthodes fictives ; reformuler l'indice de confiance & le fan chart ; réparer/supprimer le Dockerfile ; README honnête | 1–1,5 j |
| **Sprint 1 — Robustesse (P1)** | Validation zod + cache + statuts API ; gestion d'erreurs UI ; fix dates/fuseaux ; réactiver TS/ESLint ; nettoyer scaffold & deps | 2–3 j |
| **Sprint 2 — Qualité (P1/P2)** | Vitest sur `weather.ts`, tests API, CI GitHub Actions, accessibilité, CTA landing, SEO | 2 j |
| **Sprint 3 — Produit (P2/P3)** | Vraie prévision backtestée, persistance, export PDF, perf mobile mesurée (Lighthouse) | 3–5 j |

Détail opérationnel, critères d'acceptation et ordre d'exécution : voir `docs/PLAN_OPTIMISATION_METEO.md`.
