# Météo Orpin

Poste d'analyse météorologique professionnel : une application de travail en thème sombre (bleu nuit / anthracite) pour explorer des séries météorologiques, visualiser des prévisions, cartographier une localisation, suivre des écarts statistiques et exporter des rapports.

Les données proviennent de l'API publique **Open-Meteo** (sans clé) : l'application calcule des **statistiques descriptives** sur l'historique (archive ERA5 / ERA5-Land) et affiche les **prévisions à 10 jours** fournies par Open-Meteo, sans transformation.

> **Ce que le projet ne fait pas** : aucun modèle prédictif propre, aucun apprentissage automatique, aucun intervalle de confiance, aucune « inférence bayésienne », aucune validation croisée, aucune corrélation spatiale. Les prévisions affichées sont celles d'Open-Meteo.

## Interface

- **Navigation latérale** (10 rubriques) : Vue d'ensemble, Analyse météorologique, Prévisions, Modèles & évaluation, Qualité de l'air, Historique climatique, Cartographie, Anomalies, Rapports, Paramètres — barre d'onglets défilante sur mobile.
- **Barre supérieure** : localisation analysée et coordonnées, recherche de ville, période d'analyse, source des données, heure de dernière actualisation, état des données (à jour / périmées après 2 h / erreur).
- **Vue d'ensemble** : température actuelle et ressentie, humidité, pression (niveau mer), vent à 10 m (direction, rafales), précipitations, indice UV, visibilité — chaque tuile affiche valeur, unité et contexte ; une donnée absente affiche « — » et « Non disponible ». Synthèse statistique de la période, références de localisation, signaux et qualité.
- **Analyse météorologique** : un graphique par variable (température, précipitations, humidité, vent), plages 24 h / 7 j / 30 j / 90 j / tout, comparaison à la période précédente, valeurs au survol, légendes, unités, tableau accessible sous chaque graphique, tendance linéaire et moyenne mobile optionnelles.
- **Prévisions** : distinction explicite observations / conditions actuelles / prévisions API, courbes min-max et précipitations, tableau quotidien 10 jours, tableau horaire 48 h, source et horizon affichés (`best_match` Open-Meteo, combinaison DWD ICON, NOAA GFS, ECMWF IFS et modèles régionaux).
- **Modèles & évaluation** : comparaison de 4 modèles Open-Meteo (ECMWF IFS, DWD ICON, NOAA GFS, Météo-France ARPEGE/AROME) sur 4 jours — température, précipitations, vent — avec divergence inter-modèles par jour (min, max, écart), métadonnées (résolution, horizon, mise à jour) et valeurs manquantes signalées. Évaluation des prévisions passées (Previous Runs API : J+1, J+2, J+3) contre la réanalyse ERA5 : n, biais, MAE, RMSE par modèle et par échéance — référence explicitement présentée comme une réanalyse, pas une observation de station — avec export CSV des métriques. **Dispersion d'ensemble** : 50 membres ECMWF IFS fournis par l'Open-Meteo Ensemble API, bande p10–p90 et médiane p50 (quantiles empiriques, ni probabilité calibrée ni modèle Météo Orpin ; aucun quantile publié sous 5 membres valides).
- **Qualité de l'air** : indices EAQI (européen) et US AQI, PM2.5, PM10, ozone, NO₂, SO₂, CO fournis tels quels par l'API Open-Meteo Air Quality (CAMS Europe / global) ; conditions actuelles, prévision horaire EAQI et particules sur 4 jours, tableau horaire, source, licence et limites (données indicatives, sans valeur réglementaire ni avis médical).
- **Historique climatique** : agrégation mensuelle (moyenne, min, max, cumul de pluie, humidité, vent max), graphiques et tableau, signalement des mois partiels.
- **Cartographie** : carte sombre Leaflet (projection Web Mercator) sur fond tuilé Esri World Dark Gray Canvas — base + libellés, données OpenStreetMap — avec zoom et déplacement, coordonnées, fuseau, élévation, contexte météorologique. Les tuiles CARTO historiques ne sont plus utilisées : elles affichent désormais le filigrane « API KEY REQUIRED » sans clé.
- **Anomalies & qualité** : encart « Alertes météorologiques officielles — NWS (NOAA) » (États-Unis uniquement : alertes actives reproduites telles quelles, ou mention explicite « Hors couverture » hors États-Unis ; distinct des écarts σ), tableau des écarts (variable, valeur observée, moyenne, seuil k·σ, écart, priorité, type), méthode et limites explicités, avertissement « anomalie statistique ≠ alerte officielle », contrôle de complétude des séries.
- **Rapports** : méthodologie réellement appliquée, ce que l'application ne fait pas, données utilisées, export du rapport HTML et export CSV des données journalières.
- **Paramètres** : préférences d'affichage (plage par défaut, prévision/tendance/moyenne mobile, tableaux dépliés), gestion des données locales, source.

## Stack

| Domaine | Technos |
|---|---|
| Framework | Next.js 16 (App Router), React 19, TypeScript 5 |
| Styles | Tailwind CSS v4, primitives shadcn/ui, thème sombre unique |
| Visualisation | Recharts (graphiques), Leaflet + react-leaflet (carte) |
| Icônes | lucide-react (icônes linéaires uniquement, aucun emoji) |
| Validation | zod (schémas des routes API) |
| Données | Open-Meteo : archive, forecast, previous-runs, ensemble, air-quality, geocoding (sans clé) ; NWS (NOAA) : alertes officielles États-Unis (sans clé) |
| Qualité | Vitest, ESLint 9, GitHub Actions |

## Démarrage

```bash
npm ci
npm run dev        # http://localhost:3000
```

```bash
npm run build      # build production + copie des assets dans .next/standalone
npm start          # serveur standalone sur http://localhost:3000
npm run typecheck  # tsc --noEmit
npm run lint       # ESLint 9 (config Next 16)
npm test           # Vitest : statistiques, séries, dates, rapport, schémas, rate limit, routes API
```

Docker : `docker build -t meteo-orpin . && docker run -p 3000:3000 meteo-orpin`. Voir `DEPLOYMENT_GUIDE.md`.

## Architecture

```
src/
├─ app/
│  ├─ page.tsx                    <MeteoApp/>
│  ├─ layout.tsx                  métadonnées, polices Geist, thème sombre
│  ├─ robots.ts / sitemap.ts / manifest.ts / opengraph-image.tsx
│  └─ api/weather/                proxys : geocoding, historical, forecast, models, verification, air-quality, ensemble, alerts
├─ components/
│  ├─ app/
│  │  ├─ MeteoApp.tsx             espace de travail : état, analyse, comparaison, préférences
│  │  ├─ Sidebar.tsx / TopBar.tsx navigation et barre supérieure
│  │  ├─ ui.tsx                   primitives (Panel, Tag, KeyValue, ViewHeader…)
│  │  ├─ charts/                  SeriesChart, ForecastCharts, ModelsChart, EnsembleChart, AirQualityChart
│  │  └─ views/                   Overview, Analysis, Forecast, Models, AirQuality, History, Map, Anomalies, Reports, Settings
│  └─ weather/LocationMap.tsx     carte Leaflet (fond sombre Esri Dark Gray, tuiles configurées dans lib/mapTiles.ts)
├─ hooks/
│  ├─ useWeatherAnalysis.ts       validation client, états, annulation logique, lastUpdated, provenance
│  └─ use-mobile.ts
└─ lib/
   ├─ weather.ts                  types Open-Meteo + statistiques pures (moyenne, σ, variance, médiane, tendance indexée OLS + R², moyenne mobile, anomalies)
   ├─ analysis.ts                 séries de graphiques, tendances, agrégation mensuelle, qualité, période précédente, CSV (avec provenance)
   ├─ report.ts                   génération du rapport HTML (échappement HTML, provenance, limites)
   ├─ providers/                  connecteurs Open-Meteo, normalisation, comparaison multi-modèles, évaluation (MAE/RMSE/biais)
   ├─ schemas.ts / upstream.ts / rateLimit.ts / dates.ts
   └─ site.ts
```

Flux d'une analyse : `TopBar` (ville + période) → `useWeatherAnalysis` → `/api/weather/geocoding` → `/api/weather/historical` → `/api/weather/forecast` → calculs `useMemo` (`weather.ts`, `analysis.ts`) → vues.
Flux multi-modèles : vue `Models` → `/api/weather/models` (4 modèles, 4 jours), `/api/weather/verification` (Previous Runs J+1..J+3 + archive ERA5, 7 jours) et `/api/weather/ensemble` (membres ECMWF IFS, p10/p50/p90) → `compare.ts` / `evaluation.ts` / `ensemble.ts`.
Flux qualité de l'air : vue `AirQuality` → `/api/weather/air-quality` (Open-Meteo Air Quality / CAMS, 4 jours). Flux alertes : vue `Anomalies` → `/api/weather/alerts` (NWS, États-Unis uniquement).

## API

| Route | Validation | Cache | Erreurs |
|---|---|---|---|
| `GET /api/weather/geocoding?name=` | zod (1–100 car.) | 24 h | 400 / 404 / 502 / 504 |
| `GET /api/weather/historical?latitude&longitude&start_date&end_date` | zod (lat/lon bornés, dates réelles, `start ≤ end ≤ today+1`, plage ≤ 5 ans, archive ≥ 1940) | 1 h | 400 / 502 / 504 |
| `GET /api/weather/forecast?latitude&longitude` | zod (lat/lon bornés) | 10 min | 400 / 502 / 504 |
| `GET /api/weather/models?latitude&longitude&models=&forecast_days=` | zod (lat/lon, horizon 1–4 j, modèles de la liste blanche) | 30 min | 400 / 429 / 502 / 504 |
| `GET /api/weather/verification?latitude&longitude&models=` | zod (lat/lon, modèles de la liste blanche) | 3 h | 400 / 429 / 502 / 504 |
| `GET /api/weather/air-quality?latitude&longitude` | zod (lat/lon bornés) | 30 min | 400 / 429 / 502 / 504 |
| `GET /api/weather/ensemble?latitude&longitude` | zod (lat/lon bornés) | 30 min | 400 / 429 / 502 / 504 |
| `GET /api/weather/alerts?latitude&longitude` | zod (lat/lon bornés) | 5 min | 400 / 429 / 502 / 504 (hors couverture NWS : 200 `available: false`) |
| `GET /api` | — | — | healthcheck |

Rate limiting en mémoire (best-effort, par instance) : 60 req/min (forecast, géocodage), 30 req/min (historique, modèles, qualité de l'air, ensemble, alertes), 20 req/min (vérification) → `429`.

Couche fournisseurs (`src/lib/providers/`) :
- `open-meteo.ts` : connecteurs et schémas Zod des réponses (forecast, archive, géocodage, multi-modèles, previous-runs, référence ERA5).
- `open-meteo-models.ts` : catalogue des 4 modèles comparés (fournisseur, résolution, horizon, mise à jour) et métadonnées de licence/attribution.
- `evaluation.ts` : MAE, RMSE, biais (paires prévision/référence alignées par horodatage, valeurs manquantes ignorées).
- `compare.ts` : séries multi-modèles alignées, divergence inter-modèles par jour.
- `ensemble.ts` : membres ECMWF IFS (Open-Meteo Ensemble API), quantiles empiriques p10/p50/p90 (interpolation linéaire, seuil minimal de 5 membres valides).
- `air-quality.ts` + `air-quality-scale.ts` : indices et polluants (Open-Meteo Air Quality / CAMS) et barème EAQI indicatif du fournisseur.
- `nws.ts` : alertes officielles actives du NWS (États-Unis uniquement), GeoJSON normalisé et trié par sévérité.
- `types.ts` : structures normalisées (séries `number | null`, unités °C, mm, km/h, heures locales Open-Meteo).

`fetchOpenMeteo` (`src/lib/upstream.ts`) : timeout 8 s, une nouvelle tentative sur erreur réseau/timeout/5xx, validation Zod de la charge utile (réponse 200 malformée → 502 « Réponse du service météo invalide »), cache Next.js.

Le forecast demande à Open-Meteo : température, humidité, ressenti, code WMO, vent (vitesse, direction, rafales), précipitations, pression, couverture nuageuse, UV, visibilité.
La vérification appelle la Previous Runs API (valeurs `*_previous_day{1,2,3}`) puis l'archive ERA5 sur la même plage locale de 7 jours ; la divergence entre modèles et l'évaluation sont deux choses distinctes (une divergence n'est pas une erreur avérée, aucun classement de modèles n'est établi).

## Qualité

- `npm run typecheck` (`tsc --noEmit`) : 0 erreur ; erreurs TypeScript bloquantes au build
- `npm run lint` (ESLint 9 + config Next 16) : 0 erreur, 0 warning
- `npm test` (Vitest) : 124 tests (12 fichiers) — logique météo, analyse, séries, dates/fuseaux, rapport HTML, schémas zod, rate limit, connecteurs et normalisation multi-modèles, métriques d'évaluation (MAE/RMSE/biais), qualité de l'air (barème EAQI), ensemble (quantiles, seuil minimal), alertes NWS (tri, hors couverture), fond de carte (tuiles Esri Dark Gray), routes API (dont `/models`, `/verification`, `/air-quality`, `/ensemble`, `/alerts`, réponses invalides, nouvelle tentative, borne UTC de l'archive historique)
- `npm run build` : OK ; `npm audit` : 0 vulnérabilité
- CI GitHub Actions (`.github/workflows/ci.yml`) : install → typecheck → lint → test → build sur `push` / `pull_request`

## Limites connues

- Les statistiques sont **descriptives** : la tendance linéaire dépend de la fenêtre choisie et n'est pas désaisonnalisée ; les écarts σ ne tiennent pas compte de la saisonnalité.
- Les prévisions par défaut sont celles d'Open-Meteo (`best_match`) ; la vue Modèles & évaluation compare 4 modèles et mesure les erreurs passées **contre la réanalyse ERA5** (pas une observation de station) sur 7 jours — échantillon indicatif, aucun classement de modèles.
- Aucune incertitude n'est calculée par l'application (ni probabilité calibrée, ni bande sur les prévisions) : la dispersion d'ensemble affichée est celle des membres fournis par Open-Meteo (quantiles empiriques p10/p50/p90), pas une prévision produite par Météo Orpin.
- Qualité de l'air : indices et polluants fournis par Open-Meteo Air Quality (CAMS) — données indicatives, sans valeur réglementaire ni avis médical ; barème EAQI indicatif du fournisseur.
- Alertes officielles : NWS (NOAA) uniquement, couverture **États-Unis** ; hors couverture, aucune alerte n'est affichée et la raison est explicite.
- Les prévisions « ensemble » et la qualité de l'air reposent sur l'offre gratuite non commerciale d'Open-Meteo (mêmes quotas) ; usage commercial = plan payant (à revérifier pour ces API).
- L'historique provient d'une réanalyse (grille ~9–25 km), pas de stations locales.
- Offre Open-Meteo gratuite : usage non commercial, quotas 600/min · 5 000/h · 10 000/j ; l'usage commercial nécessite un plan payant. Données CC BY 4.0 (attribution Open-Meteo et fournisseurs de modèles).
- Le rate limiting est en mémoire : pour une garantie distribuée, brancher Upstash Redis ou Vercel Firewall.
- Préférences et analyses récentes restent dans le `localStorage` du navigateur ; pas de comptes ni de synchronisation.
- Fond de carte : tuiles publiques Esri World Dark Gray Canvas sans clé (attribution Esri, HERE, Garmin, OpenStreetMap) ; les conditions d'utilisation Esri pour un usage à fort trafic n'ont pas été auditées — à vérifier avant un usage commercial.
- Les scores Lighthouse ne sont pas encore documentés dans le dépôt.

## Documentation

- `docs/AUDIT_GLOBAL_METEO.md` — audit technique et produit (état au commit `ffbfb22`, avant les corrections)
- `docs/AUDIT_BESOINS_FONCTIONNELS.md` — besoins, cas d'usage, écarts
- `docs/ARCHITECTURE_METEO.md` — architecture et responsabilités
- `docs/ANALYSE_FIABILITE_STATISTIQUE.md` — fiabilité des calculs
- `docs/PLAN_OPTIMISATION_METEO.md` — backlog priorisé P0 → P3
- `docs/AUDIT_API_FIRST_2026-12-28.md` — audit API-first (constats P0–P3)
- `docs/API_INVENTORY.md` — inventaire des API retenues / rejetées (vérifié le 28/12/2026)
- `docs/ARCHITECTURE_API_FIRST.md` — architecture API-first, routes, caches, limites
- `docs/RAPPORT_FINAL_API_FIRST.md` — rapport final de l'évolution API-first
- `docs/RAPPORT_P3_2026-12-28.md` — itération P3 : qualité de l'air, ensemble, alertes officielles

## Licence

MIT (voir `LICENSE`).
