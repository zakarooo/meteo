import { formatWallDate } from "@/lib/dates"
import {
  buildDailyPoints,
  buildHourlyPoints,
  linearTrendIndexed,
  mean,
  median,
  movingAverage,
  sliceDailyPoints,
  sliceHourlyPoints,
  std,
  variance,
  type ChartPoint,
  type HistoricalData,
  type TimeRange,
  type WeatherData,
} from "@/lib/weather"

export type VariableKey = "temp" | "rain" | "wind" | "humidity"
export type Granularity = "hourly" | "daily"

export interface VariableMeta {
  key: VariableKey
  label: string
  unit: string
  color: string
  description: string
  /** Fenêtre de moyenne mobile utilisée en vue journalière / horaire */
  movingWindow: { daily: number; hourly: number }
}

export const VARIABLES: Record<VariableKey, VariableMeta> = {
  temp: {
    key: "temp",
    label: "Température",
    unit: "°C",
    color: "#22d3ee",
    description:
      "Moyenne journalière (historique) ou milieu de l'enveloppe min/max (prévision) ; moyenne horaire en vue 24 h.",
    movingWindow: { daily: 7, hourly: 6 },
  },
  rain: {
    key: "rain",
    label: "Précipitations",
    unit: "mm",
    color: "#3b82f6",
    description: "Cumul journalier (historique et prévision) ou cumul horaire en vue 24 h.",
    movingWindow: { daily: 7, hourly: 6 },
  },
  wind: {
    key: "wind",
    label: "Vent",
    unit: "km/h",
    color: "#60a5fa",
    description:
      "Vitesse maximale journalière à 10 m (historique) ; vitesse moyenne horaire à 10 m en vue horaire et prévision.",
    movingWindow: { daily: 7, hourly: 6 },
  },
  humidity: {
    key: "humidity",
    label: "Humidité relative",
    unit: "%",
    color: "#2dd4bf",
    description: "Humidité relative moyenne journalière (historique et prévision) ou horaire.",
    movingWindow: { daily: 7, hourly: 6 },
  },
}

export const CHART_COLORS = {
  forecast: "#a78bfa",
  compare: "#64748b",
  trend: "#f472b6",
  movingAvg: "#34d399",
} as const

export interface SeriesRow {
  key: string
  label: string
  fullLabel: string
  hist: number | null
  forecast: number | null
  compare: number | null
  isForecast: boolean
  value: number | null
  trend?: number | null
  ma?: number | null
}

export interface SeriesSelection {
  points: ChartPoint[]
  granularity: Granularity
  caption: string
}

const RANGE_LABELS: Record<TimeRange, string> = {
  "24h": "24 heures (observations horaires récentes + prévisions horaires)",
  "7j": "7 derniers jours (données journalières)",
  "30j": "30 derniers jours (données journalières)",
  "90j": "90 derniers jours (données journalières)",
  tout: "période complète analysée (données journalières)",
}

/** Sélectionne la série affichée selon la plage choisie. La vue 24 h est horaire ; le reste est journalier. */
export function selectSeries(weatherData: WeatherData, range: TimeRange): SeriesSelection {
  const daily = buildDailyPoints(weatherData)
  if (range === "24h") {
    const hourly = buildHourlyPoints(weatherData)
    const points = sliceHourlyPoints(hourly, "24h")
    if (points.length) {
      return { points, granularity: "hourly", caption: RANGE_LABELS["24h"] }
    }
  }
  return {
    points: sliceDailyPoints(daily, range),
    granularity: "daily",
    caption: RANGE_LABELS[range],
  }
}

function valueOf(point: ChartPoint, variable: VariableKey): number | null {
  const v = point[variable]
  return typeof v === "number" && !Number.isNaN(v) ? v : null
}

/**
 * Transforme des points en lignes de graphique :
 * - `hist` : observations (historique Open-Meteo) ;
 * - `forecast` : prévisions Open-Meteo (série distincte) ;
 * - `compare` : même variable sur la période précédente, alignée par rang sur les points historiques.
 */
export function buildSeriesRows(
  points: ChartPoint[],
  variable: VariableKey,
  comparison: ChartPoint[] | null = null,
): SeriesRow[] {
  const histCount = points.filter((p) => !p.isForecast).length
  const compareValues = comparison
    ? comparison.filter((p) => !p.isForecast).map((p) => valueOf(p, variable))
    : []
  const compareOffset = Math.max(0, compareValues.length - histCount)
  let histIndex = 0

  const rows: SeriesRow[] = points.map((p) => {
    const value = valueOf(p, variable)
    let compare: number | null = null
    if (comparison && !p.isForecast) {
      compare = compareValues[compareOffset + histIndex] ?? null
      histIndex += 1
    }
    return {
      key: p.key,
      label: p.label,
      fullLabel: p.fullLabel,
      hist: p.isForecast ? null : value,
      forecast: p.isForecast ? value : null,
      compare,
      isForecast: p.isForecast,
      value,
    }
  })

  // Ancre visuelle : la ligne de prévision démarre au dernier point historique (continuité du tracé).
  const firstForecast = rows.findIndex((r) => r.isForecast)
  if (firstForecast > 0 && rows[firstForecast].forecast != null) {
    rows[firstForecast - 1].forecast = rows[firstForecast - 1].hist
  }
  return rows
}

/** Ajoute la tendance linéaire (OLS, historique seul, indices réels) et la moyenne mobile à des lignes de graphique. */
export function addTrendAndMovingAverage(rows: SeriesRow[], window: number): SeriesRow[] {
  const histRows = rows.filter((r) => !r.isForecast)
  // La position réelle des jours est conservée (un jour manquant reste un trou, pas un rang supprimé).
  const trend = linearTrendIndexed(histRows.map((r) => r.hist))

  const trendByKey = new Map<string, number>()
  if (trend) {
    histRows.forEach((row, index) => {
      if (row.hist != null) {
        trendByKey.set(row.key, trend.intercept + trend.slope * index)
      }
    })
  }

  const ma = movingAverage(
    rows.map((r) => (r.isForecast ? null : r.hist)),
    window,
  )
  return rows.map((row, i) => ({
    ...row,
    trend: row.isForecast ? null : (trendByKey.get(row.key) ?? null),
    ma: row.isForecast ? null : (ma[i] ?? null),
  }))
}

export interface SummaryStats {
  n: number
  mean: number | null
  median: number | null
  std: number | null
  variance: number | null
  min: number | null
  max: number | null
}

/** Statistiques descriptives (population) sur des valeurs éventuellement manquantes. */
export function summarize(values: Array<number | null | undefined>): SummaryStats {
  const clean = values.filter(
    (v): v is number => typeof v === "number" && !Number.isNaN(v),
  )
  if (!clean.length) {
    return { n: 0, mean: null, median: null, std: null, variance: null, min: null, max: null }
  }
  return {
    n: clean.length,
    mean: mean(clean),
    median: median(clean),
    std: std(clean),
    variance: variance(clean),
    min: Math.min(...clean),
    max: Math.max(...clean),
  }
}

export interface TrendSummary {
  n: number
  slope: number
  intercept: number
  r2: number
  /** Variation estimée par la droite sur la période (pente × (n − 1)) */
  delta: number
}

/** Tendance linéaire (moindres carrés ordinaires) + R² calculés sur les seules observations historiques, à leur position réelle dans le temps. */
export function historicalTrend(
  points: ChartPoint[],
  variable: VariableKey,
): TrendSummary {
  const hist = points.filter((p) => !p.isForecast)
  const series = hist.map((p) => valueOf(p, variable))
  const trend = linearTrendIndexed(series)
  const n = series.filter((v) => v != null).length
  if (!trend) return { n, slope: 0, intercept: 0, r2: 0, delta: 0 }
  return {
    n: trend.n,
    slope: trend.slope,
    intercept: trend.intercept,
    r2: trend.r2,
    delta: trend.slope * trend.span,
  }
}

export interface MonthlySummary {
  month: string
  label: string
  days: number
  tempMean: number | null
  tempMin: number | null
  tempMax: number | null
  rainTotal: number
  humidityMean: number | null
  windMax: number | null
}

/** Agrégation mensuelle des données journalières historiques. */
export function monthlySummary(historical: HistoricalData | null): MonthlySummary[] {
  const daily = historical?.daily
  if (!daily?.time.length) return []

  const groups = new Map<string, number[]>()
  daily.time.forEach((date, i) => {
    const month = date.slice(0, 7)
    const indexes = groups.get(month) ?? []
    indexes.push(i)
    groups.set(month, indexes)
  })

  const isNum = (v: unknown): v is number => typeof v === "number" && !Number.isNaN(v)

  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, indexes]) => {
      const temps = indexes.map((i) => daily.temperature_2m_mean[i]).filter(isNum)
      const rain = indexes.map((i) => daily.precipitation_sum[i]).filter(isNum)
      const humidity = indexes
        .map((i) => daily.relative_humidity_2m_mean?.[i])
        .filter(isNum)
      const wind = indexes.map((i) => daily.wind_speed_10m_max[i]).filter(isNum)
      return {
        month,
        label: formatWallDate(`${month}-01`, { month: "short", year: "numeric" }),
        days: indexes.length,
        tempMean: temps.length ? mean(temps) : null,
        tempMin: temps.length ? Math.min(...temps) : null,
        tempMax: temps.length ? Math.max(...temps) : null,
        rainTotal: rain.reduce((a, b) => a + b, 0),
        humidityMean: humidity.length ? mean(humidity) : null,
        windMax: wind.length ? Math.max(...wind) : null,
      }
    })
}

export interface DataQuality {
  days: number
  tempMissing: number
  rainMissing: number
  windMissing: number
  /** Pourcentage de valeurs présentes sur les 3 variables clés (température, pluie, vent) */
  completeness: number
}

/** Contrôle simple de complétude des séries journalières historiques. */
export function dataQuality(historical: HistoricalData | null): DataQuality | null {
  const daily = historical?.daily
  if (!daily?.time.length) return null
  const isNum = (v: unknown): boolean => typeof v === "number" && !Number.isNaN(v)
  const tempMissing = daily.temperature_2m_mean.filter((v) => !isNum(v)).length
  const rainMissing = daily.precipitation_sum.filter((v) => !isNum(v)).length
  const windMissing = daily.wind_speed_10m_max.filter((v) => !isNum(v)).length
  const total = daily.time.length * 3
  const completeness = total
    ? ((total - (tempMissing + rainMissing + windMissing)) / total) * 100
    : 0
  return { days: daily.time.length, tempMissing, rainMissing, windMissing, completeness }
}

/** Période précédente de même durée que la période historique chargée (pour comparaison). */
export function previousPeriod(
  historical: HistoricalData | null,
): { start: string; end: string; days: number } | null {
  const times = historical?.daily.time
  if (!times?.length) return null
  const startMs = Date.parse(`${times[0]}T00:00:00Z`)
  const endMs = Date.parse(`${times[times.length - 1]}T00:00:00Z`)
  if (Number.isNaN(startMs) || Number.isNaN(endMs)) return null
  const days = Math.round((endMs - startMs) / 86_400_000) + 1
  const prevEndMs = startMs - 86_400_000
  const prevStartMs = prevEndMs - (days - 1) * 86_400_000
  const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10)
  return { start: iso(prevStartMs), end: iso(prevEndMs), days }
}

function csvValue(value: number | null): string {
  return value == null || Number.isNaN(value) ? "" : String(Number(value.toFixed(2)))
}

/** Export CSV des données journalières (historique + prévision), séparateur virgule, point décimal, avec provenance. */
export function dailyCsv(weatherData: WeatherData): string {
  const header = [
    "date",
    "type",
    "temperature_moyenne_C",
    "temperature_min_C",
    "temperature_max_C",
    "precipitations_mm",
    "vent_max_kmh",
    "humidite_pct",
    "code_temps",
    "source",
    "modele",
    "recupere_le",
  ]
  const source = weatherData.provenance?.provider ?? "Open-Meteo"
  const model = weatherData.provenance?.modelSelection ?? "best_match"
  const retrievedAt = weatherData.provenance?.retrievedAt ?? ""
  const lines = buildDailyPoints(weatherData).map((p) =>
    [
      p.key,
      p.isForecast ? "prevision" : "historique",
      csvValue(p.temp),
      csvValue(p.tempMin),
      csvValue(p.tempMax),
      csvValue(p.rain),
      csvValue(p.wind),
      csvValue(p.humidity),
      p.weathercode != null ? String(p.weathercode) : "",
      source,
      model,
      retrievedAt,
    ].join(","),
  )
  return [header.join(","), ...lines].join("\n")
}

/** Formate un nombre avec signe explicite (+/−), pour les tendances et écarts. */
export function formatSigned(value: number, digits = 1): string {
  const fixed = Math.abs(value).toFixed(digits)
  return `${value > 0 ? "+" : value < 0 ? "−" : ""}${fixed}`
}

/** Formate une valeur météo ; renvoie « — » si absente (jamais de valeur inventée). */
export function formatValue(value: number | null | undefined, digits = 1): string {
  return typeof value === "number" && !Number.isNaN(value) ? value.toFixed(digits) : "—"
}
