# Audit initial — Météo Orpin (approche API-first)

> **Date** : 28 décembre 2026
> **Base auditée** : branche `main` au commit `06282eb` (avant toute modification)
> **Branche de travail** : `feat/api-first-multi-source`
> **Méthode** : lecture intégrale du code réel (`src/lib/weather.ts`,
> `src/lib/analysis.ts`, `src/hooks/useWeatherAnalysis.ts`,
> `src/app/api/weather/**`, `src/lib/upstream.ts`, `src/lib/schemas.ts`,
> `src/lib/report.ts`, `src/components/app/**`), exécution des tests
> (`npm test` : 68 réussis), vérification des API en ligne (Open-Meteo,
> Previous Runs, Archive) le 28/12/2026. Les documents d'audit antérieurs
> (`docs/AUDIT_GLOBAL_METEO.md`, etc.) n'ont pas été utilisés comme preuve.

---

## 1. Périmètre vérifié

| Élément | État constaté |
|---|---|
| Framework | Next.js 16.5.3 (App Router), React 19, TypeScript, Tailwind CSS 4 |
| Routes API | `/api` (healthcheck), `/api/weather/{geocoding,historical,forecast}` (proxys Open-Meteo validés Zod, cache, rate limiting) |
| Source météo | Open-Meteo uniquement : archive ERA5 (historique), forecast `best_match` (`forecast_days=10`), géocodage. Aucune clé API. |
| Calculs locaux | Moyenne, médiane, σ, variance, min/max, régression linéaire OLS + R², moyenne mobile, seuils σ (anomalies), complétude, agrégation mensuelle |
| Vues | Vue d'ensemble, Analyse, Prévisions, Historique climatique, Cartographie, Anomalies, Rapports, Paramètres |
| Exports | Rapport HTML, CSV journalier |
| Tests | 68 tests Vitest (domaine, rapport, schémas, rate limit, 13 tests de routes API avec fetch simulé) |
| Affirmations scientifiques | Aucune méthode fictive restante (pas d'inférence bayésienne, pas de validation croisée, pas de % de confiance, pas de fan chart sur les prévisions) |

## 2. Constats

### P0 — critiques / données trompeuses

**Aucun P0 confirmé.** Les affirmations fictives et l'indicateur de confiance
en pourcentage relevés lors de l'audit de décembre ont été supprimés de
l'interface et du rapport (vérifié : `report.ts`, `weather.ts`,
`components/app/**`). Les points ci-dessous restent des risques de données
trompeuses à corriger.

### P1 — fonctionnalités défectueuses ou résultats incorrects

| ID | Constat | Fichier (preuve) | Conséquence | Correction proposée |
|---|---|---|---|---|
| A1-01 | **Prévision mono-source** : une seule série `best_match` d'Open-Meteo est affichée comme « la » prévision. Aucune comparaison entre modèles, aucune provenance de modèle dans les données (`WeatherData` ne porte ni modèle, ni date de récupération). | `src/app/api/weather/forecast/route.ts` (pas de paramètre `models`) ; `src/lib/weather.ts:22-71` (`ForecastData` sans métadonnées) ; `useWeatherAnalysis.ts:110-124` | L'utilisateur ne peut pas voir les divergences entre modèles ni savoir quelle prévision est affichée. | Connecteur multi-modèles Open-Meteo (`models=ecmwf_ifs025,icon_seamless,gfs_seamless,meteofrance_seamless`), normalisation, vue de comparaison, provenance stockée. |
| A1-02 | **Aucune évaluation des prévisions passées** : ni MAE, ni RMSE, ni biais, ni comparaison à une référence. | absence de route / de calcul dans `src/lib` | Impossible de distinguer une divergence entre modèles d'une erreur avérée ; aucune mesure de qualité. | Route de vérification fondée sur **Previous Runs API** (prévisions passées à J+1/J+2/J+3) comparées à la **réanalyse ERA5** (archive), métriques MAE/RMSE/biais. |
| A1-03 | **Réponses upstream non validées** : `fetchOpenMeteo` vérifie seulement `data.error` ; un JSON 200 incomplet (ex. `hourly` absent) est stocké tel quel. | `src/lib/upstream.ts:18-47` ; routes ; `useWeatherAnalysis.ts:64-78` | Écran vide ou exception à l'exécution (`hourly.temperature_2m` sur `undefined`). | Schémas Zod de réponse pour chaque route (forecast, archive, géocodage, nouveaux connecteurs) ; 502 explicite « réponse invalide ». |
| A1-04 | **Aucune nouvelle tentative** en cas d'échec réseau/timeout upstream : une seule tentative de 8 s. | `src/lib/upstream.ts:18-47` | Indisponibilité passagère = analyse en échec. | 1 nouvelle tentative sur erreur réseau / timeout / 5xx (pas sur 4xx), délai court ; tests dédiés. |
| A1-05 | **Fraîcheur non évaluée** : `lastUpdated` est affiché mais l'état « Données à jour » reste vrai indéfiniment sans nouvelle requête ; aucune notion de données périmées. | `src/components/app/TopBar.tsx:47-55` ; `MeteoApp.tsx` (statut dérivé de `loading/error/data`) | Une analyse ancienne peut être présentée comme actuelle. | Calcul de l'âge, seuils (prévision : 2 h ; analyse : 24 h), état « Données périmées » + action « Actualiser ». |
| A1-06 | **Valeurs nulles masquées en zéros** : `mean([])`, `std([])`, `variance([])` renvoient `0` ; `kpiStats` peut retourner `avgTemp: 0`, `totalRain: 0`, `maxWind: 0` sur séries entièrement manquantes ; le rapport affiche alors « 0.0 °C » / « 0.0 mm ». | `src/lib/weather.ts:95-113, 507-528` ; `src/lib/report.ts:23-26` (`stats.avgTemp.toFixed(1)`) | Données inventées (zéro) au lieu de « non disponible ». | `kpiStats` retourne `null` pour les agrégats sans aucune valeur valide ; garde-fous dans `generateAnalysis` et `report.ts`. |
| A1-07 | **Anomalies tronquées chronologiquement** : `anomalies.slice(0, 6)` conserve les 6 premières dates, pas les plus significatives ou récentes. | `src/lib/weather.ts:504` | Les écarts les plus importants peuvent être masqués. | Trier par priorité puis date décroissante avant de limiter à 6 ; afficher la méthode. |
| A1-08 | **Seuils d'anomalies non saisonniers** : moyenne et σ calculés sur toute la période ; un été normal peut être signalé. Déjà documenté dans l'UI, mais la limite n'est pas compensée. | `src/lib/weather.ts:428-505` ; `AnomaliesView.tsx` | Faux signaux saisonniers. | Conservé comme écart statistique explicitement non saisonnier ; normalisation possible via API Climate API / normales (P2) — non promis ici. |

### P2 — améliorations importantes

| ID | Constat | Fichier | Correction |
|---|---|---|---|
| A2-01 | `trendDelta` utilise `cleanTemp.length - 1` comme pas de temps (sous-estime la variation si valeurs manquantes). | `src/lib/weather.ts:524` | Utiliser la durée observée (positions début/fin) ou documenter. |
| A2-02 | Libellés qualitatifs de dispersion (`Dispersion faible/modérée/forte`, seuils σ < 4 / 6) non sourcés. | `src/lib/weather.ts:228-249` | Conservés comme description qualitative explicitement indicative (pas une probabilité) ; mention dans le rapport. |
| A2-03 | Rapport et exports sans provenance de modèle ni date de récupération ; CSV sans colonne source/modèle. | `src/lib/report.ts`, `src/lib/analysis.ts:396-421` | Ajouter la provenance (`provider`, `modelSelection`, `retrievedAt`) au rapport et au CSV. |
| A2-04 | Le rapport affirme « n'évalue aucune prévision » : deviendra faux après l'ajout de la vérification. | `src/lib/report.ts:258` | Reformuler (l'application compare des prévisions passées à une réanalyse ; elle ne produit pas de modèle). |
| A2-05 | Tests de routes avec réponses simulées minimalistes (ex. forecast sans `hourly`/`daily`), ne détectent pas les réponses incomplètes ; aucun test des nouveaux connecteurs. | `tests/api/routes.test.ts` | Fixtures conformes aux schémas, tests de réponse invalide, tests connecteurs/évaluation. |
| A2-06 | Vue Prévisions : le tag « Prévision API » ne nomme pas le modèle ; pas de lien vers une comparaison. | `src/components/app/views/ForecastView.tsx` | Afficher la provenance (`best_match` Open-Meteo) et un accès à la vue Modèles. |
| A2-07 | `kpiStats` calcule `avgHumidity` sans vérifier que la série est numérique ; `Math.max(...cleanWind)` sur de très grandes séries reste sûr ici (≤ 1 827 jours). | `src/lib/weather.ts:519-522` | Nettoyage défensif. |

### P3 — optimisations et possibilités

| ID | Possibilité | Statut |
|---|---|---|
| A3-01 | Prévisions d'ensemble (Open-Meteo Ensemble API) pour la dispersion probabiliste | Non intégré — API identifiée, à auditer (P3) |
| A3-02 | Alertes météorologiques officielles (Meteoalarm pour l'Europe, NWS `api.weather.gov/alerts` pour les États-Unis) | Non intégré — fournisseurs identifiés, couverture partielle |
| A3-03 | Qualité de l'air (Open-Meteo Air Quality API, CAMS) | Non intégré — fiche d'évaluation disponible dans le skill `public-api-discovery` |
| A3-04 | Observations réelles de stations (Meteostat via RapidAPI : 500 appels/mois gratuits ; NWS stations : États-Unis, 7 jours) | Non intégré — clé requise / couverture limitée ; la vérification actuelle utilise la réanalyse ERA5 comme référence |
| A3-05 | Cache CDN/edge avec `stale-while-revalidate` étendu, métriques d'observabilité | Partiel (cache Next.js + en-têtes `Cache-Control`) |

## 3. Vérifications réelles des API (28/12/2026)

| Vérification | Résultat |
|---|---|
| `GET api.open-meteo.com/v1/forecast` multi-modèles (`models=ecmwf_ifs025,icon_seamless`) | HTTP 200 ; clés suffixées par modèle (`temperature_2m_ecmwf_ifs025`, `temperature_2m_icon_seamless`, …) ; unités °C / mm / km/h ; `timezone=auto` |
| `models=foo` (invalide) | HTTP 400 |
| `GET previous-runs-api.open-meteo.com/v1/forecast` `past_days=7&forecast_days=1&models=ecmwf_ifs025,gfs_seamless,icon_seamless,meteofrance_seamless` | HTTP 200 ; 192 heures (21/12 00:00 → 28/12 23:00, Europe/Paris) ; clés `temperature_2m_previous_day{1..3}_<modèle>` ; Météo-France : 192/192 valeurs non nulles sur day1 |
| `GET archive-api.open-meteo.com/v1/archive` (23→28/12/2026, Paris) | HTTP 200 ; 144 heures, 144 valeurs non nulles |
| `README public-apis` | 2 801 entrées ; Open-Meteo (Weather, Environment), Open-Meteo Ensemble ; Meteostat absent du catalogue |

## 4. Synthèse

- La base applicative est saine : validation Zod des requêtes, cache, rate
  limiting, statistiques descriptives honnêtes, tests existants verts.
- Le principal manque est **l'absence de dimension multi-sources et
  d'évaluation** : une seule prévision `best_match` sans provenance, aucun
  moyen de comparer des modèles ou de mesurer une erreur.
- Les risques de données trompeuses restants (zéros sur séries vides, fraîcheur
  non évaluée, réponses upstream non validées) sont corrigés dans les lots
  suivants, sans introduire de modèle prédictif propriétaire.
