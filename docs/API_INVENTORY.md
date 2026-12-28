# Inventaire des API météorologiques — retenues et rejetées

> **Date des vérifications** : 28 décembre 2026.
> Méthode : skill `public-api-discovery` (catalogue
> [public-apis/public-apis](https://github.com/public-apis/public-apis),
> 2 801 entrées) + documentation officielle des fournisseurs + appels réels
> sans clé. Toute information non vérifiée est signalée « non vérifié ».
> Aucun compte, aucune clé, aucun service payant n'a été créé.

## 1. Besoins identifiés

| Besoin | Réponse retenue | Pourquoi une API plutôt qu'un calcul local |
|---|---|---|
| Prévisions météo | **Open-Meteo Forecast API** (multi-modèles) | Sorties de modèles numériques (ECMWF, DWD, NOAA, Météo-France) ; aucun modèle maison |
| Comparer plusieurs modèles | **Open-Meteo** paramètre `models=` | Le fournisseur expose déjà les sorties brutes de chaque modèle, normalisées sur la même grille horaire |
| Évaluer les prévisions passées | **Open-Meteo Previous Runs API** + **Archive API (réanalyse ERA5)** | Les prévisions passées à J+1..J+7 sont archivées par le fournisseur ; la référence ERA5 est fournie par l'archive |
| Historique climatique | **Open-Meteo Archive API** (déjà utilisé) | Réanalyse ERA5 / ERA5-Land |
| Géocodage | **Open-Meteo Geocoding API** (déjà utilisé) | — |
| Qualité de l'air | **Open-Meteo Air Quality API** (CAMS) — intégrée le 29/12/2026 (P3) | Indices EAQI / US AQI et polluants calculés par le fournisseur ; aucun calcul local |
| Dispersion probabiliste | **Open-Meteo Ensemble API** — intégrée le 29/12/2026 (P3) | Membres ECMWF IFS fournis par le fournisseur ; seuls des quantiles empiriques sont calculés localement |
| Alertes officielles | **NWS (NOAA)** `alerts/active` — intégré le 29/12/2026 (P3) | Alertes officielles publiées par le NWS ; couverture États-Unis uniquement |
| Observations réelles de stations | *non intégré* (Meteostat / NWS étudiés, P3) | Clé requise et/ou couverture limitée — voir §3 |

## 2. Fournisseurs retenus

### 2.1 Open-Meteo — Forecast API, Previous Runs API, Archive API (retenu)

| Critère | Constat vérifié (28/12/2026) | Source |
|---|---|---|
| Fournisseur | Open-Meteo (serveur open source AGPLv3) | open-meteo.com |
| Classification | **FREEMIUM** — offre gratuite **non commerciale** sous quotas ; usage commercial = plan payant (`customer-api.open-meteo.com` + `apikey`) | open-meteo.com/en/pricing |
| Authentification | Aucune sur l'offre gratuite (clé uniquement pour l'usage commercial) | doc API |
| Quotas gratuits | 600 appels/min · 5 000/heure · 10 000/jour · 300 000/mois ; pas de SLA sur l'offre gratuite | pricing |
| Données | CC BY 4.0 — attribution Open-Meteo et fournisseurs de modèles requise | doc API (Air Quality), pricing (FAQ) |
| CORS | `Access-Control-Allow-Origin: *` observé sur `api.open-meteo.com`, `previous-runs-api.open-meteo.com`, `archive-api.open-meteo.com` | tests réseau |

**Modèles disponibles pour la comparaison** (identifiants testés en direct sur
`/v1/forecast?models=` — clés suffixées `temperature_2m_<modele>`, etc.) :

| Modèle | id Open-Meteo | Fournisseur | Résolution | Horizon | Mise à jour |
|---|---|---|---|---|---|
| ECMWF IFS | `ecmwf_ifs025` | ECMWF | 9–25 km | 15 jours | toutes les 6 h |
| DWD ICON | `icon_seamless` | Deutscher Wetterdienst | 2,1–13 km | 7,5 jours | toutes les 1–6 h |
| NOAA GFS | `gfs_seamless` | NOAA | 3–25 km | 16 jours | toutes les heures |
| Météo-France ARPEGE/AROME | `meteofrance_seamless` | Météo-France | 1–25 km | 4 jours | toutes les heures |

Source : tableau « Weather models » de https://open-meteo.com/en/docs
(consulté le 28/12/2026). Horizon de comparaison retenu : **4 jours** (limite
commune aux quatre modèles).

**Previous Runs API** (https://open-meteo.com/en/docs/previous-runs-api) :
- endpoint `https://previous-runs-api.open-meteo.com/v1/forecast` ;
- variables `*_previous_day1` … `*_previous_day7` : valeur prédite 1 à 7 jours
  avant l'échéance ; avec plusieurs modèles, clés suffixées
  `temperature_2m_previous_day1_<modele>` (vérifié) ;
- mêmes modèles que la Forecast API ; la plupart archivés depuis janvier 2024
  (GFS 2 m température depuis mars 2021, JMA depuis 2018) ;
- test réel : `past_days=7&forecast_days=1` → 192 heures (7 jours passés +
  jour courant, heure locale) ; 4 modèles × J+1..J+3 : 168 valeurs non nulles
  par modèle sur les 7 jours passés (Antananarivo et Paris).

**Archive API** : `https://archive-api.open-meteo.com/v1/archive`,
`hourly=temperature_2m,precipitation,wind_speed_10m`, `timezone=auto` ;
test réel 21→27/12/2026 : 168 heures, valeurs non nulles. Sert de
**référence de vérification (réanalyse ERA5 / ERA5-Land)** — ce n'est pas une
observation de station.

**Tarification (offre commerciale)** : plans API Standard (1 M appels/mois),
Professional (5 M), Enterprise (> 50 M) ; montants chiffrés non relevés sur la
page consultée (non vérifié). La grille tarifaire réserve certaines API
(archive, previous runs, ensemble, historique…) au plan Professional côté
**offre commerciale avec clé** ; l'accès non commercial gratuit sans clé à ces
mêmes API fonctionne (vérifié par appels réels). À revérifier avant tout usage
commercial.

### 2.2 Itération P3 — Open-Meteo Air Quality API, Ensemble API et alertes NWS (retenus le 28/12/2026, intégrés le 29/12/2026)

| Critère | Constat vérifié (28/12/2026) | Source |
|---|---|---|
| **Air Quality API** | `https://air-quality-api.open-meteo.com/v1/air-quality` ; appel réel Paris : HTTP 200, `current` = EAQI 52, US AQI 41, PM2.5 12,7 µg/m³, PM10 18,2, CO 272, NO₂ 46,4, SO₂ 4, O₃ 14 ; `hourly` 4 jours ; sans clé (offre gratuite non commerciale) ; barème EAQI documenté (0–20 bon … > 100 extrêmement mauvais) ; données CAMS Europe (~11 km, 4 j) / CAMS global (~45 km, 5 j) selon la doc ; licence CC BY 4.0, attribution CAMS ENSEMBLE et Open-Meteo | appel réel + doc Open-Meteo |
| **Ensemble API** | `https://ensemble-api.open-meteo.com/v1/ensemble` ; appel réel Paris `models=ecmwf_ifs025` : HTTP 200, 50 membres (`temperature_2m_member01..50`) + 1 contrôle, 48 h demandées (2 j) ; `icon_seamless` : 39 membres ; `gfs_seamless` : 30 membres ; sans clé (offre gratuite non commerciale) ; CORS non testé côté navigateur (appels serveur uniquement) ; grille tarifaire commerciale : plan Professional indiqué par la doc tarifaire | appels réels + doc Open-Meteo |
| **NWS — alertes** | `https://api.weather.gov/alerts/active?point=lat,lon` ; en-tête `User-Agent` descriptif requis ; appel réel New York : HTTP 200, 2 entités (ex. « Flood Watch ») ; Paris : HTTP 400 (« Invalid Parameter ») ; `/points/40.7128,-74.006` : 200 (New York, NY) ; `/points/48.85,2.35` : 404 ; couverture **États-Unis uniquement** ; limites de débit non publiées ; aucune clé | appels réels + doc NWS |

Non vérifié : CORS de l'Air Quality API et de l'Ensemble API (non nécessaire, appels serveur), montants des plans commerciaux, politique de confidentialité détaillée de CAMS.

### 2.3 Pourquoi ne pas passer par un autre fournisseur pour les prévisions ?

- Un seul fournisseur couvre prévisions multi-modèles, prévisions passées et
  réanalyse, **sans clé** et avec des quotas compatibles avec un usage
  d'analyse.
- Les alternatives commerciales (ci-dessous) imposent une clé API et ne
  fournissent ni prévisions passées archivées par échéance ni réanalyse
  ouverte, ou imposent un coût dès le volume.

## 3. Fournisseurs évalués et non retenus (à ce stade)

| Fournisseur | Classification | Constats vérifiés | Raison du rejet / report |
|---|---|---|---|
| **OpenAQ v3** | FREEMIUM (clé requise) | API v3 uniquement (v1/v2 retirées le 31/01/2025) ; clé `X-API-Key` ; offre gratuite 60/min · 2 000/h ; 429 au dépassement ; mesures de stations, pas d'AQI consolidé | Hors besoin prévisions ; clé + attribution par station ; **P3** qualité de l'air / observations |
| **Meteostat JSON API** | FREEMIUM (clé RapidAPI) | `https://meteostat.p.rapidapi.com` ; en-tête `X-RapidAPI-Key` ; plan gratuit **500 requêtes/mois** (limite dure) ; données historiques de stations (NOAA, DWD, Environnement Canada) | Quota trop faible pour un usage interactif ; piste **P3** pour des observations de station en mode batch |
| **NOAA / NWS API** (`api.weather.gov`) | GRATUITE (open data) | Gratuit, sans frais ; `User-Agent` unique requis ; limites non publiques ; prévisions grille ~2,5 km sur 7 jours ; observations de stations conservées 7 jours ; alertes CAP | **Alertes retenues** (P3, `alerts/active`, couverture États-Unis uniquement, hors couverture → `available: false`) ; prévisions et observations de stations NWS non retenues |
| **OpenWeather** | PAYANTE / FREEMIUM (non vérifié en détail) | Clé API requise ; page tarifaire non extraite (contenu dynamique) | Aucun gain par rapport aux modèles Open-Meteo ; tarifs non vérifiés |
| **Tomorrow.io, Weatherbit, Meteosource, Weatherstack, AQICN, IQAir** | À VÉRIFIER | Présents au catalogue `public-apis` (`apiKey`) ; documentation/tarifs non audités dans cet exercice | Non retenus faute d'audit ; clé requise |
| **Meltema** (catalogue : multi-modèles GFS/ECMWF AIFS/IFS + GEFS sans clé) | À VÉRIFIER | Entrée du catalogue uniquement | Alternative multi-modèles potentielle en **P3** ; fiabilité non auditée |
| **Copernicus CDS / ECMWF en direct** | À VÉRIFIER | Non audité ; nécessite compte + clé API, accès par lots | ECMWF IFS déjà accessible via Open-Meteo sans clé |
| **Open-Meteo Ensemble API** | FREEMIUM (offre Open-Meteo) | API d'ensemble documentée (multi-membres) ; grille tarifaire commerciale : plan Professional côté client API ; appel réel 28/12/2026 : ECMWF IFS 50 membres, ICON 39, GFS 30 (sans clé) | **Retenue** (P3) pour la dispersion ECMWF IFS : quantiles empiriques p10/p50/p90 des membres, sans probabilité calibrée |
| **Open-Meteo Air Quality API** | FREEMIUM (offre Open-Meteo) | Appel réel 28/12/2026 : HTTP 200 sans clé, indices EAQI / US AQI et polluants CAMS | **Retenue** (P3) : fiche qualité de l'air, données indicatives sans valeur réglementaire |

## 4. Décisions

1. **Retenus** : Open-Meteo Forecast API (multi-modèles), Previous Runs API,
   Archive API, puis lors de l'itération P3 (28–29/12/2026) : Open-Meteo Air
   Quality API, Open-Meteo Ensemble API (ECMWF IFS) et NWS `alerts/active`
   (alertes officielles États-Unis). Aucune clé, aucun coût sur l'offre
   gratuite non commerciale.
2. **Non retenus** : OpenAQ v3, Meteostat, prévisions/observations NWS hors
   alertes, OpenWeather, Tomorrow.io, Weatherbit, Meteosource, Weatherstack,
   AQICN, IQAir.
3. **À réévaluer plus tard** : Meteostat (observations de station, batch),
   observations de stations NWS (US, 7 jours), Meteoalarm (alertes officielles
   Europe — non audité, endpoint testé le 28/12/2026 : HTTP 404), Copernicus
   CDS, normalisation saisonnière des écarts, observabilité.

## 5. Ce qui n'a pas pu être vérifié

- Montants exacts des plans payants Open-Meteo (non affichés sur la page
  consultée).
- Politique de confidentialité Open-Meteo (non auditée en détail) : les
  requêtes ne transmettent que des coordonnées et des noms de variables.
- Conditions détaillées et CORS d'OpenAQ, Meteostat, NWS au-delà des pages
  consultées.
- Fiabilité des fournisseurs tiers listés « À VÉRIFIER ».

## 6. Sources consultées (28/12/2026)

- https://github.com/public-apis/public-apis (README, 2 801 entrées)
- https://open-meteo.com/en/docs · https://open-meteo.com/en/docs/previous-runs-api · https://open-meteo.com/en/docs/historical-weather-api · https://open-meteo.com/en/docs/air-quality-api · https://open-meteo.com/en/docs/ensemble-api · https://open-meteo.com/en/pricing
- https://www.weather.gov/documentation/services-web-api
- Tests réseau P3 (28/12/2026) : `air-quality-api.open-meteo.com/v1/air-quality` (Paris 200), `ensemble-api.open-meteo.com/v1/ensemble` (ECMWF 50, ICON 39, GFS 30 membres), `api.weather.gov/alerts/active?point=…` (New York 200, Paris 400), `/points/…` (New York 200, Paris 404) ; `feeds.meteoalarm.org/api/v1/warnings/feeds` → 404 (non retenu).
- https://docs.openaq.org/ (About, Quick start, Rate limits)
- https://dev.meteostat.net/api/
- https://www.weather.gov/documentation/services-web-api
- https://openweathermap.org/api (page tarifs non extraite)
- Tests réseau : multi-modèles (`/v1/forecast?models=…`), previous-runs (`past_days=7&forecast_days=1`), archive (21→27/12/2026), en-têtes CORS, codes 400 sur paramètres invalides.
