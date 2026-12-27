# Audit des besoins fonctionnels — Data Sense Pro

> Commit audité : `ffbfb22` · Date : 27/12/2026 · Audité en lecture seule.
> Références de lignes : arborescence locale `src/` au commit `ffbfb22`.

---

## 1. Besoin utilisateur initial

Le dépôt ne contient **aucun cahier des charges, aucune user story, aucun README produit** (le `README.md` est le README générique du scaffold « Z.ai Code Scaffold »). Le besoin se déduit donc des artefacts :

| Source | Message porté |
|---|---|
| `src/app/layout.tsx:18-30` (metadata) | « Plateforme d'analyse de données météorologiques : données historiques, prévisions avancées, fan charts de confiance et génération de rapports » |
| `src/components/landing/LandingExperience.tsx:22-55` | « Comprendre le ciel, maîtriser les données » — 4 capacités : données historiques, prévisions avancées, fan charts de confiance, rapports instantanés |
| `src/components/landing/PinnedHeadline.tsx:44-58` | « Des données brutes à l'expérience » |
| `src/lib/report.ts:263-283` | Cible « institutionnelle » : cabinets d'études, ONG, administration, entreprises |
| `DEPLOYMENT_GUIDE.md` | Nombreux fichiers internes évoquant « Météo Madagascar » (héritage) |

**Besoin reconstitué** : permettre à un utilisateur francophone (étudiant, analyste, décideur) de **consulter l'historique météorologique d'un lieu, visualiser ses tendances et anomalies, lire les prévisions à 10 jours, et exporter un rapport d'analyse** — le tout sans clé API, avec une expérience visuelle premium.

**Écart immédiat** : le besoin dit « prédictions avancées / institutions / fan charts de confiance », l'implémentation fait de la **statistique descriptive** sur des données Open-Meteo et **relaye** les prévisions Open-Meteo. Voir §4.

---

## 2. Utilisateurs cibles

| Persona | Pertinence | Adéquation actuelle |
|---|---|---|
| **Analyste / Data Analyst en herbe** | Veut explorer des séries temporelles, tester tendance/MA/anomalies | Bonne : KPI, fan chart, tendance, moyenne mobile, anomalies |
| **Étudiant / curieux météo** | Veut la météo d'une ville et un graphique lisible | Bonne pour la consultation ; parcours d'accueil perfectible |
| **Décideur / ONG / collectivité** (promis par le rapport) | Attend rigueur, traçabilité, fiabilité | **Faible** : pas de validation, rapport avec affirmations non fondées, pas d'export PDF, pas de comptes |
| **Recruteur / tech lead** (cible réelle du portfolio) | Juge la profondeur technique en 5 minutes | Mitigé : la vitrine impressionne, puis le code révèle les raccourcis (P0-01, P1-03) |
| **Développeur** | Réutiliser les API `/api/weather/*` | Non documentées, sans validation ni cache |

---

## 3. Cas d'utilisation et état réel

| # | Cas d'utilisation | État | Preuve / limites |
|---|---|---|---|
| UC-1 | Voir une landing immersive (scroll, 3D, reveals) | **Réalisé** | `LandingExperience.tsx`, `PinnedHeadline.tsx`, `HeroScene.tsx` |
| UC-2 | Rechercher une ville | **Réalisé (minimal)** | `runAnalysis` → `/api/weather/geocoding?name=` (`count=1`, pas d'autocomplétion, pas de choix parmi homonymes, pas de pays) |
| UC-3 | Choisir une période historique | **Réalisé (partiel)** | 2 `<input type="date">` ; aucune validation (ordre, date future, plage max) |
| UC-4 | Sélectionner les paramètres (temp/pluie/vent/humidité) | **Réalisé** | Chips `ParamChip`, filtre les KPI et le graphe (les stats globales restent calculées) |
| UC-5 | Lancer l'analyse (historique + prévisions) | **Réalisé** | 3 `fetch` séquentiels ; aucun contrôle `res.ok` (F-06) |
| UC-6 | Voir les KPI (T° moy., humidité, cumul pluie, vent max) | **Réalisé** | Cartes `MetricCard` ; libellé vent inexact (F-07) |
| UC-7 | Voir le graphique thermique + fan chart + tendance + MA + pluie + vent + humidité | **Réalisé** | `WeatherChart.tsx` (Recharts) ; méthodo fan chart non fondée (S-06) |
| UC-8 | Voir l'indice de confiance | **Réalisé mais trompeur** | `computeConfidence` = heuristique variance (S-05) |
| UC-9 | Voir les anomalies | **Réalisé (partiel)** | `detectAnomalies` global, 6 max (S-07) |
| UC-10 | Voir les prévisions J+1..J+5 et 48 h / 10 j | **Réalisé** | Carte J+1..J+5 (`WeatherDashboard.tsx:938-976`), onglets horaires/journaliers ; badge « aujourd'hui » erroné (F-07) |
| UC-11 | Voir la ville sur une carte | **Réalisé** | `LocationMap.tsx` (Leaflet + OSM), `ssr:false` |
| UC-12 | Télécharger un rapport d'analyse | **Réalisé (qualité à revoir)** | Blob HTML (`:412-425`) ; contenu avec affirmations fictives (P0-01) |
| UC-13 | Historique & favoris | **Réalisé (local)** | `localStorage` clé `meteo:saved`, max 8 ; pas de compte, pas de synchronisation |
| UC-14 | Basculer clair/sombre | **Réalisé** | `ThemeToggle` dans la sidebar ; `next-themes` |
| UC-15 | Aller de la landing au dashboard | **Non réalisé** | CTA `<span>` non cliquable, `pointer-events-none` (`LandingExperience.tsx:161-168`) |
| UC-16 | Comparer deux villes / périodes | **Non réalisé** | aucune fonctionnalité |
| UC-17 | Imprimer / exporter en PDF | **Non réalisé** | seul le HTML est téléchargé |
| UC-18 | Partager une analyse par URL | **Non réalisé** | tout l'état est local au composant |
| UC-19 | Être averti d'une erreur réseau / quota Open-Meteo | **Non réalisé** | `alert()` générique, erreurs upstream non détectées |
| UC-20 | Charger automatiquement une ville par défaut | **Non réalisé** | état vide « Système prêt » après la landing |

---

## 4. Fonctionnalités incomplètes, fictives ou sur-vendues

| ID | Promesse affichée | Où | Réalité dans le code | Écart | P |
|---|---|---|---|---|---|
| **F-01** | « Inférence bayésienne : mise à jour des probabilités conditionnelles » | `src/lib/report.ts:247` | Aucun calcul bayésien dans le dépôt | **Fictif** | P0 |
| **F-02** | « Validation croisée : comparaison avec les années précédentes » | `src/lib/report.ts:249` | Aucune validation croisée, aucune année antérieure simulée | **Fictif** | P0 |
| **F-03** | « Corrélation spatiale avec les stations météorologiques adjacentes » | `src/lib/report.ts:242` | Aucune station, aucune corrélation spatiale | **Fictif** | P0 |
| **F-04** | « Prévisions avancées — Modèles probabilistes multi-sources » | `LandingExperience.tsx:33-36` | Affichage direct des prévisions Open-Meteo (`forecast_days=10`), pas de modèle propre | **Sur-vendu** | P1 |
| **F-05** | « Indice de confiance … notre modèle prédit une continuité … degré de certitude 92 % » | `weather.ts:478`, `report.ts:193` | Variance des températures passées → 3 paliers codés en dur (92/75/55) | **Fictif / trompeur** | P0 |
| **F-06** | « Mode d'emploi : Système prêt » + analyse | `WeatherDashboard.tsx:375-402` | `res.ok` ignoré ; `historical` peut valoir `{"error":true,"reason":"Invalid date"}` → KPI nuls, graphe vide, **aucun message** | **Incomplet** | P1 |
| **F-07** | Libellés : « Prévisions J+1 à J+5 » avec badge « aujourd'hui » sur J+1 ; « Rafale la plus élevée » ; pays affiché | `WeatherDashboard.tsx:947,761,397` | `isToday = i === 0` sur `slice(1,6)` → marque J+1 ; `wind_speed_10m_max` = vitesse moyenne max sur 10 m, pas une rafale ; `country_code` affiché comme pays | **Inexact** | P2 |
| **F-08** | Identité produit | `package.json:2` `nextjs_tailwind_shadcn_ts`, `README.md` scaffold, `DEPLOYMENT_GUIDE.md` « Météo Madagascar » | Identité réelle : Data Sense Pro | **Incohérent** | P2 |
| **F-09** | « Pour organisations institutionnelles exigeantes » | `report.ts:266` | Pas de comptes, pas de traçabilité, pas de certification, rapport HTML local | **Sur-vendu** | P1 |
| **F-10** | CTA final « Commencer l'analyse » | `LandingExperience.tsx:161-168` | `<span>` avec `pointer-events-none` : aucun clic, aucune ancre | **Fictif** | P1 |
| **F-11** | « Fan chart d'incertitude » / « Intervalle de confiance » | `LandingExperience.tsx:37`, `WeatherChart.tsx:106` | `±σ` constant en historique et élargissement arbitraire `+0.35 σ` par pas | **Non fondé** | P1 |
| **F-12** | « Renseignez le lieu, la plage … à gauche » | `WeatherDashboard.tsx:634` | Sur mobile la sidebar est au-dessus (pas « à gauche ») | Cosmétique | P3 |

### Zoom sur F-01 à F-03 et F-09 — le rapport

Le rapport téléchargé (`report.ts`, 299 lignes) est le livrable le plus « institutionnel » du produit. Sa section 5 « Méthodologie Scientifique & Algorithme » énumère :

- ✅ réel : moyennes mobiles, variance/écart-type, détection par seuils σ, régression linéaire (présente dans `weather.ts` mais **pas utilisée dans le rapport**), fan chart `±σ` élargie.
- ❌ fictif : corrélation spatiale, inférence bayésienne, validation croisée.
- ⚠️ ambigu : « Le modèle ne prend pas en compte les changements climatiques soudains » — il n'y a pas de modèle, seulement un affichage de prévisions tierces.

**Impact métier** : un lecteur technique ou institutionnel qui ouvre le rapport constate l'absence des méthodes annoncées. Sur un portfolio, c'est le pire signal possible (crédibilité). **Solution** : réécrire la section méthodologie pour décrire exactement ce qui est calculé (statistiques descriptives, seuils σ, prévisions Open-Meteo affichées telles quelles), et/ou implémenter réellement une des méthodes (voir `ANALYSE_FIABILITE_STATISTIQUE.md`, S-12). **Critère d'acceptation** : aucune phrase du rapport ne présente comme appliquée une méthode absente du code ; audit grep des termes « bayésien », « validation croisée », « corrélation spatiale » = 0 occurrence affirmative (négations explicites admises dans « Ce que Data Sense Pro ne fait pas »).

---

## 5. Parcours utilisateur réel (vérifié dans le code)

```
Arrivée sur /
 └─ Landing (client component)
     ├─ Hero (framer-motion) ................ 100vh
     ├─ PinnedHeadline + Canvas 3D ......... 400vh (pin)
     ├─ Capacités (4 cartes glass) ......... ~1 écran
     └─ CTA « Commencer l'analyse » ........ inerte (F-10)
 └─ WeatherDashboard (toujours rendu, sous la landing)
     ├─ Sidebar : ville (défaut Antananarivo), startDate = J-1an, endDate = aujourd'hui
     ├─ Bouton « Générer l'analyse »
     │    ├─ GET /api/weather/geocoding?name=
     │    ├─ GET /api/weather/historical?latitude&longitude&start_date&end_date
     │    └─ GET /api/weather/forecast?latitude&longitude
     ├─ Rendu : hero ville + météo actuelle, 4 KPI, fan chart, confiance, analyse,
     │          J+1..J+5, carte, tableaux 48h / 10j, bouton rapport
     └─ Favoris en localStorage (max 8)
```

**Frottements constatés** :
- Le premier écran utile pour l'analyse (le dashboard) est situé après ~5–6 hauteurs d'écran de landing ; aucun CTA n'y mène.
- Aucune analyse n'est préchargée ; l'état vide demande 1 clic.
- Les erreurs (ville introuvable, date invalide, Open-Meteo indisponible) passent par `window.alert`.
- Sur mobile, la sidebar s'empile avant le dashboard (comportement correct mais long).

---

## 6. Anomalies fonctionnelles détaillées

### F-06 — Erreurs silencieuses et dashboard vide — P1
- **Fichier** : `src/components/weather/WeatherDashboard.tsx:375-402`
- **Problème** : `histRes.json()` et `foreRes.json()` sont stockés sans vérifier `res.ok` ni la présence de `error: true` (Open-Meteo renvoie les erreurs avec HTTP 200). Un payload d'erreur devient `weatherData.historical`.
- **Preuve** : en ligne, `GET /api/weather/historical?latitude=48.85&longitude=2.35&start_date=2025-13-45&end_date=2025-01-01` → `HTTP 200 {"reason":"Invalid date","error":true}`. Le dashboard affiche alors KPI vides, graphe vide, aucun message.
- **Impact** : utilisateur perdu, croit à un bug ; favoris enregistrés pour une analyse invalide.
- **Solution** : helper `fetchJson` qui lève une erreur si `!res.ok || data.error` ; états `error`/`empty` ; toast Sonner déjà installé ; validation `startDate <= endDate`, date ≤ aujourd'hui.
- **Critère d'acceptation** : une date invalide ou inverse affiche un message explicite et ne remplace pas l'analyse courante ; test unitaire sur le helper.

### F-07 — Libellés inexacts — P2
- **Fichier** : `WeatherDashboard.tsx:944-947, 761, 397`
- **Problème / preuve** : `slice(1, 6)` puis `const isToday = i === 0` → le badge « aujourd'hui » s'applique à J+1 ; `caption="Rafale la plus élevée enregistrée"` pour `wind_speed_10m_max` (vitesse moyenne maximale sur 10 m, pas rafale) ; `country: location.country_code` affiche « MG » au lieu de « Madagascar ».
- **Impact** : perte de confiance, inexactitude météo.
- **Solution** : `isToday` sur la date du jour réelle (`forecast.daily.time[0]`) ; libellé « Vent moyen max (10 m) » ou demander `wind_gusts_10m_max` ; utiliser `country` (nom complet) de la géocodification.
- **Critère d'acceptation** : badge sur l'index 0 ; libellé conforme au paramètre Open-Meteo ; pays en toutes lettres.

### F-10 — CTA de landing inerte — P1
- **Fichier** : `src/components/landing/LandingExperience.tsx:161-168`
- **Problème** : bouton visuel `<span className="pointer-events-none …">Commencer l'analyse</span>`.
- **Impact** : le principal appel à l'action de la landing ne fait rien.
- **Solution** : `<a href="#dashboard">` + `id="dashboard"` sur la section dashboard ; respecter le smooth scroll Lenis ; accessible au clavier.
- **Critère d'acceptation** : clic ou Entrée sur le CTA amène au dashboard ; test manuel.

### F-13 — Pas d'auto-chargement / état initial — P2
- **Fichier** : `WeatherDashboard.tsx:250-270, 622-645`
- **Problème** : `weatherData` démarre `null` ; l'utilisateur doit cliquer.
- **Impact** : première impression mitigée après la landing.
- **Solution** : précharger Antananarivo (ou la dernière ville du localStorage) au montage, avec `Suspense`/skeleton ; option `autoLoad`.
- **Critère d'acceptation** : le dashboard affiche des données sans clic dans < 2 s sur réseau correct.

### F-14 — Géocodage sans désambiguïsation — P2
- **Fichier** : `src/app/api/weather/geocoding/route.ts:13`
- **Problème** : `count=1` ; « Springfield », « Paris » (FR/US) etc. → premier résultat arbitraire ; pas de pays, pas de suggestions.
- **Impact** : analyses sur la mauvaise ville, silencieusement.
- **Solution** : `count=5`, retour liste, combobox ; afficher `admin1`, `country`.
- **Critère d'acceptation** : l'utilisateur voit au moins 3 candidats et leur pays avant de choisir.

### F-15 — Favoris limités au navigateur — P3
- **Fichier** : `WeatherDashboard.tsx:272-283`
- **Problème** : `localStorage` uniquement, max 8, pas de compte, pas de partage.
- **Impact** : promesse « plateforme » limitée.
- **Solution** : assumer le local-first (documenté) ou ajouter persistance (Vercel KV/Postgres) — voir P3-02.
- **Critère d'acceptation** : décision documentée dans le README.

---

## 7. Écarts promesses commerciales ↔ capacités réelles (synthèse)

| Promesse | Réalité | Verdict |
|---|---|---|
| Landing « niveau Apple » (3D, scroll) | Lenis + GSAP + R3F effectivement implémentés | ✅ Tenue |
| « Analyse de données météorologiques » | KPI, graphe, anomalies, tendance, MA | ✅ Tenue (descriptif) |
| « Prévisions avancées / modèles probabilistes multi-sources » | Affichage des prévisions Open-Meteo | ⚠️ Reformuler |
| « Fan charts de confiance » | Bande `±σ` non calibrée | ⚠️ Reformuler ou corriger |
| « Indice de confiance 92 % » | Seuils sur variance | ❌ Trompeur |
| « Inférence bayésienne », « validation croisée », « corrélation spatiale » | Inexistants | ❌ Fictif — à supprimer |
| « Organisations institutionnelles » | Pas de comptes, pas de traçabilité, pas de PDF | ❌ Sur-vendu |
| « Rapports instantanés » | Téléchargement HTML local | ✅ Tenue (qualité à revoir) |
| « Gratuit, sans clé API » | Open-Meteo sans clé | ✅ Tenue |
| « Data Sense Pro — Data Science » | Statistiques descriptives | ⚠️ À nuancer |

---

## 8. Recommandations fonctionnelles priorisées

1. **P0** — Réécrire le rapport et les textes (analyse, landing, metadata) pour ne promettre que ce qui est calculé. (F-01→F-05, F-09, F-11)
2. **P1** — Rendre le CTA fonctionnel, gérer les erreurs, valider les dates, corriger les libellés. (F-06, F-07, F-10)
3. **P2** — Auto-chargement, autocomplétion de ville, libellés exacts, identité produit unifiée. (F-07, F-08, F-13, F-14)
4. **P3** — Comptes/partage, PDF, comparaisons, vraie prévision (voir S-12).

**Définition de « terminé » fonctionnel pour le portfolio** : un recruteur ouvre le site, comprend en 10 s ce que fait le produit, atteint le dashboard en 1 clic, obtient une analyse en < 2 s sur une ville, télécharge un rapport dont chaque phrase est vraie et vérifiable dans le code.
