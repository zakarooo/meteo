# Architecture API-first — Météo Orpin

> État : branche `feat/api-first-multi-source` (28/12/2026). Remplace
> l'organisation « un seul fournisseur, une seule série » décrite dans
> `ARCHITECTURE_METEO.md` (document historique, avant refonte).

## 1. Principe

**Les prévisions et les données météorologiques viennent des modèles
spécialisés, via API. Météo Orpin ne produit aucun modèle prédictif.** Le code
local se limite à : normalisation des unités/dates, statistiques descriptives,
contrôles de cohérence, comparaison de sorties de modèles et calcul de
métriques d'erreur (MAE, RMSE, biais) contre une référence explicite.

```mermaid
flowchart TB
  subgraph PRES["D. Présentation — Next.js 16 / React 19"]
    V1["Vue d'ensemble · Analyse · Prévisions · Historique · Carte · Anomalies · Rapports · Paramètres"]
    V2["Modèles & évaluation (ModelsView, chargée à la demande)"]
  end

  subgraph NORM["B. Normalisation & C. Comparaison — src/lib/providers (pur, testé)"]
    N1["open-meteo-models.ts — catalogue des modèles, licence, attribution"]
    N2["open-meteo.ts — URLs, schémas Zod, parsing → séries number|null (°C, mm, km/h, heures locales)"]
    N3["compare.ts — séries multi-modèles alignées, divergence par jour (min/max/écart)"]
    N4["evaluation.ts — MAE, RMSE, biais (paires prévision/référence alignées par horodatage)"]
  end

  subgraph API["Routes serveur — src/app/api/weather/*"]
    R0["geocoding · historical · forecast (best_match) — validées Zod, cache, rate limit"]
    R1["/api/weather/models — multi-modèles (4 j)"]
    R2["/api/weather/verification — previous runs J+1..J+3 vs ERA5 (7 j)"]
  end

  subgraph UP["src/lib/upstream.ts — fetchOpenMeteo"]
    U1["timeout 8 s · 1 nouvelle tentative (réseau/timeout/5xx) · validation Zod · cache Next.js · erreurs 502/504"]
  end

  subgraph EXT["A. Fournisseurs — Open-Meteo (sans clé, offre gratuite non commerciale)"]
    E1["api.open-meteo.com/v1/forecast (best_match + models=)"]
    E2["previous-runs-api.open-meteo.com/v1/forecast (_previous_day1..7)"]
    E3["archive-api.open-meteo.com/v1/archive (réanalyse ERA5/ERA5-Land)"]
    E4["geocoding-api.open-meteo.com/v1/search"]
  end

  V1 --> R0
  V2 --> R1
  V2 --> R2
  R0 --> U1
  R1 --> U1
  R2 --> U1
  U1 --> E1
  U1 --> E2
  U1 --> E3
  U1 --> E4
  R1 --> N2
  R2 --> N2
  N2 --> N3
  N2 --> N4
  N3 --> V2
  N4 --> V2
  N1 --> V2
  N1 --> R1
  N1 --> R2
```

## 2. Couche A — Fournisseurs (connecteurs indépendants)

| Fichier | Rôle | Dépendances |
|---|---|---|
| `src/lib/providers/open-meteo-models.ts` | Catalogue des 4 modèles comparés (id, libellé, fournisseur, résolution, horizon, fréquence, couleur) + métadonnées Open-Meteo (licence, attribution, quotas). Partagé serveur/client. | aucune |
| `src/lib/providers/open-meteo.ts` | Construit les URL (`URL` + `URLSearchParams`, jamais de concaténation), définit les schémas Zod de réponse, normalise en séries `number \| null`. Fonctions : `buildMultiModelForecastUrl`, `parseMultiModelPayload`, `buildPreviousRunsUrl`, `parsePreviousRunsPayload`, `buildArchiveReferenceUrl`, `parseArchiveReferencePayload`, `parseWithSchema`, `toNullableSeries`. | `zod` |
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
| `views/ModelsView.tsx` (chargée à la demande) | Comparaison multi-modèles (3 variables, graphique horaire, divergence par jour, métadonnées des modèles) + évaluation (3 variables, tableau modèle × échéance : n, biais, MAE, RMSE) |
| `charts/ModelsChart.tsx` | Une ligne par modèle, infobulle avec valeurs et écart inter-modèles |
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
  → tableau n / biais / MAE / RMSE
```

## 8. Ce que l'architecture ne fait pas (volontairement)

- Aucun modèle prédictif local, aucune correction de biais, aucune
  désaisonnalisation, aucun intervalle de confiance, aucune probabilité
  calibrée.
- Aucune observation de station : la seule référence d'évaluation est la
  réanalyse ERA5 de l'archive Open-Meteo (limites affichées dans l'UI).
- Aucun secret : toutes les API utilisées sont sans clé sur l'offre gratuite
  non commerciale ; aucune variable d'environnement secrète n'est requise.

## 9. Limites et coûts

| Sujet | État |
|---|---|
| Coût | 0 € sur l'offre gratuite non commerciale Open-Meteo (quotas 600/min · 5 000/h · 10 000/j · 300 000/mois) ; usage commercial = plan payant (montants non relevés) |
| Licence | Données CC BY 4.0 (attribution Open-Meteo + fournisseurs de modèles) ; code serveur Open-Meteo AGPLv3 |
| Cache | 10 min (forecast), 30 min (multi-modèles), 1 h (archive d'analyse), 3 h (vérification), 24 h (géocodage) |
| Rate limiting | En mémoire, par instance serverless (best-effort) ; pour une garantie distribuée : Upstash Redis / Vercel Firewall |
| Péremption | Prévisions signalées « Données périmées » après 2 h sans actualisation |
| Échantillon d'évaluation | 7 jours, 168 h par échéance et par variable ; les modèles régionaux peuvent avoir des échéances manquantes ; aucun classement |
| Robustesse | 1 nouvelle tentative ; pas de disjoncteur (circuit breaker) ni de repli vers un autre fournisseur (aucun fournisseur alternatif retenu) |
| Observabilité | Journaux serveur `console.error` sur échecs upstream ; pas de métriques externes |
