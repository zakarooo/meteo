"use client"

import { useMemo } from "react"
import { Loader2 } from "lucide-react"
import { SeriesChart } from "@/components/app/charts/SeriesChart"
import { Panel, PanelHeader, Tag, ViewHeader } from "@/components/app/ui"
import type { ComparisonState, Preferences } from "@/components/app/types"
import {
  addTrendAndMovingAverage,
  buildSeriesRows,
  formatSigned,
  formatValue,
  historicalTrend,
  selectSeries,
  summarize,
  VARIABLES,
  type SeriesRow,
  type VariableKey,
} from "@/lib/analysis"
import {
  buildDailyPoints,
  buildHourlyPoints,
  type TimeRange,
  type WeatherData,
} from "@/lib/weather"
import { cn } from "@/lib/utils"

const RANGE_OPTIONS: Array<{ value: TimeRange; label: string }> = [
  { value: "24h", label: "24 h" },
  { value: "7j", label: "7 j" },
  { value: "30j", label: "30 j" },
  { value: "90j", label: "90 j" },
  { value: "tout", label: "Tout" },
]

function RangeTabs({
  value,
  onChange,
}: {
  value: TimeRange
  onChange: (range: TimeRange) => void
}) {
  return (
    <div
      role="group"
      aria-label="Période affichée sur les graphiques"
      className="flex flex-wrap items-center gap-1 rounded-md border border-border bg-card p-1"
    >
      {RANGE_OPTIONS.map((option) => {
        const selected = value === option.value
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(option.value)}
            className={cn(
              "rounded px-2.5 py-1 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              selected
                ? "bg-cyan-500/15 text-cyan-200"
                : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
            )}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}

function summaryLine(rows: SeriesRow[], unit: string, digits = 1): string {
  const stats = summarize(rows.filter((r) => !r.isForecast).map((r) => r.hist))
  if (!stats.n) return "Aucune valeur historique sur cette plage."
  return `Moyenne ${formatValue(stats.mean, digits)} ${unit} · médiane ${formatValue(stats.median, digits)} · σ ${formatValue(stats.std, digits)} · min ${formatValue(stats.min, digits)} / max ${formatValue(stats.max, digits)} · n = ${stats.n}`
}

export interface AnalysisViewProps {
  data: WeatherData
  range: TimeRange
  onRangeChange: (range: TimeRange) => void
  prefs: Preferences
  onPrefsChange: (patch: Partial<Preferences>) => void
  comparison: ComparisonState
  onToggleCompare: () => void
  onRetryCompare: () => void
}

export function AnalysisView({
  data,
  range,
  onRangeChange,
  prefs,
  onPrefsChange,
  comparison,
  onToggleCompare,
  onRetryCompare,
}: AnalysisViewProps) {
  const selection = useMemo(() => selectSeries(data, range), [data, range])

  const comparisonPoints = useMemo(() => {
    if (!comparison.enabled || !comparison.historical) return null
    const previous: WeatherData = { ...data, historical: comparison.historical, forecast: null }
    return selection.granularity === "hourly"
      ? buildHourlyPoints(previous)
      : buildDailyPoints(previous)
  }, [comparison.enabled, comparison.historical, data, selection.granularity])

  const series = useMemo(() => {
    const build = (variable: VariableKey) => {
      const rows = buildSeriesRows(selection.points, variable, comparisonPoints)
      return variable === "temp" && (prefs.showTrend || prefs.showMovingAverage)
        ? addTrendAndMovingAverage(rows, VARIABLES.temp.movingWindow[selection.granularity])
        : rows
    }
    return {
      temp: build("temp"),
      rain: build("rain"),
      wind: build("wind"),
      humidity: build("humidity"),
    }
  }, [selection, comparisonPoints, prefs.showTrend, prefs.showMovingAverage])

  const trend = useMemo(() => historicalTrend(selection.points, "temp"), [selection])

  const showCompare =
    comparison.enabled && comparison.historical != null && comparisonPoints != null
  const showForecast = prefs.showForecast
  const granularityLabel = selection.granularity === "hourly" ? "horaire" : "journalière"
  const decimalsForHumidity = 0

  return (
    <div>
      <ViewHeader
        title="Analyse météorologique"
        description="Une variable par graphique : température, précipitations, humidité et vent ne sont jamais superposés. Chaque graphique dispose de son unité, de sa légende et d'un tableau de données accessible."
        meta={<RangeTabs value={range} onChange={onRangeChange} />}
      />

      <Panel className="mb-4">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5">
          <p className="text-[11px] text-muted-foreground">
            Affichage : <span className="text-foreground">{selection.caption}</span>
            <span className="ml-2 font-mono uppercase tracking-wider">· {granularityLabel}</span>
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {comparison.enabled && comparison.label && !comparison.error ? (
              <Tag tone="neutral">Période précédente : {comparison.label}</Tag>
            ) : null}
            {comparison.loading ? (
              <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
                <Loader2 className="size-3 animate-spin" aria-hidden="true" />
                Chargement de la période précédente…
              </span>
            ) : null}
            {comparison.error ? (
              <span className="text-[11px] text-rose-300">
                {comparison.error}{" "}
                <button
                  type="button"
                  onClick={onRetryCompare}
                  className="underline underline-offset-2 hover:text-rose-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Réessayer
                </button>
              </span>
            ) : null}
            <button
              type="button"
              aria-pressed={comparison.enabled}
              onClick={onToggleCompare}
              className={cn(
                "rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                comparison.enabled
                  ? "border-slate-400/40 bg-slate-400/10 text-slate-200"
                  : "border-border text-muted-foreground hover:bg-accent/60 hover:text-foreground",
              )}
            >
              {comparison.enabled ? "Masquer la période précédente" : "Comparer à la période précédente"}
            </button>
          </div>
        </div>
        {comparison.enabled ? (
          <p className="border-t border-border/60 px-4 py-2 text-[11px] leading-relaxed text-muted-foreground">
            La courbe « période précédente » (tirets gris) représente la même variable sur la
            période historique immédiatement antérieure, de même durée, alignée par rang. Elle
            provient d&apos;un second appel à l&apos;archive Open-Meteo au moment de l&apos;activation.
          </p>
        ) : null}
      </Panel>

      <div className="grid gap-4 xl:grid-cols-2">
        <Panel>
          <PanelHeader
            title={`${VARIABLES.temp.label} (${VARIABLES.temp.unit})`}
            subtitle={VARIABLES.temp.description}
            right={
              <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
                <label className="flex cursor-pointer items-center gap-1.5">
                  <input
                    type="checkbox"
                    className="size-3.5 accent-pink-400"
                    checked={prefs.showTrend}
                    onChange={(event) => onPrefsChange({ showTrend: event.target.checked })}
                  />
                  Tendance
                </label>
                <label className="flex cursor-pointer items-center gap-1.5">
                  <input
                    type="checkbox"
                    className="size-3.5 accent-emerald-400"
                    checked={prefs.showMovingAverage}
                    onChange={(event) =>
                      onPrefsChange({ showMovingAverage: event.target.checked })
                    }
                  />
                  Moyenne mobile
                </label>
              </div>
            }
          />
          <div className="px-4 py-3">
            <p className="mb-2 font-mono text-[11px] text-muted-foreground">
              {summaryLine(series.temp, VARIABLES.temp.unit, 1)}
            </p>
            <SeriesChart
              rows={series.temp}
              unit={VARIABLES.temp.unit}
              color={VARIABLES.temp.color}
              kind="line"
              showForecast={showForecast}
              showCompare={showCompare}
              showTrend={prefs.showTrend}
              showMa={prefs.showMovingAverage}
              tableLabel="Données — température"
              tableOpen={prefs.tablesOpen}
              ariaLabel={`Graphique de la température en degrés Celsius — ${selection.caption}`}
            />
            {prefs.showTrend ? (
              <p className="mt-2 text-[11px] text-muted-foreground">
                {trend.n >= 2 ? (
                  <>
                    Tendance linéaire (moindres carrés ordinaires, observations seules) :{" "}
                    <span className="font-mono text-foreground">
                      {formatSigned(trend.delta, 2)} °C
                    </span>{" "}
                    sur la période affichée · R² ={" "}
                    <span className="font-mono text-foreground">{trend.r2.toFixed(2)}</span> · n ={" "}
                    {trend.n}. Une tendance linéaire décrit la période, elle ne prédit rien.
                  </>
                ) : (
                  "Tendance non calculable : moins de deux observations sur la plage affichée."
                )}
              </p>
            ) : null}
          </div>
        </Panel>

        <Panel>
          <PanelHeader
            title={`${VARIABLES.rain.label} (${VARIABLES.rain.unit})`}
            subtitle={VARIABLES.rain.description}
          />
          <div className="px-4 py-3">
            <p className="mb-2 font-mono text-[11px] text-muted-foreground">
              {summaryLine(series.rain, VARIABLES.rain.unit, 1)}
            </p>
            <SeriesChart
              rows={series.rain}
              unit={VARIABLES.rain.unit}
              color={VARIABLES.rain.color}
              kind="bar"
              decimals={1}
              domain={[0, "auto"]}
              showForecast={showForecast}
              showCompare={showCompare}
              tableLabel="Données — précipitations"
              tableOpen={prefs.tablesOpen}
              ariaLabel={`Graphique des précipitations en millimètres — ${selection.caption}`}
            />
          </div>
        </Panel>

        <Panel>
          <PanelHeader
            title={`${VARIABLES.humidity.label} (${VARIABLES.humidity.unit})`}
            subtitle={VARIABLES.humidity.description}
          />
          <div className="px-4 py-3">
            <p className="mb-2 font-mono text-[11px] text-muted-foreground">
              {summaryLine(series.humidity, VARIABLES.humidity.unit, decimalsForHumidity)}
            </p>
            <SeriesChart
              rows={series.humidity}
              unit={VARIABLES.humidity.unit}
              color={VARIABLES.humidity.color}
              kind="line"
              decimals={decimalsForHumidity}
              domain={[0, 100]}
              showForecast={showForecast}
              showCompare={showCompare}
              tableLabel="Données — humidité relative"
              tableOpen={prefs.tablesOpen}
              ariaLabel={`Graphique de l'humidité relative en pourcentage — ${selection.caption}`}
            />
          </div>
        </Panel>

        <Panel>
          <PanelHeader
            title={`${VARIABLES.wind.label} (${VARIABLES.wind.unit})`}
            subtitle={VARIABLES.wind.description}
          />
          <div className="px-4 py-3">
            <p className="mb-2 font-mono text-[11px] text-muted-foreground">
              {summaryLine(series.wind, VARIABLES.wind.unit, 1)}
            </p>
            <SeriesChart
              rows={series.wind}
              unit={VARIABLES.wind.unit}
              color={VARIABLES.wind.color}
              kind="line"
              decimals={1}
              domain={[0, "auto"]}
              showForecast={showForecast}
              showCompare={showCompare}
              tableLabel="Données — vent"
              tableOpen={prefs.tablesOpen}
              ariaLabel={`Graphique du vent en kilomètres par heure — ${selection.caption}`}
            />
          </div>
        </Panel>
      </div>

      <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
        Les prévisions (tirets violets) sont les valeurs fournies par l&apos;API Open-Meteo, sans
        recalcul ni bande d&apos;incertitude. La moyenne mobile (fenêtre {VARIABLES.temp.movingWindow[selection.granularity]} points)
        et la tendance linéaire portent uniquement sur les observations historiques.
      </p>
    </div>
  )
}
