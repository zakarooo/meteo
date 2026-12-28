# Architecture API-first — Météo Orpin

> État : `main` après fusion de `feat/api-first-multi-source` (28/12/2026) et
> itération P3 `feat/p3-air-ensemble-alerts` (29/12/2026 : qualité de l'air,
> ensemble, alertes NWS). Remplace l'organisation « un seul fournisseur, une
> seule série » décrite dans `ARCHITECTURE_METEO.md` (document historique,
> avant refonte).

## 1. Principe

**Les prévisions et les données météorologiques viennent des modèles
spécialisés, via API. Météo Orpin ne produit aucun modèle prédictif.** Le code
local se limite à : normalisation des unités/dates, statistiques descriptives,
contrôles de cohérence, comparaison de sorties de modèles et calcul de
métriques d'erreur (MAE, RMSE, biais) contre une référence explicite.

```mermaid
flowchart TB
  subgraph PRES["D. Présentation — Next.js 16 / React 19"]
    V1["Vue d'ensemble · Analyse · Prévisions · Qualité de l'air · Historique · Carte · Anomalies (+ alertes NWS) · Rapports · Paramètres"]
    V2["Modèles & évaluation (ModelsView, chargée à la demande : comparaison, évaluation, ensemble)"]
    V3["Qualité de l'air (AirQualityView, chargée à la demande)"]
  end

  subgraph NORM["B. Normalisation & C. Comparaison — src/lib/providers (pur, testé)"]
    N1["open-meteo-models.ts — catalogue des modèles, licence, attribution"]
    N2["open-meteo.ts — URLs, schémas Zod, parsing → séries number|null (°C, mm, km/h, heures locales)"]
    N3["compare.ts — séries multi-modèles alignées, divergence par jour (min/max/écart)"]
    N4["evaluation.ts — MAE, RMSE, biais (paires prévision/référence alignées par horodatage)"]
    N5["ensemble.ts — membres ECMWF IFS → quantiles empiriques p10/p50/p90"]
    N6["air-quality.ts + air-quality-scale.ts — indices EAQI/US AQI, polluants, barème fournisseur"]
    N7["nws.ts — alertes officielles NWS (US) normalisées et triées par sévérité"]
  end

  subgraph API["Routes serveur — src/app/api/weather/*"]
    R0["geocoding · historical · forecast (best_match) — validées Zod, cache, rate limit"]
    R1["/api/weather/models — multi-modèles (4 j)"]
    R2["/api/weather/verification — previous runs J+1..J+3 vs ERA5 (7 j)"]
    R3["/api/weather/air-quality · /api/weather/ensemble · /api/weather/alerts"]
  end

  subgraph UP["src/lib/upstream.ts — fetchOpenMeteo"]
    U1["timeout 8 s · 1 nouvelle tentative (réseau/timeout/5xx) · validation Zod · cache Next.js · erreurs 502/504"]
  end

  subgraph EXT["A. Fournisseurs — Open-Meteo (sans clé, offre gratuite non commerciale)"]
    E1["api.open-meteo.com/v1/forecast (best_match + models=)"]
    E2["previous-runs-api.open-meteo.com/v1/forecast (_previous_day1..7)"]
    E3["archive-api.open-meteo.com/v1/archive (réanalyse ERA5/ERA5-Land)"]
    E4["geocoding-api.open-meteo.com/v1/search"]
    E5["air-quality-api.open-meteo.com/v1/air-quality (CAMS)"]
    E6["ensemble-api.open-meteo.com/v1/ensemble (models=ecmwf_ifs025)"]
    E7["api.weather.gov/alerts/active (NWS — États-Unis uniquement)"]
  end

  V1 --> R0
  V2 --> R1
  V2 --> R2
  V2 --> R3
  V3 --> R3
  R0 --> U1
  R1 --> U1
  R2 --> U1
  R3 --> U1
  U1 --> E1
  U1 --> E2
  U1 --> E3
  U1 --> E4
  U1 --> E5
  U1 --> E6
  R3 --> E7
  R1 --> N2
  R2 --> N2
  N2 --> N3
  N2 --> N4
  N3 --> V2
  N4 --> V2
  N1 --> V2
  N1 --> R1
  N1 --> R2
  R3 --> N5
  R3 --> N6
  R3 --> N7
  N5 --> V2
  N6 --> V3
  N7 --> V1
```

## 2. Couche A — Fournisseurs (connecteurs indépendants)

| Fichier | Rôle | Dépendances |
|---|---|---|
| `src/lib/providers/open-meteo-models.ts` | Catalogue des 4 modèles comparés (id, libellé, fournisseur, résolution, horizon, fréquence, couleur) + métadonnées Open-Meteo (licence, attribution, quotas). Partagé serveur/client. | aucune |
| `src/lib/providers/open-meteo.ts` | Construit les URL (`URL` + `URLSearchParams`, jamais de concaténation), définit les schémas Zod de réponse, normalise en séries `number \| null`. Fonctions : `buildMultiModelForecastUrl`, `parseMultiModelPayload`, `buildPreviousRunsUrl`, `parsePreviousRunsPayload`, `buildArchiveReferenceUrl`, `parseArchiveReferencePayload`, `parseWithSchema`, `toNullableSeries`. | `zod` |
| `src/lib/providers/air-quality.ts` + `air-quality-scale.ts` | URL, schéma Zod tolérant, normalisation des indices EAQI / US AQI et polluants (µg/m³) ; barème EAQI indicatif (0–20 bon … > 100 extrêmement mauvais). | `zod`, `open-meteo.ts` |
| `src/lib/providers/ensemble.ts` | URL (`models=ecmwf_ifs025`), parsing des clés `temperature_2m_memberNN` (contrôle ignoré), quantile empirique (interpolation linéaire) et `computeEnsembleRows` (p10/p50/p90, seuil minimal 5 membres valides). | `zod`, `open-meteo.ts`, `open-meteo-models.ts` |
| `src/lib/providers/nws.ts` | URL `alerts/active?point=lat,lon`, en-tête `User-Agent` descriptif (`NWS_USER_AGENT` optionnel, sans secret), schéma Zod GeoJSON, normalisation et tri par sévérité. | `zod` |
| `src/lib/upstream.ts` | `fetchOpenMeteo<T>(url, revalidate, parse?)` : timeout 8 s, une nouvelle tentative à 300 ms (réseau, timeout, 5xx), rejet des réponses 200 malformées (502 « Réponse du service météo invalide »), cache Next.js, `jsonWithCache`. | `next/server` |

Un connecteur par fournisseur : les autres fournisseurs (Meteostat, NWS,
OpenAQ…) ne sont pas importés dans le domaine ; ils pourraient être ajoutés
comme modules indépendants sans modifier `evaluation.ts` ni les vues, à
condition de produire les mêmes structures normalisées.

## 3. Couche B — Normalisation

- **Unités demandées explicitement** à Open-Meteo : `temperature_unit=celsius`,
  `wind_speed_unit=kmh`, `precipitation_unit=mm` (température °C, pluie mm,
  vent km/h).
- **Temps** : `timezone=auto` → heures locales de la localisation, chaînes
  sans offset (`2026-12-22T00:00`) ; aucun `new Date()` sur ces chaînes côté
  affichage (formatage « wall-clock », `src/lib/dates.ts`).
- **Séries** : chaque valeur absente, non numérique ou non finie devient
  `null` (`toNullableSeries`) ; jamais remplacée par 0 ou interpolée dans les
  comparaisons.
- **Modèles manquants** : `missing: string[]` dans chaque réponse d'API.
- **Provenance conservée** :
  - côté analyse principale : `WeatherData.provenance` = `{ provider,
    forecastProduct, archiveProduct, modelSelection: "best_match",
    retrievedAt, licence, attribution }` — affichée dans la vue d'ensemble,
    les rapports et le CSV ;
  - côté comparaison : `retrievedAt` (assemblage de la réponse serveur),
    `timezone`, `elevation`, catalogue des modèles (fournisseur, résolution,
    horizon, fréquence de mise à jour) ;
  - côté évaluation : `reference.id = "era5-reanalysis"` + description,
    période (start/end/days), échéances (1–3), variables, notes de limites.

## 4. Couche C — Comparaison et évaluation

| Fonction | Fichier | Entrée → sortie |
|---|---|---|
| `buildMultiModelChartRows(models, variable, mode)` | `compare.ts` | Modèles normalisés → lignes `{ key, [modelId]: number \| null }` alignées par horodatage (heures locales) |
| `buildDailySpread(models, variable)` | `compare.ts` | Modèles → par jour : valeurs par modèle, `min`, `max`, `range`, `count` (modèles disponibles) |
| `computeErrorMetrics(pairs)` | `evaluation.ts` | Paires `{predicted, reference}` → `{ n, mae, rmse, bias }` ou `null` si aucune paire ; `bias = moyenne(prévision − référence)` |
| `evaluateModelAgainstReference(model, reference)` | `evaluation.ts` | Modèle (séries J+1..J+3) + référence ERA5 → métriques par échéance et par variable (`temperature_2m`, `precipitation`, `wind_speed_10m`), alignement par horodatage |

**Séparation stricte** : une **divergence** entre modèles (écart max − min des
sorties) n'est pas une **erreur** ; une erreur n'est mesurée que contre une
référence (ici la réanalyse ERA5, pas une observation de station). Aucun
classement de modèles n'est établi sur un échantillon de 7 jours.

## 5. Couche D — Présentation

| Élément | Rôle |
|---|---|
| `MeteoApp.tsx` | Espace de travail : navigation 9 vues, état d'analyse, comparaison de périodes historiques, préférences, analyses récentes, état de péremption (2 h) |
| `TopBar.tsx` | Localisation, recherche, période, source, dernière actualisation, statut (à jour / périmé / erreur / chargement) |
| `views/ModelsView.tsx` (chargée à la demande) | Comparaison multi-modèles (3 variables, graphique horaire, divergence par jour, métadonnées des modèles) + évaluation (3 variables, tableau modèle × échéance : n, biais, MAE, RMSE, export CSV) + dispersion d'ensemble (membres ECMWF IFS, bande p10–p90, médiane p50) |
| `charts/ModelsChart.tsx` | Une ligne par modèle, infobulle avec valeurs et écart inter-modèles |
| `charts/EnsembleChart.tsx` | Bande p10–p90 (aires empilées) et médiane p50 ; infobulle avec nombre de membres valides |
| `views/AirQualityView.tsx` (chargée à la demande) | Indices EAQI et US AQI, PM2.5, PM10, O₃, NO₂, SO₂, CO, graphiques EAQI et particules sur 4 jours, tableau horaire, provenance, licence et limites |
| `charts/AirQualityChart.tsx` | Graphique EAQI, graphique PM2.5 + PM10 (même unité), tableau horaire accessible |
| `views/AnomaliesView.tsx` | Encart alertes officielles NWS (États-Unis uniquement ; hors couverture : raison explicite) + écarts σ et qualité des données |
| `views/ForecastView.tsx` | Prévisions `best_match` (10 j) + accès à la comparaison de modèles |
| `views/OverviewView.tsx` | KPI actuels, synthèse, provenance (`best_match · Open-Meteo`, date de récupération) |
| `views/ReportsView.tsx`, `lib/report.ts` | Rapport HTML avec provenance, limites, mention de l'évaluation ; exports CSV avec colonnes `source`, `modele`, `recupere_le` |
| `views/AnalysisView.tsx` | Séries descriptives, tendance OLS indexée, moyenne mobile, comparaison à la période précédente |

## 6. Routes API

| Route | Paramètres | Validation | Cache | Rate limit | Erreurs |
|---|---|---|---|---|---|
| `/api/weather/geocoding` | `name` | Zod 1–100 car. + schéma résultat | 24 h | 60/min | 400, 404, 502, 504 |
| `/api/weather/historical` | `latitude`, `longitude`, `start_date`, `end_date` | Zod coordonnées/dates, `start ≤ end ≤ today+1`, ≤ 5 ans, ≥ 1940 + schéma archive | 1 h | 30/min | 400, 502, 504 |
| `/api/weather/forecast` | `latitude`, `longitude` | Zod coordonnées + schéma forecast (current/hourly/daily requis) | 10 min | 60/min | 400, 502, 504 |
| `/api/weather/models` | `latitude`, `longitude`, `models`, `forecast_days` | Zod coordonnées, `forecast_days` 1–4, modèles en liste blanche | 30 min | 30/min | 400, 429, 502, 504 |
| `/api/weather/verification` | `latitude`, `longitude`, `models` | Zod coordonnées, modèles en liste blanche | 3 h | 20/min | 400, 429, 502, 504 |
| `/api/weather/air-quality` | `latitude`, `longitude` | Zod coordonnées + schéma tolérant (EAQI, polluants) | 30 min | 30/min | 400, 429, 502, 504 |
| `/api/weather/ensemble` | `latitude`, `longitude` | Zod coordonnées + schéma (membres requis) | 30 min | 30/min | 400, 429, 502, 504 |
| `/api/weather/alerts` | `latitude`, `longitude` | Zod coordonnées + schéma GeoJSON NWS | 5 min | 30/min | 400, 429, 502, 504 ; hors couverture NWS (400/404) → 200 `available: false` |

Répartition des erreurs upstream (`fetchOpenMeteo`) : 504 timeout, 502 réseau /
HTTP / erreur applicative / charge utile invalide (schéma Zod) ; 400 pour les
entrées client invalides ; 429 pour le rate limiting (best-effort en mémoire).

## 7. Flux

### 7.1 Analyse principale

```
Haut de page (ville, dates) → useWeatherAnalysis
  → /api/weather/geocoding → /api/weather/historical → /api/weather/forecast
  → WeatherData { …provenance, historical, forecast }
  → calculs clients (weather.ts, analysis.ts) → vues
```

### 7.2 Comparaison multi-modèles

```
ModelsView → GET /api/weather/models?latitude&longitude&forecast_days=4
  → fetchOpenMeteo(api.open-meteo.com/v1/forecast?models=ecmwf_ifs025,icon_seamless,gfs_seamless,meteofrance_seamless)
  → parseMultiModelPayload → { timezone, elevation, models[], missing[] }
  → buildMultiModelChartRows / buildDailySpread → ModelsChart + tableau de divergence
```

### 7.3 Évaluation

```
ModelsView → GET /api/weather/verification?latitude&longitude
  → fetchOpenMeteo(previous-runs-api…/v1/forecast?past_days=7&forecast_days=1&models=…)
  → parsePreviousRunsPayload (7 jours passés = 168 h) → startDate/endDate
  → fetchOpenMeteo(archive-api…/v1/archive?start_date&end_date&timezone=auto)
  → parseArchiveReferencePayload → evaluateModelAgainstReference (par modèle, échéance 1–3, variable)
  → tableau n / biais / MAE / RMSE (+ export CSV des métriques)
```

### 7.4 Dispersion d'ensemble

```
ModelsView → GET /api/weather/ensemble?latitude&longitude
  → fetchOpenMeteo(ensemble-api.open-meteo.com/v1/ensemble?hourly=temperature_2m&models=ecmwf_ifs025&forecast_days=4&timezone=auto)
  → parseEnsemblePayload (clés temperature_2m_memberNN, contrôle ignoré)
  → computeEnsembleRows → quantiles empiriques p10/p50/p90 (≥ 5 membres valides, sinon null)
  → EnsembleChart (bande p10–p90 + médiane p50)
```

### 7.5 Qualité de l'air

```
AirQualityView → GET /api/weather/air-quality?latitude&longitude
  → fetchOpenMeteo(air-quality-api.open-meteo.com/v1/air-quality?current=…&hourly=european_aqi,us_aqi,pm2_5,pm10&forecast_days=4&timezone=auto)
  → parseAirQualityPayload (valeurs non numériques → null, jamais 0)
  → cartes EAQI / US AQI / polluants + AqiChart + ParticulatesChart + tableau horaire
```

### 7.6 Alertes officielles

```
AnomaliesView → GET /api/weather/alerts?latitude&longitude
  → fetch(api.weather.gov/alerts/active?point=lat,lon, User-Agent descriptif, timeout 8 s)
  → 400/404 NWS → 200 { available: false, reason: "hors couverture …", alerts: [] }
  → parseNwsAlertsPayload → liste triée par sévérité (Extreme → Minor → Unknown)
```

## 8. Ce que l'architecture ne fait pas (volontairement)

- Aucun modèle prédictif local, aucune correction de biais, aucune
  désaisonnalisation, aucun intervalle de confiance, aucune probabilité
  calibrée.
- Aucune observation de station : la seule référence d'évaluation est la
  réanalyse ERA5 de l'archive Open-Meteo (limites affichées dans l'UI).
- Aucun secret : toutes les API utilisées sont sans clé sur l'offre gratuite
  non commerciale ; aucune variable d'environnement secrète n'est requise
  (`NWS_USER_AGENT` est optionnel et ne contient pas de secret).
- Aucune probabilité calibrée : les quantiles p10/p50/p90 sont des quantiles
  empiriques des membres fournis par Open-Meteo, arrondis au centième.
- Aucune valeur réglementaire pour la qualité de l'air (CAMS indicatif, pas un
  avis médical) et aucune couverture mondiale des alertes (NWS = États-Unis).

## 9. Limites et coûts

| Sujet | État |
|---|---|
| Coût | 0 € sur l'offre gratuite non commerciale Open-Meteo (quotas 600/min · 5 000/h · 10 000/j · 300 000/mois) ; usage commercial = plan payant (montants non relevés) |
| Licence | Données CC BY 4.0 (attribution Open-Meteo + fournisseurs de modèles) ; code serveur Open-Meteo AGPLv3 |
| Cache | 10 min (forecast), 30 min (multi-modèles, ensemble, qualité de l'air), 5 min (alertes), 1 h (archive d'analyse), 3 h (vérification), 24 h (géocodage) |
| Rate limiting | En mémoire, par instance serverless (best-effort) ; pour une garantie distribuée : Upstash Redis / Vercel Firewall |
| Péremption | Prévisions signalées « Données périmées » après 2 h sans actualisation |
| Échantillon d'évaluation | 7 jours, 168 h par échéance et par variable ; les modèles régionaux peuvent avoir des échéances manquantes ; aucun classement |
| Robustesse | 1 nouvelle tentative ; pas de disjoncteur (circuit breaker) ni de repli vers un autre fournisseur (aucun fournisseur alternatif retenu) |
| Ensemble | Membres ECMWF IFS (50 au 28/12/2026) ; quantiles empiriques p10/p50/p90 ; aucun quantile sous 5 membres valides |
| Qualité de l'air | Open-Meteo Air Quality / CAMS ; indices et polluants fournis tels quels ; indicatif, sans valeur réglementaire |
| Alertes | NWS uniquement (États-Unis) ; hors couverture → `available: false` avec raison ; l'endpoint Meteoalarm testé le 28/12/2026 répondait 404 (non intégré) |
| Observabilité | Journaux serveur `console.error` sur échecs upstream ; pas de métriques externes |
