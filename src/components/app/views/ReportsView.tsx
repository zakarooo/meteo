"use client"

import { Download, FileText, Table2 } from "lucide-react"
import { Panel, PanelHeader, Tag, KeyValue, ViewHeader } from "@/components/app/ui"
import { dailyCsv } from "@/lib/analysis"
import { formatWallDate } from "@/lib/dates"
import { generateReportHtml } from "@/lib/report"
import { buildDailyPoints, kpiStats, type WeatherData } from "@/lib/weather"

function downloadFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement("a")
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}

function safeName(city: string): string {
  return city
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "") || "localisation"
}

const COMPUTED = [
  "Moyenne arithmétique, médiane, écart-type et variance (diviseur N, statistiques de population)",
  "Minimum et maximum observés",
  "Régression linéaire par moindres carrés ordinaires : pente, ordonnée à l'origine et coefficient de détermination R²",
  "Moyenne mobile simple (fenêtre de 6 heures en vue horaire, 7 jours en vue journalière)",
  "Écarts statistiques par seuils k·σ par rapport à la moyenne de la période",
  "Agrégation mensuelle : moyennes, cumuls, extrêmes et nombre de jours",
  "Contrôle de complétude : comptage des valeurs manquantes",
  "Évaluation de prévisions passées (Previous Runs API d'Open-Meteo, J+1 à J+3) contre la réanalyse ERA5 : biais, MAE, RMSE par modèle et par échéance",
]

const NOT_COMPUTED = [
  "Aucun modèle prédictif ni apprentissage automatique : les prévisions affichées sont celles d'Open-Meteo, reproduites telles quelles",
  "Aucun intervalle de confiance, aucune probabilité calibrée ni bande d'incertitude",
  "Aucune inférence bayésienne, validation croisée ou corrélation spatiale",
  "Aucune observation de station : l'évaluation compare les prévisions à la réanalyse ERA5, pas à des mesures in situ",
  "Aucune désaisonnalisation : la tendance linéaire dépend de la fenêtre choisie",
  "Aucune alerte météorologique officielle : les écarts σ sont des signaux statistiques",
]

export function ReportsView({
  data,
  lastUpdated,
}: {
  data: WeatherData
  lastUpdated: number | null
}) {
  const daily = buildDailyPoints(data)
  const histCount = daily.filter((p) => !p.isForecast).length
  const foreCount = daily.length - histCount
  const stats = kpiStats(data)
  const dailyForecast = data.forecast?.daily
  const lastUpdatedLabel = lastUpdated
    ? new Date(lastUpdated).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" })
    : "—"

  const handleHtml = () => {
    const html = generateReportHtml(data)
    if (!html) return
    downloadFile(
      `Rapport_MeteoOrpin_${safeName(data.city)}_${stats?.periodStart}_${stats?.periodEnd}.html`,
      html,
      "text/html;charset=utf-8",
    )
  }

  const handleCsv = () => {
    downloadFile(
      `donnees_meteo_${safeName(data.city)}_${stats?.periodStart}_${stats?.periodEnd}.csv`,
      dailyCsv(data),
      "text/csv;charset=utf-8",
    )
  }

  return (
    <div>
      <ViewHeader
        title="Rapports"
        description="Vérifiez les données utilisées, la méthodologie réellement appliquée, puis exportez le rapport HTML ou les données journalières au format CSV."
        meta={
          stats ? (
            <Tag tone="info">
              {stats.periodStart} → {stats.periodEnd}
            </Tag>
          ) : null
        }
      />

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-4">
          <Panel>
            <PanelHeader
              title="Exports"
              subtitle="Les fichiers sont générés localement dans votre navigateur à partir des données chargées."
            />
            <div className="flex flex-wrap items-center gap-2 px-4 py-4">
              <button
                type="button"
                onClick={handleHtml}
                className="inline-flex h-9 items-center gap-2 rounded-md bg-cyan-500 px-3.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                <FileText className="size-3.5" aria-hidden="true" />
                Télécharger le rapport HTML
              </button>
              <button
                type="button"
                onClick={handleCsv}
                className="inline-flex h-9 items-center gap-2 rounded-md border border-border px-3.5 text-xs font-medium text-foreground transition-colors hover:bg-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Table2 className="size-3.5" aria-hidden="true" />
                Exporter les données journalières (CSV)
              </button>
            </div>
            <p className="border-t border-border/60 px-4 py-2.5 text-[11px] leading-relaxed text-muted-foreground">
              Rapport HTML : KPI, dispersion, écarts statistiques, prévisions, méthodologie,
              provenance et limites. CSV : une ligne par jour (historique et prévision), colonnes en
              °C, mm, km/h et %, source et modèle (best_match), séparateur virgule, point décimal.
            </p>
          </Panel>

          <Panel>
            <PanelHeader
              title="Méthodologie appliquée"
              subtitle="Liste exhaustive des calculs réellement effectués par l'application."
            />
            <ul className="space-y-1.5 px-4 py-3 text-xs leading-relaxed text-muted-foreground">
              {COMPUTED.map((item) => (
                <li key={item} className="flex gap-2">
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-cyan-400" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
          </Panel>

          <Panel>
            <PanelHeader
              title="Ce que l'application ne fait pas"
              subtitle="Limites explicites : aucune méthode absente du code n'est présentée comme appliquée."
            />
            <ul className="space-y-1.5 px-4 py-3 text-xs leading-relaxed text-muted-foreground">
              {NOT_COMPUTED.map((item) => (
                <li key={item} className="flex gap-2">
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-amber-400" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
          </Panel>

          <Panel>
            <PanelHeader
              title="Contenu du rapport HTML"
              subtitle="Agencement des sections du fichier exporté."
            />
            <ol className="grid gap-x-6 gap-y-1.5 px-4 py-3 text-xs text-muted-foreground sm:grid-cols-2">
              <li><span className="font-mono text-foreground">01</span> Synthèse de la période (KPI)</li>
              <li><span className="font-mono text-foreground">02</span> Contexte & dispersion observée</li>
              <li><span className="font-mono text-foreground">03</span> Écarts statistiques détectés</li>
              <li><span className="font-mono text-foreground">04</span> Prévisions Open-Meteo sur 10 jours</li>
              <li><span className="font-mono text-foreground">05</span> Méthodologie & limites</li>
              <li><span className="font-mono text-foreground">06</span> Traçabilité</li>
            </ol>
          </Panel>
        </div>

        <div className="space-y-4">
          <Panel>
            <PanelHeader title="Données utilisées" subtitle="Références exactes de l'analyse en cours." />
            <dl className="px-4 py-2">
              <KeyValue label="Localisation" value={data.city} />
              <KeyValue label="Pays" value={data.country || "—"} />
              <KeyValue
                label="Coordonnées"
                value={`${data.latitude.toFixed(4)}°, ${data.longitude.toFixed(4)}°`}
              />
              <KeyValue
                label="Période historique"
                value={stats ? `${stats.periodStart} → ${stats.periodEnd}` : "—"}
              />
              <KeyValue label="Jours observés" value={histCount} />
              <KeyValue
                label="Prévisions affichées"
                value={foreCount ? `${foreCount} jours` : "—"}
              />
              <KeyValue
                label="Horizon de prévision"
                value={
                  dailyForecast?.time.length
                    ? `${formatWallDate(dailyForecast.time[0], { day: "2-digit", month: "short" })} → ${formatWallDate(dailyForecast.time[dailyForecast.time.length - 1], { day: "2-digit", month: "short" })}`
                    : "—"
                }
              />
              <KeyValue label="Archive" value={data.provenance?.archiveProduct ?? "Open-Meteo Archive (ERA5)"} />
              <KeyValue label="Prévisions" value={data.provenance?.forecastProduct ?? "Open-Meteo Forecast"} />
              <KeyValue label="Modèle (sélection)" value={data.provenance?.modelSelection ?? "best_match"} />
              <KeyValue
                label="Données récupérées le"
                value={
                  data.provenance?.retrievedAt
                    ? new Date(data.provenance.retrievedAt).toLocaleString("fr-FR", {
                        day: "2-digit",
                        month: "2-digit",
                        hour: "2-digit",
                        minute: "2-digit",
                      })
                    : "—"
                }
              />
              <KeyValue label="Dernière actualisation" value={lastUpdatedLabel} />
            </dl>
          </Panel>

          <Panel>
            <PanelHeader title="Traçabilité" subtitle="Ce que contient chaque export." />
            <div className="flex items-start gap-2 px-4 py-3 text-[11px] leading-relaxed text-muted-foreground">
              <Download className="mt-0.5 size-3.5 shrink-0 text-cyan-300" aria-hidden="true" />
              <p>
                Le rapport HTML inclut la période, les coordonnées, la date de génération, la
                source Open-Meteo et les limites de la méthode. Le CSV conserve les dates locales
                telles que fournies par l&apos;API, avec une colonne « type » distinguant
                l&apos;historique de la prévision.
              </p>
            </div>
          </Panel>
        </div>
      </div>
    </div>
  )
}
