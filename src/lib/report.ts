import {
  WeatherData,
  kpiStats,
  computeStability,
  detectAnomalies,
  formatDate,
  formatDateFull,
} from "@/lib/weather"

function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
}

/** Formate un nombre ou renvoie « N/A » : aucune valeur manquante n'est remplacée par zéro. */
function fmtOrNA(value: number | null | undefined, digits: number): string {
  return typeof value === "number" && !Number.isNaN(value) ? value.toFixed(digits) : "N/A"
}

export function generateReportHtml(weatherData: WeatherData): string {
  const hist = weatherData.historical?.daily
  const fore = weatherData.forecast?.daily

  if (!hist || !fore) return ""

  const stats = kpiStats(weatherData)!
  const stability = computeStability(weatherData.historical)
  const anomalies = detectAnomalies(weatherData.historical)
  const days = hist.time.length || 1
  const rainPerDay = stats.totalRain != null ? stats.totalRain / days : null
  const safeCity = escapeHtml(weatherData.city)
  const safeCountry = escapeHtml(weatherData.country)
  const reportDate = new Date().toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  })
  const avgTemp = fmtOrNA(stats.avgTemp, 1)
  const totalRain = fmtOrNA(stats.totalRain, 1)
  const maxWind = fmtOrNA(stats.maxWind, 1)
  const avgHumidity = stats.avgHumidity != null ? stats.avgHumidity.toFixed(0) : "N/A"
  const provenance = weatherData.provenance
  const retrievedAtLabel = provenance?.retrievedAt
    ? new Date(provenance.retrievedAt).toLocaleString("fr-FR", {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : null
  const provenanceLine = provenance
    ? `Source : ${escapeHtml(provenance.provider)} · Prévisions : ${escapeHtml(provenance.forecastProduct)} · Modèle : ${escapeHtml(provenance.modelSelection)} · Récupéré le ${escapeHtml(retrievedAtLabel ?? "—")}`
    : "Source : Open-Meteo · Modèle : best_match"

  const anomalyRows = anomalies.length
    ? anomalies
        .map(
          (a) => `
        <tr>
          <td><strong>${escapeHtml(formatDateFull(a.date))}</strong></td>
          <td>${a.type === "thermal" ? "Thermique" : a.type === "rain" ? "Précipitations" : "Vent"}</td>
          <td>${escapeHtml(a.message)}</td>
        </tr>`
        )
        .join("")
    : '<tr><td colspan="3" style="text-align:center; color:#7f8c8d;">Aucune anomalie significative détectée sur la période.</td></tr>'

  const htmlContent = `
<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Rapport d'Analyse Météorologique - ${safeCity}</title>
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }

        body {
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            background: linear-gradient(135deg, #eef2f7 0%, #e8eef7 100%);
            color: #2c3e50;
            line-height: 1.6;
            padding: 20px;
        }

        .container {
            max-width: 1200px;
            margin: 0 auto;
            background: white;
            border-radius: 16px;
            box-shadow: 0 12px 40px rgba(30, 64, 175, 0.12);
            overflow: hidden;
        }

        header {
            background: linear-gradient(135deg, #0f172a 0%, #1e3a8a 55%, #0ea5e9 100%);
            color: white;
            padding: 44px;
            text-align: center;
        }

        header h1 { font-size: 30px; font-weight: 700; margin-bottom: 10px; letter-spacing: -0.5px; }
        header .location { font-size: 24px; font-weight: 600; margin-bottom: 8px; opacity: 0.95; }
        header .date { font-size: 15px; opacity: 0.9; font-weight: 500; }

        .content { padding: 40px; }

        .section { margin-bottom: 40px; }

        .section-title {
            font-size: 22px; font-weight: 700; color: #1e3a8a;
            margin-bottom: 20px; padding-bottom: 10px;
            border-bottom: 3px solid #1e3a8a;
            display: flex; align-items: center; gap: 12px;
        }

        .section-number {
            background: #1e3a8a; color: white; width: 40px; height: 40px;
            border-radius: 50%; display: flex; align-items: center;
            justify-content: center; font-weight: 700; font-size: 20px;
        }

        .kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 20px; margin-top: 20px; }
        .kpi-card { padding: 25px; border-radius: 14px; text-align: center; box-shadow: 0 4px 12px rgba(0,0,0,0.08); transition: transform 0.3s ease; }
        .kpi-card:hover { transform: translateY(-5px); }
        .kpi-card.temperature { background: linear-gradient(135deg, #ef4444, #b91c1c); color: white; }
        .kpi-card.humidity { background: linear-gradient(135deg, #06b6d4, #0e7490); color: white; }
        .kpi-card.rain { background: linear-gradient(135deg, #3b82f6, #1d4ed8); color: white; }
        .kpi-card.wind { background: linear-gradient(135deg, #64748b, #334155); color: white; }
        .kpi-title { font-size: 13px; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 10px; opacity: 0.9; }
        .kpi-value { font-size: 40px; font-weight: 700; margin-bottom: 5px; }
        .kpi-unit { font-size: 17px; font-weight: 500; }

        .confidence-box {
            background: #f8fafc; border-left: 5px solid #1e3a8a;
            padding: 25px; border-radius: 12px; margin-top: 20px;
        }
        .confidence-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 15px; }
        .confidence-score { font-size: 40px; font-weight: 700; color: ${stability.color}; white-space: nowrap; }
        .confidence-label { font-size: 18px; font-weight: 600; color: ${stability.color}; }
        .confidence-text { font-size: 15px; color: #475569; text-align: justify; }
        .confidence-text p { margin-bottom: 10px; }

        .anomaly-badge { display:inline-block; background:#fef3c7; color:#92400e; border:1px solid #fde68a; border-radius:20px; padding:4px 12px; font-size:12px; font-weight:600; margin-bottom:12px; }

        table {
            width: 100%; border-collapse: collapse; margin-top: 20px;
            box-shadow: 0 2px 8px rgba(0,0,0,0.06); border-radius: 12px; overflow: hidden;
        }
        th { background: #1e3a8a; color: white; padding: 14px; text-align: left; font-weight: 600; font-size: 13px; text-transform: uppercase; letter-spacing: 0.5px; }
        td { padding: 12px 14px; border-bottom: 1px solid #e2e8f0; font-size: 14px; }
        tbody tr:nth-child(even) { background: #f8fafc; }
        tbody tr:hover { background: #eff6ff; }
        .temp-max { color: #dc2626; font-weight: 600; }
        .temp-min { color: #2563eb; font-weight: 600; }
        .rainfall { color: #1d4ed8; font-weight: 600; }

        .methodology-text { font-size: 15px; line-height: 1.8; color: #475569; text-align: justify; }
        .methodology-text p { margin-bottom: 14px; }
        .key-points { list-style: none; padding: 0; margin: 12px 0; }
        .key-points li { padding: 8px 0; padding-left: 30px; position: relative; }
        .key-points li:before { content: "✓"; position: absolute; left: 0; color: #16a34a; font-weight: 700; font-size: 18px; }
        .methodology-box { background: #fffbeb; border-left: 4px solid #f59e0b; padding: 20px; margin: 20px 0; border-radius: 8px; }
        .institutional-box { background: #ecfdf5; border-left: 4px solid #10b981; padding: 20px; margin-top: 20px; border-radius: 8px; }

        footer { background: #0f172a; color: white; padding: 30px; text-align: center; }
        .footer-badge { display: inline-block; background: #1e3a8a; padding: 10px 25px; border-radius: 25px; font-weight: 600; font-size: 16px; margin-bottom: 15px; }
        .footer-copyright { font-size: 14px; opacity: 0.8; }

        @media print { body { background: white; padding: 0; } .container { box-shadow: none; } .section { page-break-inside: avoid; } }
        @media (max-width: 768px) {
            header { padding: 24px; }
            header h1 { font-size: 22px; }
            header .location { font-size: 17px; }
            .content { padding: 20px; }
            .section-title { font-size: 18px; }
            .kpi-value { font-size: 30px; }
            table { font-size: 12px; }
            th, td { padding: 9px 7px; }
        }
    </style>
</head>
<body>
    <div class="container">
        <header>
            <h1>Rapport d'Analyse Météorologique</h1>
            <div class="location">${safeCity}, ${safeCountry}</div>
            <div class="date">Date du rapport : ${reportDate}</div>
            <div class="date" style="margin-top:6px; font-size:13px;">Coordonnées : ${weatherData.latitude.toFixed(4)}°, ${weatherData.longitude.toFixed(4)}°</div>
            <div class="date" style="margin-top:4px; font-size:12px;">${provenanceLine}</div>
        </header>

        <div class="content">
            <div class="section">
                <div class="section-title"><div class="section-number">1</div><span>Analyse de l'Intervalle Historique</span></div>
                <div style="text-align:center; margin-bottom:20px; color:#64748b; font-style:italic;">
                    Période analysée : du ${stats.periodStart} au ${stats.periodEnd}
                </div>
                <div class="kpi-grid">
                    <div class="kpi-card temperature"><div class="kpi-title">Température Moyenne</div><div class="kpi-value">${avgTemp}<span class="kpi-unit">°C</span></div></div>
                    <div class="kpi-card humidity"><div class="kpi-title">Humidité Relative</div><div class="kpi-value">${avgHumidity}<span class="kpi-unit">%</span></div></div>
                    <div class="kpi-card rain"><div class="kpi-title">Cumul Précipitations</div><div class="kpi-value">${totalRain}<span class="kpi-unit">mm</span></div></div>
                    <div class="kpi-card wind"><div class="kpi-title">Vent moyen max (10 m)</div><div class="kpi-value">${maxWind}<span class="kpi-unit">km/h</span></div></div>
                </div>
            </div>

            <div class="section">
                <div class="section-title"><div class="section-number">2</div><span>Contexte & Dispersion Observée</span></div>
                <div class="confidence-box">
                    <div class="confidence-header">
                        <div>
                            <div style="font-size:14px; color:#64748b; margin-bottom:5px;">Écart-type des températures moyennes journalières</div>
                            <div class="confidence-label">${stability.label}</div>
                        </div>
                        <div class="confidence-score">σ = ${stability.std.toFixed(2)}°C</div>
                    </div>
                    <div class="confidence-text">
                        <p><strong>Températures :</strong> ${stats.avgTemp != null
                          ? `sur la période du ${stats.periodStart} au ${stats.periodEnd} (${days} jours), la température moyenne est de <strong>${avgTemp}°C</strong> et l'écart-type de <strong>${stability.std.toFixed(2)}°C</strong>.`
                          : "aucune température moyenne journalière valide n'est disponible sur la période."} L'écart-type mesure la dispersion des températures passées : ce n'est pas une incertitude de prévision.</p>
                        <p><strong>Précipitations :</strong> ${stats.totalRain != null && rainPerDay != null
                          ? `cumul de <strong>${totalRain} mm</strong> sur la période, soit une moyenne de <strong>${rainPerDay.toFixed(1)} mm/jour</strong>.`
                          : "aucune valeur de précipitation valide n'est disponible sur la période."}</p>
                        <p><strong>Prévisions :</strong> les prévisions à 10 jours présentées dans ce rapport sont fournies telles quelles par l'API Open-Meteo (sélection automatique <em>best_match</em>, qui combine DWD ICON, NOAA GFS, ECMWF IFS et des modèles régionaux). Elles ne sont pas produites par Météo Orpin et leur incertitude augmente avec l'horizon.</p>
                    </div>
                </div>
            </div>

            <div class="section">
                <div class="section-title"><div class="section-number">3</div><span>Écarts Statistiques Détectés</span></div>
                <span class="anomaly-badge">Écart > 1,5 σ (température, pluie) ou > 2 σ (vent) par rapport à la moyenne de la période — sans référence saisonnière</span>
                <table>
                    <thead>
                        <tr><th>Date</th><th>Type</th><th>Description</th></tr>
                    </thead>
                    <tbody>${anomalyRows}</tbody>
                </table>
            </div>

            <div class="section">
                <div class="section-title"><div class="section-number">4</div><span>Prévisions sur 10 jours</span></div>
                <div style="text-align:center; margin-bottom:15px; color:#64748b; font-style:italic;">Prévisions Open-Meteo affichées telles quelles · l'incertitude croît avec l'horizon</div>
                <table>
                    <thead>
                        <tr><th>Date</th><th>Max °C</th><th>Min °C</th><th>Pluie mm</th><th>Humidité</th></tr>
                    </thead>
                    <tbody>
                        ${fore.time.map((t, i) => {
                          const dateStr = formatDate(t)
                          const humid = fore.relative_humidity_2m_mean?.[i] ?? "—"
                          return `
                        <tr>
                            <td><strong>${dateStr}</strong></td>
                            <td class="temp-max">${fore.temperature_2m_max[i]}°C</td>
                            <td class="temp-min">${fore.temperature_2m_min[i]}°C</td>
                            <td class="rainfall">${fore.precipitation_sum[i]} mm</td>
                            <td>${humid}%</td>
                        </tr>`
                        }).join("")}
                    </tbody>
                </table>
            </div>

            <div class="section">
                <div class="section-title"><div class="section-number">5</div><span>Méthodologie & Limites</span></div>
                <div class="methodology-text">
                    <p><strong>Sources de données :</strong> Ce rapport utilise l'API publique <em>Open-Meteo</em> : l'archive de réanalyse (ERA5 / ERA5-Land, grille d'environ 9 à 25 km) pour l'historique et l'API de prévision (10 jours, sélection automatique <em>best_match</em> : DWD ICON, NOAA GFS, ECMWF IFS et modèles régionaux) pour les prévisions. Les dates et heures sont celles fournies par Open-Meteo dans le fuseau horaire de la localisation.</p>
                    <p><strong>Ce qui est réellement calculé par Météo Orpin :</strong></p>
                    <ul class="key-points">
                        <li>Moyenne, médiane, écart-type (diviseur N) et variance des séries historiques</li>
                        <li>Moyenne mobile simple (fenêtres de 6 heures ou 7 jours)</li>
                        <li>Régression linéaire par moindres carrés ordinaires (pente et R²) sur les températures, à leur position réelle dans le temps</li>
                        <li>Seuils statistiques simples pour signaler des écarts à la moyenne de la période</li>
                        <li>Plage descriptive ±σ autour des températures historiques</li>
                        <li>Évaluation de prévisions passées (vue « Modèles & évaluation ») : valeurs prédites à J+1, J+2 et J+3 par la Previous Runs API d'Open-Meteo, comparées à la réanalyse ERA5 de l'archive — biais, MAE et RMSE</li>
                    </ul>
                    <p><strong>Ce que Météo Orpin ne fait pas :</strong> l'application ne produit aucun modèle prédictif et n'entraîne aucun algorithme. Les prévisions affichées sont celles des modèles d'Open-Meteo, reproduites sans modification ; l'évaluation compare des prévisions passées à une réanalyse (pas à des observations de station). Il n'y a ni apprentissage automatique, ni validation croisée, ni calcul d'intervalle de confiance ou de probabilité calibrée.</p>
                    <div class="methodology-box">
                        <strong>Limites d'utilisation :</strong>
                        <ul class="key-points" style="margin-top:10px;">
                            <li>Les valeurs historiques sont des données de réanalyse, pas des mesures de station locale</li>
                            <li>Les prévisions proviennent d'un tiers et leur incertitude augmente fortement avec l'horizon (au-delà de 5 à 7 jours)</li>
                            <li>Les écarts signalés sont calculés par rapport à la moyenne de la période sélectionnée, sans référence saisonnière : ils ne constituent pas une détection d'anomalie climatique</li>
                            <li>Les métriques d'évaluation comparent les prévisions à une réanalyse, pas à des mesures de station ; l'échantillon (7 jours) est indicatif et aucun classement de modèles n'est établi</li>
                            <li>La tendance linéaire dépend fortement de la fenêtre choisie et n'est pas désaisonnalisée</li>
                            <li>Ce rapport est un outil de lecture de données publiques et ne remplace pas une expertise météorologique professionnelle</li>
                        </ul>
                    </div>
                </div>
            </div>

            <div class="section">
                <div class="section-title"><div class="section-number">6</div><span>Traçabilité</span></div>
                <div class="methodology-text">
                    <p><strong>Usage prévu :</strong> Ce rapport est un outil descriptif destiné à l'exploration de données météorologiques publiques (étudiants, analystes, curieux). Il ne constitue pas une source de prévision opérationnelle.</p>
                    <div class="institutional-box">
                        <strong>Transparence et reproductibilité :</strong>
                        <ul class="key-points" style="margin-top:10px;">
                            <li><strong>Sources :</strong> toutes les données proviennent d'Open-Meteo, API publique et documentée (données sous licence CC BY 4.0, attribution Open-Meteo et fournisseurs de modèles)</li>
                            <li><strong>Traçabilité :</strong> période analysée, coordonnées, produit, sélection de modèle et date de récupération sont indiqués dans ce rapport</li>
                            <li><strong>Reproductibilité :</strong> les calculs sont implémentés dans <code>src/lib/weather.ts</code> et peuvent être rejoués sur d'autres localisations ou périodes</li>
                            <li><strong>Code source :</strong> le dépôt du projet documente les fonctions utilisées et leurs limites</li>
                        </ul>
                    </div>
                </div>
            </div>
        </div>

        <footer>
            <div class="footer-badge">Météo Orpin</div>
            <div class="footer-copyright">
                © ${new Date().getFullYear()} Météo Orpin - Moteur d'Analyse Météorologique<br>
                <em style="font-size:12px; opacity:0.7;">Rapport généré automatiquement le ${reportDate}</em>
            </div>
        </footer>
    </div>
</body>
</html>
  `

  return htmlContent
}
