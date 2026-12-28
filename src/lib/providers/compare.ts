import type { ModelForecast, NullableSeries } from "./types"

export type CompareVariable = "temperature" | "precipitation" | "wind"

export interface CompareVariableMeta {
  label: string
  unit: string
  decimals: number
  hourlyField: "temperature_2m" | "precipitation" | "wind_speed_10m"
  dailyField: "temperature_2m_max" | "precipitation_sum" | "wind_speed_10m_max"
  /** Ce que représente la série journalière */
  dailyDescription: string
}

export const COMPARE_VARIABLES: Record<CompareVariable, CompareVariableMeta> = {
  temperature: {
    label: "Température",
    unit: "°C",
    decimals: 1,
    hourlyField: "temperature_2m",
    dailyField: "temperature_2m_max",
    dailyDescription: "maximum quotidien (°C)",
  },
  precipitation: {
    label: "Précipitations",
    unit: "mm",
    decimals: 1,
    hourlyField: "precipitation",
    dailyField: "precipitation_sum",
    dailyDescription: "cumul quotidien (mm)",
  },
  wind: {
    label: "Vent",
    unit: "km/h",
    decimals: 1,
    hourlyField: "wind_speed_10m",
    dailyField: "wind_speed_10m_max",
    dailyDescription: "vitesse maximale quotidienne à 10 m (km/h)",
  },
}

export type ChartRow = Record<string, string | number | null> & { key: string }

function numeric(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null
}

/**
 * Construit les lignes d'un graphique multi-modèles : une colonne par modèle
 * (identifiée par son `modelId`), alignée sur les pas de temps du premier
 * modèle. Les valeurs manquantes restent `null` (jamais remplacées par zéro).
 */
export function buildMultiModelChartRows(
  models: ModelForecast[],
  variable: CompareVariable,
  mode: "hourly" | "daily",
): { time: string[]; rows: ChartRow[] } {
  if (!models.length) return { time: [], rows: [] }
  const meta = COMPARE_VARIABLES[variable]

  const getSeries = (model: ModelForecast): { time: string[]; values: NullableSeries } => {
    if (mode === "hourly") {
      return { time: model.hourly.time, values: model.hourly[meta.hourlyField] }
    }
    return { time: model.daily.time, values: model.daily[meta.dailyField] }
  }

  const lookup = new Map<string, Map<string, number | null>>()
  for (const model of models) {
    const { time, values } = getSeries(model)
    const map = new Map<string, number | null>()
    time.forEach((t, i) => map.set(t, numeric(values[i])))
    lookup.set(model.modelId, map)
  }

  const time = getSeries(models[0]).time
  const rows: ChartRow[] = time.map((t) => {
    const row: ChartRow = { key: t }
    for (const model of models) {
      row[model.modelId] = lookup.get(model.modelId)?.get(t) ?? null
    }
    return row
  })
  return { time, rows }
}

export interface DailySpreadRow {
  date: string
  values: Record<string, number | null>
  min: number | null
  max: number | null
  /** Écart maximal entre modèles disponibles pour ce jour (max − min) */
  range: number | null
  count: number
}

/**
 * Écart inter-modèles par jour pour une variable (champ journalier).
 * Ne classe pas les modèles et ne conclut pas à une erreur : mesure la
 * divergence entre les sorties disponibles.
 */
export function buildDailySpread(models: ModelForecast[], variable: CompareVariable): DailySpreadRow[] {
  const meta = COMPARE_VARIABLES[variable]
  if (!models.length) return []

  const dates = new Set<string>()
  for (const model of models) for (const date of model.daily.time) dates.add(date)

  const valueByModel = new Map<string, Map<string, number | null>>()
  for (const model of models) {
    const map = new Map<string, number | null>()
    model.daily.time.forEach((date, i) => map.set(date, numeric(model.daily[meta.dailyField][i])))
    valueByModel.set(model.modelId, map)
  }

  return [...dates]
    .sort((a, b) => a.localeCompare(b))
    .map((date) => {
      const values: Record<string, number | null> = {}
      const available: number[] = []
      for (const model of models) {
        const value = valueByModel.get(model.modelId)?.get(date) ?? null
        values[model.modelId] = value
        if (value != null) available.push(value)
      }
      const min = available.length ? Math.min(...available) : null
      const max = available.length ? Math.max(...available) : null
      return {
        date,
        values,
        min,
        max,
        range: min != null && max != null ? max - min : null,
        count: available.length,
      }
    })
}
