# Analyse de fiabilité statistique et data — Data Sense Pro

> Commit audité : `ffbfb22` · Date : 27/12/2026 · Fichiers audités : `src/lib/weather.ts` (481 l.), `src/lib/report.ts`, `src/components/weather/WeatherChart.tsx`, `src/components/weather/WeatherDashboard.tsx`, routes `src/app/api/weather/*`.
> Toutes les affirmations ci-dessous sont sourcées par lecture du code ou par requêtes réelles sur l'API en ligne. Les points non vérifiés sont signalés.

---

## 1. Distinction fondamentale : descriptif ≠ prédictif

| Ce que fait réellement le code | Ce que le code prétend |
|---|---|
| **Statistiques descriptives** sur l'historique Open-Meteo | « Data Science », « algorithme prédictif » |
| **Affichage** des prévisions Open-Meteo (10 jours) | « Notre système de prédiction intègre plusieurs approches » |
| Moyenne, écart-type (population), variance, régression linéaire OLS sur le temps, moyenne mobile simple | « Intelligence artificielle », « inférence bayésienne » |
| Seuils σ globaux sur l'historique | « Détection des anomalies saisonnières » |
| Bande `±σ` élargie linéairement | « Intervalle de confiance », « fan chart d'incertitude » |
| Trois paliers codés en dur sur σ² | « Indice de confiance 92 % » |

**Aucun modèle prédictif n'existe dans le dépôt.** Il n'y a ni entraînement, ni paramètres estimés, ni backtest, ni évaluation (MAE/RMSE), ni ensemble. Les seules « prévisions » affichées sont celles d'Open-Meteo, relayées telles quelles. C'est une application de **visualisation et d'analyse descriptive** — qualité qui s'assume très bien, à condition de ne pas la déguiser.

---

## 2. Revue fonction par fonction (`src/lib/weather.ts`)

### 2.1 `mean`, `std`, `variance` (l. 82–100) — ✅ corrects
- Filtrent `null`/`undefined`/`NaN` (via `typeof v === "number" && !Number.isNaN(v)`).
- `std` et `variance` utilisent le diviseur **N** (écart-type de population), pas N−1 (échantillon). Acceptable en descriptif ; à documenter.
- Cas vide → `0` : peut masquer une absence de données (un graphe affiche 0 au lieu de « N/A »).

### 2.2 `linearRegression` (l. 165–182) — ✅ mathématiquement correct, ⚠️ usage incomplet
- OLS sur index `i = 0..n−1` après retrait des valeurs invalides : **correct** (x moyen = (n−1)/2, dénominateur = Σ(i − x̄)², pente = Σ(x−x̄)(y−ȳ)/Σ(x−x̄)², ordonnée = ȳ − pente·x̄).
- `kpiStats` l'applique à la série complète ; `WeatherChart` l'applique aux indices valides (rang) → cohérent.
- **Manques** : pas de coefficient de détermination R², pas d'intervalle de confiance sur la pente, pas de test de significativité (p-value). Or `generateAnalysis` conclut « température moyenne stable » sans aucune de ces mesures.
- **Limite** : une tendance linéaire sur une série saisonnière (12 mois) mesure surtout l'effet de la fenêtre choisie (ex. fenêtre démarrant en hiver → pente artificielle). Aucune désaisonnalisation.

### 2.3 `movingAverage` (l. 185–191) — ⚠️ documentaire fausse
- Code : fenêtre glissante **traînante** ; sur les `window−1` premiers points, la fenêtre est partielle (la valeur 0 est sa propre moyenne) au lieu de `null`.
- Commentaire JSDoc : « valeurs null sur les bornes » → **contredit le code**.
- `WeatherChart` utilise MA(7) en journalier et MA(6) en horaire (choix arbitraire non documenté).
- En descriptif c'est utilisable, mais l'effet de bord (départ non lissé) fausse visuellement le début de la courbe.

### 2.4 `computeConfidence` (l. 200–226) — ❌ non fondé, trompeur (**S-05, P1**)
```ts
const v = variance(historical.daily.temperature_2m_mean)
if (v < 15)      { score = 92; label = 'Très élevée' }
else if (v < 30) { score = 75; label = 'Élevée' }
else             { score = 55; label = 'Modérée (Instable)' }
```
- **Preuve** : l'indice ne dépend que de la variance des températures **passées**. Aucune donnée de prévision, aucune erreur de prévision, aucune incertitude à l'horizon J+10.
- Seuils arbitraires (σ < 3,87 °C → 92 %). Pour une ville tempérée ou tropicale (ex. Antananarivo), σ des moyennes journalières annuelles ≈ 2–3 °C → score **92 %** quasi systématique ; pour une ville continentale (σ ≈ 4–6 °C) → 75/55. Le « % » n'a pas de définition probabiliste.
- **Impact** : le rapport affirme « notre modèle prédit une continuité des tendances actuelles avec un degré de certitude de 92 % ». C'est faux et vérifiable en 30 secondes par un lecteur technique.
- **Options** :
  - (a) **Assumer** : renommer « Stabilité climatique observée (σ) » et supprimer le `%` et toute mention de prédiction. Coût : 1 h.
  - (b) **Implémenter** une vraie incertitude : intervalle de prédiction calibré par backtest (voir §6) → renommer « Couverture observée des intervalles à J+k (PICP) ». Coût : 1–2 j.
- **Critère d'acceptation** : soit le mot « confiance » disparaît, soit il est adossé à une métrique calculée et testée.

### 2.5 `buildDailyPoints` / `buildHourlyPoints` — « fan chart » (l. 232–368) — ❌ non calibré (**S-06, P1**)
```ts
// journalier (prévision) : i = 0..9
const spread = stdValue * (1 + 0.35 * (i + 1))        // → 1,35σ à J+0 … 4,5σ à J+9
// horaire (prévision) : i = 0..239
const spread = stdValue * (1 + (isForecast ? 0.35 * (forecastIndex + 1) : 0))
// historique : spread = stdValue (constant)
```
- **Historique** : bande `±σ` constante autour de chaque point → présentée dans le tooltip comme « Intervalle de confiance ». C'est une plage descriptive `[x−σ, x+σ]`, pas un intervalle de confiance (qui serait `±1,96·σ/√n` pour une moyenne, ou une plage de prédiction `±1,96·σ`).
- **Prévision** : l'élargissement de `+0,35 σ` par pas est **choisi sans justification** ; en horaire, `forecastIndex` va jusqu'à 239 → à l'heure 24 : `1 + 0,35×24 = 9,4 σ` ; à l'heure 240 : `85 σ`. Sur la vue « 24h » (24 dernières heures historiques + 24 premières heures prévues), la bande du dernier point prévu vaut **±9,4 σ** autour d'une valeur issue d'un modèle Open-Meteo — l'incertitude affichée est donc plus grande que la variabilité climatique annuelle entière.
- **Incohérence** : la bande historique et la bande prévisionnelle n'ont pas la même sémantique, mais sont dessinées dans la même aire (`fill="url(#fanGrad)"`) avec un seul libellé « Intervalle de confiance ».
- **Solution** : soit renommer « plage ±σ historique » et ne pas dessiner de fan sur la prévision ; soit construire une vraie bande : résidus de prévision par horizon (J+1…J+10) estimés par backtest sur l'historique, quantiles empiriques, ou sorties d'ensemble (Open-Meteo `models=` / ECMWF ensemble) → intervalles à 50/80/90 %.

### 2.6 `detectAnomalies` (l. 390–442) — ⚠️ biais saisonnier (**S-07, P1**)
- Calcule moyenne et écart-type **globaux** sur toute la période (ex. 1 an), puis signale `|T − moy| > 1,5 σ` (température), `pluie > moy + 1,5 σ && > 2 mm`, `vent > moy + 2 σ && > 30 km/h`.
- **Problème majeur** : sans référence saisonnière, un été normal est signalé comme « pics de chaleur » et un hiver normal comme « vague de froid » ; une saison des pluies normale déclenche des « épisodes pluvieux intenses ». Ces anomalies mesurent l'écart à la moyenne annuelle, pas une anomalie climatique.
- **Troncature** : `anomalies.slice(0, 6)` garde les **6 premières chronologiquement**, pas les 6 plus fortes ou les plus récentes.
- **Libellés** : « Pics de chaleur » au pluriel pour un seul jour ; la sévérité est mappée par type (chaud = `warn`, froid = `info`, pluie = `alert`), sans graduation d'intensité.
- **Robustesse** : si `d.temperature_2m_mean[i]` vaut `null` (donnée manquante possible), `Math.abs(null − mean)` est évalué ; si la condition passe, `temp.toFixed(1)` lève une `TypeError` (non protégé, contrairement à pluie/vent où `null > 2` est faux).
- **Solution** : normales saisonnières = moyenne mobile centrée sur ±7 jours (ou même jour de l'année sur N années) ; anomalie = écart à cette normale en unités σ locales ; trier par sévérité et garder les N dernières ; afficher la date ; tests unitaires.

### 2.7 `kpiStats` (l. 444–465) — ✅ globalement correct
- Moyenne T°, humidité moyenne, cumul pluie, vent max, pente et delta de tendance (`pente × (n−1)`), bornes de période. Unités Open-Meteo par défaut : °C, %, mm, km/h → cohérentes.
- ⚠️ Libellé UI « Rafale la plus élevée » pour `wind_speed_10m_max` = vitesse **moyenne** maximale à 10 m, pas une rafale (Open-Meteo : `wind_gusts_10m_max`). Voir F-07.
- ⚠️ `trendDelta` est présenté comme « tendance +X °C sur la période » : c'est la variation estimée par la droite sur la période, pas une variation observée ; sans R²/p-value, à libeller « pente estimée ».

### 2.8 `generateAnalysis` (l. 467–480) — ❌ texte non conditionné (**S-08, P1**)
```
"L'analyse … révèle une température moyenne stable autour de X °C (moyenne mobile sur N jours)."
"Le volume … suggère une saison particulièrement humide …" (si totalRain > 200, sinon "conditions relativement sèches")
"notre algorithme prédit une continuité des tendances actuelles avec un degré de certitude de X %"
```
- « stable » est écrit **en dur**, même si la pente est forte ; « moyenne mobile » alors qu'il s'agit d'une moyenne simple ; seuil 200 mm absolu (non rapporté à la durée ni à la climatologie : 200 mm sur 1 an ≠ 200 mm sur 90 jours) ; « prédit » sans modèle ; « certitude » = heuristique §2.4.
- **Solution** : générer le texte à partir de faits mesurés (pente + R², cumul / durée, comparaison à la normale saisonnière) ou supprimer le paragraphe narratif.

---

## 3. Traitement des unités, dates et fuseaux horaires

| Sujet | Constat | Preuve | P |
|---|---|---|---|
| **Fuseau ville vs navigateur** | L'API renvoie `timezone=auto` → heures **locales à la ville sans offset** (`"2026-12-27T00:00"`), et le fuseau dans `timezone` (`Europe/Paris`, `utc_offset_seconds: 3600`). Le front fait `new Date(time)` → interprété dans le fuseau **du navigateur**, puis `toLocaleTimeString("fr-FR")`. Un utilisateur à Madagascar consultant Paris voit des heures décalées de 2 h ; les libellés de jour peuvent changer. | `weather.ts:245-252`, `WeatherDashboard.tsx:311-314,1031` ; réponse réelle forecast Paris | P1 (S-09) |
| **Dates « date-only »** | `new Date("2025-01-01")` est interprété en **UTC** ; `toLocaleDateString` utilise le fuseau navigateur → pour un utilisateur en UTC−5, le 1er janvier s'affiche « 31 déc. ». Concerne `formatDate`, `formatDateFull`, `new Date(t)` dans le rapport (l. 218) et `new Date(date)` dans les cartes/tableaux. | `weather.ts:115-128`, `report.ts:218`, `WeatherDashboard.tsx:946,1072` | P1 |
| **Dates par défaut** | `today.toISOString().split("T")[0]` → date **UTC**. À Madagascar (UTC+3), entre 00:00 et 03:00 locales, `endDate` = veille ; idem pour le 1er janvier. | `WeatherDashboard.tsx:256-261` | P2 |
| **« 24h » glissant** | `sliceHourlyPoints` prend les 24 dernières heures **historiques** (fin = `endDate`, par défaut aujourd'hui) + les 24 premières heures **prévisionnelles** (à partir d'aujourd'hui 00:00) → les deux blocs se **chevauchent** (même journée) ou présentent un trou si `endDate` est ancien. Aucune déduplication par horodatage. | `weather.ts:376-381` | P1 |
| **Unités** | Open-Meteo par défaut : °C, km/h, mm, %. Cohérent entre archive et forecast. `relative_humidity_2m_mean` journalier confirmé fourni par l'API forecast (vérifié en ligne). | réponses live | ✅ |
| **Libellé pays** | `country: location.country_code` → affiche « MG » au lieu de « Madagascar » (le champ `country` existe dans la réponse geocoding). | `WeatherDashboard.tsx:397` ; réponse geocoding réelle | P2 |
| **Nommage** | Mix `weathercode` (daily) / `weather_code` (hourly) — reflet d'Open-Meteo, correct mais fragile ; à mapper à la frontière API. | `weather.ts:8-48` | P3 |

**Recommandation transverse** : normaliser à la frontière des routes API (convertir en ISO avec offset, exposer `timezone`), et formater côté client avec `timeZone: data.timezone` (Intl) ; pour les dates seules, parser en `Date.UTC(y, m−1, d)` et formater avec `timeZone: "UTC"`.

---

## 4. Limites des données historiques et prévisionnelles

| Limite | Détail | Traitement actuel |
|---|---|---|
| **Prévision** | Open-Meteo forecast : 10 jours (`forecast_days=10`), l'incertitude réelle augmente avec l'horizon | Affichée telle quelle ; aucun avertissement de fiabilité décroissante dans l'UI ; le rapport mentionne seulement « au-delà de 7 jours… » |
| **Historique** | Archive Open-Meteo (réanalyse ERA5/ERA5-Land) : résolution ~9–25 km, pas de station locale, pas de microclimat ; les valeurs « observées » sont des réanalyses | Dites « observées » / « enregistrées » dans l'UI et le rapport → abus de langage |
| **Fraîcheur archive** | Test en ligne : archive disponible jusqu'à aujourd'hui pour Paris (2026-12-20 → 2026-12-27) ; la réanalyse peut être révisée | Aucune mention |
| **Couverture géographique** | `count=1`, pas de filtre pays → homonymes | Pas de désambiguïsation |
| **Valeurs manquantes** | Non traitées dans `detectAnomalies` (risque `TypeError`, cf. §2.6), `std`/`mean` renvoient 0 | Robustesse partielle |
| **Volume** | 5 ans demandés → 1,84 Mo de JSON (mesuré en ligne) ; pas de plafond | Aucune limite |
| **Comparaison climatologique** | Aucune normale saisonnière, aucune année de référence | Anomalies et tendances non contextualisées |

---

## 5. Ce que le rapport HTML affirme vs ce qui existe

| Affirmation (`src/lib/report.ts`) | Ligne | Présent dans le code ? |
|---|---|---|
| Moyennes mobiles sur fenêtres ajustables | 239 | ✅ `movingAverage` (fenêtres fixes 6/7) — « ajustables » abusif |
| Analyse de la variance / écart-type | 240 | ✅ |
| Détection des anomalies via seuils σ | 241 | ✅ mais non saisonnière |
| « Corrélation spatiale avec les stations météorologiques adjacentes » | 242 | ❌ **fictif** |
| « Analyse de régression linéaire : projection des tendances » | 246 | ⚠️ régression calculée, pas utilisée pour projeter ; le graphe trace la droite sur l'historique + zone prévision (la droite traverse aussi la prévision car `trend` est calculé sur tous les points valides) |
| « Inférence bayésienne : mise à jour des probabilités conditionnelles » | 247 | ❌ **fictif** |
| « Fan Chart d'incertitude : intervalle de confiance élargi avec l'horizon » | 248 | ⚠️ élargissement arbitraire, non calibré |
| « Validation croisée : comparaison avec les années précédentes » | 249 | ❌ **fictif** |
| « Le modèle ne prend pas en compte les changements climatiques soudains ou non linéaires » | 256 | ❌ il n'y a pas de modèle |
| « Les données sont synchronisées avec le fuseau horaire local et soumises à des contrôles de qualité » | 236 | ⚠️ fuseau non respecté côté affichage ; contrôles qualité Open-Meteo, pas de ce code |
| « Chaque rapport inclut les références temporelles et spatiales exactes » | 277 | ⚠️ coordonnées absentes du rapport ; fuseau absent ; période au format ISO brut |
| « Organisations institutionnelles exigeantes » | 266 | ❌ non étayé |

**Impact** : P0. **Critère d'acceptation** : `grep -riE "bayésien|validation croisée|corrélation spatiale|notre modèle" src/lib/report.ts` → 0 occurrence affirmative (les négations explicites de la section « Ce que Data Sense Pro ne fait pas » sont admises) ; chaque terme méthodologique présenté comme appliqué correspond à une fonction du dépôt.

---

## 6. À quoi ressemblerait une vraie brique prédictive (S-12, P3)

Objectif : rendre l'appui scientifique honnête et démontrable en entretien. Étape par étape, sans boîte noire :

1. **Climatologie saisonnière** (baseline) : pour chaque jour de l'année, normale = moyenne des valeurs historiques à ±7 jours sur N années (ex. 10 ans via archive) + σ locale. → « anomalie » = écart à la normale en unités σ locales.
2. **Bandes de prédiction calibrées** : sur les 365 derniers jours, simuler une prévision « naïve » (persistance ou normale + prévision Open-Meteo) et mesurer l'erreur par horizon J+1…J+10 ; prendre les quantiles empiriques 10/90 et 25/75 des résidus → fan chart à 80 % / 50 % réellement calibré.
3. **Backtest** : métriques MAE, RMSE, biais par horizon ; couverture empirique des intervalles (PICP) vs nominale (80 %) ; comparaison baseline vs prévision Open-Meteo.
4. **Optionnel** : régression quantile (pinball loss, 3 lignes avec `linearRegression` étendu ou un solveur), validation croisée temporelle (rolling-origin), ou intervalles conformels (split conformal sur les résidus).
5. **Exposition** : un endpoint `/api/analysis` qui renvoie les bandes calibrées + les métriques de backtest, affichés dans le rapport (« couverture observée 78 % pour une cible 80 %, MAE J+3 = 1,2 °C »).

**Critère d'acceptation** : un tableau de backtest chiffré, reproductible par un test, figure dans le rapport ; les libellés « intervalle de confiance 80 % » sont exacts.

---

## 7. Registre des anomalies scientifico-data

| ID | P | Anomalie | Fichier / ligne | Preuve | Impact | Correctif | Critère d'acceptation |
|---|---|---|---|---|---|---|---|
| **S-01** | P1 | « Modèle prédictif » inexistant, prévisions = Open-Meteo relayées | `report.ts:244-250`, `weather.ts:467-480` | Aucun code d'entraînement/prédiction/backtest | Crédibilité | Reformuler ou implémenter §6 | Rapport + landing sans « modèle », « prédit » pour l'existant |
| **S-02** | P2 | `std`/`variance` diviseur N ; `mean([]) = 0` masque l'absence de données | `weather.ts:82-100` | code | Valeurs 0 trompeuses | Retourner `null` si vide ; documenter N vs N−1 | tests : série vide → `null` |
| **S-03** | P2 | `movingAverage` : fenêtre partielle au début, doc dit `null` | `weather.ts:184-191` | code vs JSDoc | Début de courbe faussé | `null` tant que `i < window−1` ; MA centrée optionnelle | test : 3 premiers points null (window 3) |
| **S-04** | P2 | Régression sans R², ni IC sur la pente, ni p-value ; série non désaisonnalisée | `weather.ts:165-182,453` | code | « Tendance » non testée | Ajouter R², IC 95 %, désaisonnalisation | R² affiché, test unitaire sur série connue |
| **S-05** | P1 | Indice de confiance = 3 paliers sur variance passée | `weather.ts:200-226` | seuils 15/30 → 92/75/55 | Trompeur | Renommer « stabilité » ou calibrer | plus de `%` sans métrique |
| **S-06** | P1 | Fan chart non calibré : ±σ historique ; +0,35σ/pas en prévision (jusqu'à 9,4σ à 24 h, 85σ à 240 h) | `weather.ts:247,323-324,345` | formule | Sous/sur-estimation arbitraire | Bandes §6 ou libellé « ±σ » | bande prévision calibrée ou supprimée |
| **S-07** | P1 | Anomalies globales ignorant la saison, tronquées aux 6 premières, risque null | `weather.ts:390-442` | code | Faux positifs saisonniers | Normales ±7 j, tri sévérité | test : été normal non signalé sur série annuelle |
| **S-08** | P1 | `generateAnalysis` : « stable » en dur, « prédit », seuil 200 mm absolu | `weather.ts:467-480` | code | Texte faux | Texte conditionné aux mesures | test : pente forte → texte ≠ « stable » |
| **S-09** | P1 | Fuseaux/dates : heures locales sans offset interprétées dans le fuseau navigateur ; dates date-only UTC ; défauts `toISOString` ; « 24h » chevauche | `weather.ts:115-133,245-252,376-381`, `WeatherDashboard.tsx:256-261` | réponse API `"2026-12-27T00:00"` + `utc_offset_seconds: 3600` | Décalages jour/heure | ISO avec offset, `timeZone` ville, parsing UTC | test avec ville UTC+3 et navigateur UTC−5 |
| **S-10** | P2 | Libellés&nbsp;: « rafale » pour vent moyen max, code pays au lieu du pays, « observé » pour de la réanalyse | `WeatherDashboard.tsx:397,761,669` | code | Inexactitude | Corriger libellés/paramètres | revue de texte |
| **S-11** | P0 | Affirmations méthodologiques fictives dans le rapport | `report.ts:242,247,249` | code | Confiance | Supprimer | grep = 0 |
| **S-12** | P3 | Pas de vraie brique prédictive ni de backtest | — | — | Profondeur | §6 | backtest chiffré affiché |
| **S-13** | P3 | Pas de comparaison climatologique (normales saisonnières) | — | — | Contexte | §6.1 | normale affichée comme référence |
| **S-14** | P3 | Pas de gestion des valeurs manquantes | `weather.ts` divers | code | Robustesse | filtrage `null` systématique | tests avec trous |

---

## 8. Verdict scientifique

- **Ce qui est solide** : la lib mathématique de base est correcte (moyenne, écart-type, OLS, moyenne mobile) et bien isolée, donc facilement testable.
- **Ce qui est fragile** : tout ce qui touche à l'interprétation — confiance, fan chart, anomalies, narration, fuseaux — repose sur des choix arbitraires non documentés, non testés et parfois faux.
- **Ce qui est inacceptable pour un portfolio** : les affirmations fictives du rapport (S-11) et l'étiquette « modèle prédictif » (S-01).

**Priorité** : S-11 (P0) → S-05, S-06, S-07, S-08, S-09 (P1, ~1 journée à elles seules si l'on choisit l'option honnête « descriptif ») → S-02/03/04/10 (P2) → S-12/13/14 (P3, la vraie valeur ajoutée pour un poste de Data/Product Engineer).
