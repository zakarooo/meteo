"use client"

import { Panel, PanelHeader, Tag, KeyValue, ViewHeader } from "@/components/app/ui"
import type { ViewKey } from "@/components/app/types"
import { formatSigned, formatValue, historicalTrend, summarize } from "@/lib/analysis"
import { formatWallDate, formatWallTime } from "@/lib/dates"
import {
  buildDailyPoints,
  detectAnomalies,
  getWeatherLabel,
  kpiStats,
  windDirectionLabel,
  type WeatherData,
} from "@/lib/weather"

interface OverviewViewProps {
  data: WeatherData
  onNavigate: (view: ViewKey) => void
}

function isNum(value: number | null | undefined): value is number {
  return typeof value === "number" && !Number.isNaN(value)
}

function MetricCard({
  label,
  value,
  unit,
  context,
}: {
  label: string
  value: string
  unit?: string
  context: string
}) {
  return (
    <div className="rounded-lg border border-border bg-card px-4 py-3">
      <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
        {label}
      </div>
      <div className="mt-1.5 flex items-baseline gap-1.5">
        <span className="font-mono text-[26px] font-semibold leading-none tracking-tight text-foreground">
          {value}
        </span>
        {unit ? (
          <span className="text-xs font-medium text-muted-foreground">{unit}</span>
        ) : null}
      </div>
      <p className="mt-2 text-[11px] leading-snug text-muted-foreground">{context}</p>
    </div>
  )
}

export function OverviewView({ data, onNavigate }: OverviewViewProps) {
  const current = data.forecast?.current
  const daily = data.forecast?.daily
  const hourly = data.forecast?.hourly
  const stats = kpiStats(data)
  const dailyPoints = buildDailyPoints(data)
  const histPoints = dailyPoints.filter((p) => !p.isForecast)
  const tempSummary = summarize(histPoints.map((p) => p.temp))
  const trend = historicalTrend(dailyPoints, "temp")
  const anomalies = detectAnomalies(data.historical)
  const rainyDays = data.historical
    ? data.historical.daily.precipitation_sum.filter((v) => isNum(v) && v >= 1).length
    : null

  const todayMax = daily?.temperature_2m_max?.[0]
  const todayMin = daily?.temperature_2m_min?.[0]

  const hourKey = current?.time ? current.time.slice(0, 13) : null
  const hourIndex = hourKey && hourly ? hourly.time.findIndex((t) => t.startsWith(hourKey)) : -1
  const uvNow = hourIndex >= 0 ? hourly?.uv_index?.[hourIndex] : null
  const uvMaxToday = daily?.uv_index_max?.[0] ?? null
  const visibilityM = hourIndex >= 0 ? hourly?.visibility?.[hourIndex] : null

  const windDir = current?.wind_direction_10m
  const gust = current?.wind_gusts_10m

  const windContext = isNum(windDir)
    ? `Direction ${windDirectionLabel(windDir)} (${Math.round(windDir)}°)${isNum(gust) ? ` · rafales ${formatValue(gust, 0)} km/h` : ""}`
    : "Direction non disponible"

  return (
    <div>
      <ViewHeader
        title="Vue d'ensemble"
        description="Conditions actuelles observées ou prévues à l'heure courante, synthèse statistique de la période historique chargée et signaux détectés."
        meta={
          stats ? (
            <>
              <Tag tone="info">
                Période {stats.periodStart} → {stats.periodEnd}
              </Tag>
              <Tag>{histPoints.length} jours</Tag>
            </>
          ) : null
        }
      />

      {current ? (
        <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
          <span className="font-medium text-foreground">
            {getWeatherLabel(current.weather_code)}
          </span>
          <Tag tone="info">Actuel · {formatWallTime(current.time)}</Tag>
          {isNum(current.cloud_cover) ? (
            <Tag>Nuages {Math.round(current.cloud_cover)} %</Tag>
          ) : null}
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <MetricCard
          label="Température actuelle"
          value={formatValue(current?.temperature_2m, 1)}
          unit="°C"
          context={
            isNum(todayMin) && isNum(todayMax)
              ? `Aujourd'hui : min ${formatValue(todayMin, 1)} °C · max ${formatValue(todayMax, 1)} °C`
              : "Non disponible"
          }
        />
        <MetricCard
          label="Température ressentie"
          value={formatValue(current?.apparent_temperature, 1)}
          unit="°C"
          context={current ? "Ressenti calculé par Open-Meteo" : "Non disponible"}
        />
        <MetricCard
          label="Humidité relative"
          value={formatValue(current?.relative_humidity_2m, 0)}
          unit="%"
          context={
            isNum(stats?.avgHumidity)
              ? `Moyenne sur la période : ${formatValue(stats?.avgHumidity, 0)} %`
              : "Moyenne de période non disponible"
          }
        />
        <MetricCard
          label="Pression (niveau mer)"
          value={formatValue(current?.pressure_msl, 1)}
          unit="hPa"
          context="Pression ramenée au niveau moyen de la mer"
        />
        <MetricCard
          label="Vent à 10 m"
          value={formatValue(current?.wind_speed_10m, 1)}
          unit="km/h"
          context={current ? windContext : "Non disponible"}
        />
        <MetricCard
          label="Précipitations"
          value={formatValue(current?.precipitation, 1)}
          unit="mm"
          context={
            isNum(stats?.totalRain)
              ? `Dernière heure · cumul période ${formatValue(stats.totalRain, 1)} mm`
              : "Dernière heure"
          }
        />
        <MetricCard
          label="Indice UV"
          value={formatValue(uvNow, 1)}
          unit="UV"
          context={
            isNum(uvNow)
              ? `Heure actuelle${isNum(uvMaxToday) ? ` · max du jour ${formatValue(uvMaxToday, 1)}` : ""}`
              : "Non disponible pour cette localisation"
          }
        />
        <MetricCard
          label="Visibilité"
          value={isNum(visibilityM) ? formatValue(visibilityM / 1000, 1) : "—"}
          unit="km"
          context={isNum(visibilityM) ? "Visibilité horizontale · heure actuelle" : "Non disponible"}
        />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <Panel>
          <PanelHeader
            title="Synthèse statistique de la période"
            subtitle="Statistiques descriptives calculées sur les données journalières historiques."
            right={
              <button
                type="button"
                onClick={() => onNavigate("analysis")}
                className="rounded text-[11px] font-medium text-cyan-300 hover:text-cyan-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Ouvrir l&apos;analyse
              </button>
            }
          />
          {stats ? (
            <dl className="px-4 py-2">
              <KeyValue
                label="Période historique"
                value={`${stats.periodStart} → ${stats.periodEnd}`}
              />
              <KeyValue label="Jours analysés" value={histPoints.length} />
              <KeyValue
                label="Température moyenne"
                value={isNum(tempSummary.mean) ? formatValue(tempSummary.mean, 1) : "—"}
                sub="°C"
              />
              <KeyValue
                label="Médiane"
                value={isNum(tempSummary.median) ? formatValue(tempSummary.median, 1) : "—"}
                sub="°C"
              />
              <KeyValue
                label="Écart-type (σ) / variance"
                value={
                  isNum(tempSummary.std) && isNum(tempSummary.variance)
                    ? `${formatValue(tempSummary.std, 2)} °C / ${formatValue(tempSummary.variance, 2)}`
                    : "—"
                }
              />
              <KeyValue
                label="Minimum / maximum"
                value={
                  isNum(tempSummary.min) && isNum(tempSummary.max)
                    ? `${formatValue(tempSummary.min, 1)} / ${formatValue(tempSummary.max, 1)} °C`
                    : "—"
                }
              />
              <KeyValue
                label="Tendance linéaire (OLS)"
                value={
                  trend.n >= 2
                    ? `${formatSigned(trend.delta, 2)} °C · R² = ${trend.r2.toFixed(2)}`
                    : "—"
                }
                sub={trend.n >= 2 ? `n = ${trend.n} j` : undefined}
              />
              <KeyValue
                label="Cumul de précipitations"
                value={isNum(stats.totalRain) ? formatValue(stats.totalRain, 1) : "—"}
                sub="mm"
              />
              <KeyValue
                label="Jours de pluie (≥ 1 mm)"
                value={rainyDays != null ? `${rainyDays} j` : "—"}
              />
              <KeyValue
                label="Vent moyen max à 10 m"
                value={isNum(stats.maxWind) ? formatValue(stats.maxWind, 1) : "—"}
                sub="km/h"
              />
            </dl>
          ) : (
            <p className="px-4 py-4 text-xs text-muted-foreground">
              Aucune donnée historique disponible.
            </p>
          )}
        </Panel>

        <Panel>
          <PanelHeader
            title="Localisation & contexte"
            subtitle="Références spatiales et temporelles de l'analyse en cours."
          />
          <dl className="px-4 py-2">
            <KeyValue label="Localisation" value={data.city} />
            <KeyValue label="Pays" value={data.country || "—"} />
            <KeyValue
              label="Coordonnées"
              value={`${data.latitude.toFixed(4)}°, ${data.longitude.toFixed(4)}°`}
            />
            <KeyValue label="Fuseau horaire" value={data.timezone ?? "—"} />
            <KeyValue
              label="Élévation"
              value={data.elevation != null ? `${Math.round(data.elevation)} m` : "—"}
            />
            <KeyValue label="Condition actuelle" value={getWeatherLabel(current?.weather_code)} />
            <KeyValue
              label="Heure locale de l'observation"
              value={current?.time ? `${formatWallDate(current.time, { weekday: "short", day: "2-digit", month: "short" })} · ${formatWallTime(current.time)}` : "—"}
            />
            <KeyValue
              label="Horizon de prévision"
              value={daily?.time.length ? `${daily.time.length} jours (Open-Meteo)` : "—"}
            />
            <KeyValue
              label="Prévision par défaut"
              value={`${data.provenance?.modelSelection ?? "best_match"} · ${data.provenance?.provider ?? "Open-Meteo"}`}
            />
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
          </dl>
        </Panel>

        <Panel>
          <PanelHeader
            title="Signaux & qualité des données"
            subtitle="Écarts statistiques à la moyenne de la période. Il ne s'agit pas d'alertes météorologiques officielles."
            right={
              <button
                type="button"
                onClick={() => onNavigate("anomalies")}
                className="rounded text-[11px] font-medium text-cyan-300 hover:text-cyan-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Voir les anomalies
              </button>
            }
          />
          <div className="space-y-4 px-4 py-3">
            <div>
              <div className="mb-2 flex items-center gap-2">
                <span className="text-xs text-muted-foreground">Écarts détectés</span>
                <Tag tone={anomalies.length ? "warn" : "ok"}>
                  {anomalies.length ? `${anomalies.length} signalé(s)` : "Aucun"}
                </Tag>
              </div>
              {anomalies.length ? (
                <ul className="space-y-1.5">
                  {anomalies.slice(0, 4).map((a) => (
                    <li
                      key={`${a.date}-${a.type}`}
                      className="flex items-center justify-between gap-3 rounded-md border border-border/70 bg-background/40 px-2.5 py-1.5 text-[11px]"
                    >
                      <span className="truncate text-muted-foreground">
                        <span className="font-mono text-foreground">{a.date}</span> · {a.variable}
                      </span>
                      <span className="shrink-0 font-mono text-muted-foreground">
                        {formatValue(a.observed, 1)} {a.unit}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[11px] leading-relaxed text-muted-foreground">
                  Aucun écart supérieur aux seuils (1,5 σ température/pluie, 2 σ vent) sur la
                  période sélectionnée.
                </p>
              )}
            </div>

            <div className="border-t border-border/60 pt-3 text-[11px] leading-relaxed text-muted-foreground">
              <p>
                <span className="font-medium text-foreground">Méthode :</span> écart à la moyenne
                de la période, sans référence saisonnière. Une anomalie statistique n&apos;est pas
                une alerte météorologique officielle.
              </p>
              <p className="mt-2">
                <span className="font-medium text-foreground">Prévisions :</span> fournies telles
                quelles par Open-Meteo (sélection automatique best_match, horizon 10 jours). Aucune
                incertitude n&apos;est calculée par l&apos;application. La vue « Modèles &amp;
                évaluation » compare quatre modèles et mesure les erreurs passées face à la
                réanalyse ERA5.
              </p>
            </div>
          </div>
        </Panel>
      </div>
    </div>
  )
}
