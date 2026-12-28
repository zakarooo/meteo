# Rapport final — évolution API-first de Météo Orpin

> **Date** : 28 décembre 2026
> **Branche** : `feat/api-first-multi-source` (créée depuis `main` au commit
> `06282eb`). **Aucune fusion dans `main`, aucun déploiement en production.**
> **Documents liés** : `AUDIT_API_FIRST_2026-12-28.md`,
> `API_INVENTORY.md`, `ARCHITECTURE_API_FIRST.md`.

---

## 1. Résumé

Météo Orpin passe d'une prévision mono-source (`best_match` d'Open-Meteo, sans
provenance ni évaluation) à un poste d'analyse **multi-modèles et vérifiable**,
sans aucun modèle prédictif maison :

- **Comparaison de 4 modèles** Open-Meteo (ECMWF IFS, DWD ICON, NOAA GFS,
  Météo-France ARPEGE/AROME) sur 4 jours — température, précipitations, vent —
  avec divergence inter-modèles par jour et métadonnées des modèles.
- **Évaluation des prévisions passées** (Previous Runs API : valeurs prédites
  à J+1, J+2, J+3) contre la **réanalyse ERA5** (archive Open-Meteo) :
  `n`, biais, MAE, RMSE par modèle, par échéance et par variable.
- **Honnêteté des données** : plus de zéros inventés sur séries manquantes,
  tendance linéaire calculée sur les positions réelles, anomalies triées par
  priorité, provenance (fournisseur, produit, modèle, date de récupération)
  dans l'UI, le rapport HTML et le CSV, état « Données périmées » après 2 h.
- **Robustesse** : validation Zod des réponses upstream, une nouvelle
  tentative, erreurs 502/504 explicites, cache et rate limiting.

## 2. Inventaire des API (détail : `API_INVENTORY.md`)

| Fournisseur | Classe | Décision | Raison principale |
|---|---|---|---|
| Open-Meteo Forecast API (`models=`) | FREEMIUM (gratuit non commercial) | **Retenu** | 4 modèles, sans clé, CORS `*`, testé en direct |
| Open-Meteo Previous Runs API | FREEMIUM | **Retenu** | Prévisions passées J+1..J+7 archivées pour l'évaluation |
| Open-Meteo Archive API (ERA5) | FREEMIUM | **Retenu** (référence) | Réanalyse servant de référence de vérification, déjà utilisé |
| OpenAQ v3 | FREEMIUM (clé) | Non retenu (P3) | Qualité de l'air, pas de prévisions ; clé + quotas |
| Meteostat (RapidAPI) | FREEMIUM (clé, 500 req/mois) | Non retenu (P3) | Observations de station mais quota trop faible pour l'interactif |
| NOAA / NWS (`api.weather.gov`) | GRATUITE | Non retenu (P3) | Couverture États-Unis uniquement |
| OpenWeather | PAYANTE / FREEMIUM | Non retenu | Clé requise, tarifs non vérifiés, aucun gain |
| Tomorrow.io, Weatherbit, Meteosource, Weatherstack, AQICN, IQAir, Meltema | À VÉRIFIER | Non retenus | Documentation/tarifs non audités ; clé requise pour la plupart |
| Copernicus CDS en direct, Ensemble API | — | P3 | ECMWF déjà disponible via Open-Meteo ; ensemble = P3 |

Aucun compte, aucune clé API, aucun service payant.

## 3. Raisons techniques et scientifiques des choix

1. **Ne pas fabriquer de modèle** : les prévisions restent les sorties brutes
   des modèles numériques d'Open-Meteo ; l'application se limite à normaliser,
   comparer et évaluer.
2. **Multi-modèles plutôt que multi-fournisseurs** : un seul fournisseur sans
   clé expose déjà ECMWF, DWD, NOAA et Météo-France sur la même grille
   horaire, ce qui rend les comparaisons valides (mêmes unités, même fuseau,
   même horizon de 4 jours). Ajouter un fournisseur tiers aurait imposé une
   clé, des unités et des conventions différentes, sans référence
   d'observation associée.
3. **Évaluation contre réanalyse, pas contre des observations inventées** :
   la Previous Runs API fournit les prévisions passées à échéance fixe ; la
   référence est la réanalyse ERA5 de l'archive. Cette référence est
   explicitement nommée dans l'API (`reference.id = "era5-reanalysis"`), dans
   l'UI et dans les notes : ce n'est pas une mesure de station.
4. **Séparer divergence et erreur** : l'écart entre modèles est une mesure de
   désaccord ; l'erreur n'est mesurée que par rapport à la référence. Aucun
   classement de modèles n'est établi sur 7 jours.
5. **Honnêteté des valeurs manquantes** : `null` de bout en bout (parsing,
   séries, métriques) ; une paire incomplète est ignorée, `n` informe sur
   l'échantillon ; un agrégat sans valeur est `null`/« N/A », jamais 0.

## 4. Architecture

Schéma complet et responsabilités : `ARCHITECTURE_API_FIRST.md`.

- **A. Fournisseurs** — `src/lib/providers/open-meteo-models.ts` (catalogue
  des modèles), `open-meteo.ts` (URL, schémas Zod, parsing normalisé).
- **B. Normalisation** — séries `number | null`, unités °C / mm / km/h, heures
  locales Open-Meteo, provenance (`missing`, `retrievedAt`, `timezone`,
  `elevation`, catalogue).
- **C. Comparaison / évaluation** — `compare.ts` (lignes alignées, divergence
  par jour), `evaluation.ts` (MAE, RMSE, biais alignés par horodatage).
- **D. Présentation** — nouvelle vue `ModelsView` (chargée à la demande),
  `ModelsChart`, provenance dans Vue d'ensemble / Prévisions / Rapports,
  statut de péremption dans la barre supérieure.
- **Routes** — `/api/weather/models` et `/api/weather/verification` ;
  `fetchOpenMeteo` : timeout, 1 retry, validation Zod des réponses, cache.

## 5. Fonctionnalités corrigées / ajoutées

| Fonctionnalité | Type | Détail |
|---|---|---|
| Comparaison multi-modèles (4 modèles, 4 jours) | Ajoutée | Graphique horaire par variable (température, pluie, vent), infobulle avec écart, valeurs manquantes non interpolées |
| Divergence inter-modèles par jour | Ajoutée | Valeurs par modèle, min, max, écart, nombre de modèles disponibles |
| Métadonnées des modèles | Ajoutée | Fournisseur, résolution, horizon, fréquence, statut disponible/absent |
| Évaluation des prévisions passées | Ajoutée | J+1..J+3 vs réanalyse ERA5, 7 jours : n, biais, MAE, RMSE par modèle et variable |
| Provenance de l'analyse principale | Ajoutée | Fournisseur, produit, `best_match`, date de récupération dans l'UI, le rapport HTML, le CSV |
| Statut de péremption | Ajoutée | « Données périmées » 2 h après la dernière actualisation |
| Validation des réponses upstream | Ajoutée | Schémas Zod forecast / archive / géocodage / multi-modèles / previous-runs / ERA5 → 502 explicite |
| Nouvelle tentative upstream | Ajoutée | 1 retry (300 ms) sur réseau, timeout, HTTP 5xx |
| Paramètre `models=` (liste blanche) | Ajoutée | 400 si modèle inconnu ou horizon hors 1–4 jours |
| KPI sans zéros inventés | Corrigée | `avgTemp`, `totalRain`, `maxWind`, `avgHumidity`, tendance → `null` si série vide ; rapport « N/A » |
| Tendance linéaire sur positions réelles | Corrigée | `linearTrendIndexed` (jours manquants non supprimés), `span` réel dans le rapport |
| Ordre des anomalies | Corrigée | Tri priorité puis date décroissante avant limite à 6 |
| Rapport HTML | Corrigée | Provenance, mention de l'évaluation, ne dit plus « n'évalue aucune prévision » |
| CSV | Corrigée | Colonnes `source`, `modele`, `recupere_le` |
| Lien Prévisions → Modèles | Ajoutée | Bouton « Comparer les modèles » |

## 6. Calculs supprimés, conservés ou renommés

| Calcul | Statut | Précision |
|---|---|---|
| Indice de confiance en %, fan chart sur prévisions | **Déjà supprimés** (refonte antérieure) | Aucune réintroduction ; l'évaluation produit des métriques d'erreur, pas un score de confiance |
| `trendDelta = pente × (n_valid − 1)` | **Supprimé** | Remplacé par `pente × span` (positions réelles) dans `kpiStats`, `generateAnalysis`, `historicalTrend` |
| Tendance sur rangs compacts | **Remplacé** | `linearTrendIndexed` (x = index temporel réel) |
| Tendance tracée dans les graphiques | **Remplacé** | `addTrendAndMovingAverage` utilise la tendance indexée |
| Moyenne, médiane, σ, variance, min/max | **Conservés** | Descriptifs ; `null` si aucune valeur valide |
| Moyenne mobile simple | **Conservé** | `null` tant que la fenêtre est incomplète |
| Seuils σ d'anomalies | **Conservés** | Explicitement non saisonniers ; tri priorité/date ; limites affichées |
| `computeStability` (libellés « Dispersion faible/modérée/forte ») | **Conservé, recadré** | « Indisponible » si aucune valeur ; jamais présenté comme une probabilité (texte du rapport : dispersion passée, ce n'est pas une incertitude de prévision) |
| Plage ±σ historique (`ChartPoint.bandLow/High`) | **Conservé** | Non affichée sur les prévisions ; plus utilisée par les graphiques actuels |
| `linearRegression` / `rSquared` (primitives) | **Conservés** | Toujours exportés/testés comme primitives ; la tendance affichée passe par `linearTrendIndexed` |
| MAE, RMSE, biais | **Ajoutés** | Calculés uniquement contre la réanalyse ERA5, avec `n` et limites affichées |
| Divergence inter-modèles (min, max, écart) | **Ajouté** | Décrit le désaccord entre modèles, pas une erreur |

## 7. Tests et validation

### 7.1 Automatisés (sans réseau — `npm test`)

**9 fichiers, 100 tests réussis** ; `npx tsc --noEmit` : 0 erreur ;
`npx eslint .` : 0 erreur, 0 warning ; `npm run build` : OK.

| Fichier | Tests | Couverture |
|---|---|---|
| `src/lib/__tests__/providers.test.ts` | 16 | Normalisation `toNullableSeries`, URLs (multi-modèles, previous-runs, archive), parsing multi-modèles (modèles absents, nulls), previous-runs (troncature 7 j, échéances, clés manquantes), archive, schéma forecast, MAE/RMSE/biais (paires ignorées), évaluation alignée par horodatage, comparaison multi-modèles, divergence par jour |
| `src/lib/__tests__/weather.test.ts` | 19 | Statistiques, tendance indexée, KPI, anomalies, formats wall-clock |
| `src/lib/__tests__/analysis.test.ts` | 16 | Séries, tendances, CSV avec provenance, KPI nuls sans zéro inventé, agrégats mensuels, qualité, période précédente |
| `src/lib/__tests__/report.test.ts` | 8 | Échappement, absence de méthodes fictives, provenance, évaluation mentionnée, « N/A » sans zéro inventé |
| `src/lib/__tests__/schemas.test.ts` | 14 | Validation des requêtes (coordonnées, dates, plage, injection) |
| `src/lib/__tests__/rateLimit.test.ts` | 3 | Limiteur en mémoire |
| `tests/api/routes.test.ts` | 16 | Forecast / historical / geocoding : 400, 200 + cache, 502 erreur upstream, 504 timeout, **retry**, **réponse 200 incomplète → 502 « Réponse du service météo invalide »** |
| `tests/api/models.test.ts` | 5 | 400 (coordonnées, modèle inconnu, horizon), 200 normalisé + cache 30 min, modèle absent signalé, 502 payload invalide / erreur upstream |
| `tests/api/verification.test.ts` | 3 | 400, 200 (2 appels upstream Previous Runs puis Archive, période, métriques exactes sur fixtures), 502 sur chacun des deux appels |

Les tests de routes utilisent `fetch` simulé (Vitest `vi.stubGlobal`) avec des
fixtures conformes aux réponses réelles du 28/12/2026 : ils ne prouvent pas
la disponibilité d'Open-Meteo (vérifiée séparément ci-dessous).

### 7.2 Vérifications réelles des API (28/12/2026, manuelles, non automatisées en CI)

| Vérification | Résultat |
|---|---|
| `api.open-meteo.com/v1/forecast?models=ecmwf_ifs025,icon_seamless,gfs_seamless,meteofrance_seamless` | HTTP 200 ; clés suffixées par modèle ; CORS `*` ; 96 h / 4 j par modèle |
| `previous-runs-api.open-meteo.com/v1/forecast?past_days=7&forecast_days=1&models=…` | HTTP 200 ; 192 h renvoyées, 168 retenues (7 jours passés) ; clés `*_previous_day{1..3}_<modele>` ; CORS `*` |
| `archive-api.open-meteo.com/v1/archive` (21→27/12/2026) | HTTP 200 ; 168 h ; CORS `*` |
| Routes locales (build de production, `npm start`) — `/api/weather/models?latitude=48.85&longitude=2.35` | 200 ; 4 modèles × 96 h / 4 j ; `missing: []` ; `Cache-Control: public, s-maxage=1800` |
| `/api/weather/verification?latitude=48.85&longitude=2.35` | 200 ; période 2026-12-21 → 2026-12-27 ; 4 modèles × J+1..J+3, n = 168 partout ; ex. ECMWF IFS J+1 : biais −0,015, MAE 0,418, RMSE 0,509 °C ; J+3 : MAE 0,821 °C |
| `/api/weather/verification?latitude=-18.9137&longitude=47.5361` (Antananarivo) | 200 ; période 2026-12-22 → 2026-12-28 ; n = 168 ; ECMWF IFS J+1 MAE 0,68 °C ; DWD ICON J+1 MAE 1,04 °C ; NOAA GFS 0,98 °C ; Météo-France 1,15 °C |
| `/api/weather/forecast` après validation Zod | 200 (réponse réelle acceptée) |
| Vérification navigateur (build locale) | Vue « Modèles & évaluation » : 4 lignes, tableau de divergence, tableau d'évaluation (20 lignes), 0 erreur console, pas de débordement horizontal |
| `models=foo` (invalide) côté Open-Meteo | HTTP 400 |

**Lecture des chiffres** : sur ces deux exemples et cette seule semaine, ECMWF
IFS présente les MAE les plus basses. **Ce n'est pas une conclusion
générale** : 7 jours, une localisation, référence = réanalyse ; l'application
n'affiche aucun classement.

**Non exécuté** : tests Lighthouse/performance, tests sur compte commercial,
vérification d'observations de station.

## 8. Coûts et limites

- **Coût** : 0 € sur l'offre gratuite non commerciale d'Open-Meteo
  (600/min · 5 000/h · 10 000/j · 300 000/mois). Usage commercial = plan
  payant (montants non vérifiés). Attribution CC BY 4.0 obligatoire
  (Open-Meteo + fournisseurs de modèles).
- **Quotas applicatifs** : 60/min (forecast, géocodage), 30/min (historique,
  modèles), 20/min (vérification) — limiteur en mémoire, par instance.
- **Cache** : 10 min (forecast), 30 min (multi-modèles), 1 h (archive
  d'analyse), 3 h (vérification), 24 h (géocodage).
- **Limites scientifiques** : échantillon de 7 jours ; référence = réanalyse
  ERA5 (≈ 9–25 km), pas une observation de station ; les modèles régionaux
  peuvent manquer certaines échéances ; divergences inter-modèles ≠ erreurs ;
  statistiques historiques descriptives non désaisonnalisées.
- **Limites techniques** : pas de disjoncteur ni de fournisseur de repli
  (aucun retenu) ; pas de cache persistant au-delà du cache Next.js ; pas de
  métriques d'observabilité externes ; pas de tests E2E navigateur.
- **Hors périmètre** : pas de clé API, pas de compte, pas de migration de
  production, pas de déploiement, pas de fusion dans `main`.

## 9. Fonctionnalités restant à développer (P3)

> Mise à jour 29/12/2026 : les points 3 (ensemble ECMWF IFS), 4 (qualité de
> l'air CAMS) et les alertes officielles NWS (États-Unis) ont été livrés sur
> la branche `feat/p3-air-ensemble-alerts` — voir `RAPPORT_P3_2026-12-28.md`.
> Les points ci-dessous restent ouverts pour le reste.

1. **Observations réelles de stations** (Meteostat via RapidAPI 500 req/mois,
   ou NWS États-Unis 7 jours) pour compléter la vérification ERA5 — nécessite
   une clé ou une couverture partielle et un traitement par lots.
2. **Alertes météorologiques officielles** — NWS États-Unis livré en P3 ;
   Meteoalarm pour l'Europe reste à auditer (endpoint testé le 28/12/2026 :
   HTTP 404).
3. **Prévisions d'ensemble** (Open-Meteo Ensemble API) pour une dispersion
   multi-membres — à auditer (offre commerciale).
4. **Qualité de l'air** (Open-Meteo Air Quality API / CAMS, OpenAQ) — fiche
   d'évaluation disponible dans le skill `public-api-discovery`.
5. **Historique multi-modèles** (comparer les modèles sur plusieurs jours) et
   graphiques journaliers multi-modèles (l'export CSV des métriques est livré
   en P3).
6. **Normalisation saisonnière des écarts** (normales de saison via l'archive
   ou l'API Climate) et désaisonnalisation des tendances — non promis ici.
7. **Observabilité** : métriques de cache/upstream, alerte de dépassement de
   quota, tableau de bord.

## 10. Fichiers et commits

### Commits (branche `feat/api-first-multi-source`)

| Commit | Message |
|---|---|
| `515b497` | docs: add initial API-first audit of Meteo Orpin (read-only findings) |
| `51dd9d0` | feat(providers): Open-Meteo multi-model, previous-runs and ERA5 reference connectors + validated API routes |
| `9a5feae` | fix(data): null-safe KPIs, indexed time trends, anomaly ordering, report/CSV provenance |
| `7c42eb5` | feat(ui): multi-model comparison and forecast evaluation view, provenance, staleness status |
| `4f4ef21` | test: cover connectors, evaluation metrics, multi-model and verification routes, report honesty |
| `d8dbf7c` | docs: API inventory, API-first architecture and README update |
| *(ce document)* | docs: add final API-first report |

### Fichiers créés

- `src/lib/providers/open-meteo-models.ts`, `open-meteo.ts`, `evaluation.ts`,
  `compare.ts`, `types.ts`
- `src/app/api/weather/models/route.ts`,
  `src/app/api/weather/verification/route.ts`
- `src/components/app/views/ModelsView.tsx`,
  `src/components/app/charts/ModelsChart.tsx`
- `src/lib/__tests__/providers.test.ts`,
  `tests/api/fixtures.ts`, `tests/api/models.test.ts`,
  `tests/api/verification.test.ts`
- `docs/AUDIT_API_FIRST_2026-12-28.md`, `docs/API_INVENTORY.md`,
  `docs/ARCHITECTURE_API_FIRST.md`, `docs/RAPPORT_FINAL_API_FIRST.md`

### Fichiers modifiés

- `src/lib/upstream.ts` (retry, validation Zod, erreurs typées)
- `src/app/api/weather/{forecast,historical,geocoding}/route.ts` (schémas Zod)
- `src/lib/weather.ts` (`linearTrendIndexed`, `kpiStats` null-safe, anomalies triées, `computeStability` sans valeurs valides, `generateAnalysis`, `DataProvenance`, `WeatherData.provenance`)
- `src/lib/analysis.ts` (tendance indexée, moyenne mobile, CSV avec provenance)
- `src/lib/report.ts` (provenance, N/A, mention de l'évaluation, limites)
- `src/hooks/useWeatherAnalysis.ts` (provenance à la récupération)
- `src/components/app/MeteoApp.tsx` (vue Modèles, péremption 2 h),
  `TopBar.tsx` (statut périmé), `types.ts` (vue `models`),
  `views/{OverviewView,ForecastView,ReportsView}.tsx` (provenance, lien modèles)
- `src/lib/__tests__/{analysis,report}.test.ts`, `tests/api/routes.test.ts`
- `README.md`

### État Git

- Branche de travail : `feat/api-first-multi-source`, non fusionnée, non
  poussée sans autorisation.
- `main` intact (`06282eb`).
- Aucun secret, aucune variable d'environnement ajoutée, aucune dépendance
  ajoutée (Zod, Vitest, Next.js déjà présents).
