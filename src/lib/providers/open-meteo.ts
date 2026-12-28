/**
 * Connecteur Open-Meteo (serveur uniquement) :
 * - prévisions multi-modèles (`/v1/forecast?models=...`) ;
 * - prévisions passées (`Previous Runs API`, échéances J+1..J+3) ;
 * - référence archive ERA5.
 * Chaque réponse est validée par un schéma Zod avant normalisation.
 * Les unités demandées sont explicites : °C, km/h, mm, heures locales
 * (`timezone=auto`).
 */
import { z } from "zod"
import {
  VERIFICATION_LEAD_DAYS,
  VERIFICATION_VARIABLES,
  type ArchiveReference,
  type PreviousLeadSeries,
  type PreviousRunsModel,
} from "./evaluation"
import type { ModelDailySeries, ModelForecast, ModelHourlySeries, NullableSeries } from "./types"

export const OPEN_METEO_ENDPOINTS = {
  forecast: "https://api.open-meteo.com/v1/forecast",
  previousRuns: "https://previous-runs-api.open-meteo.com/v1/forecast",
  archive: "https://archive-api.open-meteo.com/v1/archive",
} as const

export const NORMALIZED_UNITS = {
  temperature: "°C",
  precipitation: "mm",
  windSpeed: "km/h",
} as const

/* ------------------------------------------------------------------ */
/* Schémas de réponse upstream                                         */
/* ------------------------------------------------------------------ */

const numberArray = z.array(z.number().nullable())

/** Bloc Open-Meteo minimal : un tableau `time` + des séries libres. */
const seriesBlockSchema = z.looseObject({
  time: z.array(z.string()),
})

const multiModelPayloadSchema = z.looseObject({
  timezone: z.string().nullable().optional(),
  elevation: z.number().nullable().optional(),
  hourly: seriesBlockSchema.optional(),
  daily: seriesBlockSchema.optional(),
})

const previousRunsPayloadSchema = z.looseObject({
  timezone: z.string().nullable().optional(),
  hourly: seriesBlockSchema,
})

const archivePayloadSchema = z.looseObject({
  timezone: z.string().nullable().optional(),
  hourly: seriesBlockSchema,
})

/** Réponse attendue de `/api/weather/forecast` (le reste passe par `passthrough`). */
export const forecastPayloadSchema = z.looseObject({
  current: z.looseObject({
    time: z.string(),
    temperature_2m: z.number(),
    relative_humidity_2m: z.number(),
    apparent_temperature: z.number(),
    weather_code: z.number(),
    wind_speed_10m: z.number(),
    precipitation: z.number(),
  }),
  hourly: z.looseObject({
    time: z.array(z.string()),
    temperature_2m: numberArray,
    relative_humidity_2m: numberArray,
    precipitation: numberArray,
    wind_speed_10m: numberArray,
    weather_code: numberArray,
  }),
  daily: z.looseObject({
    time: z.array(z.string()),
    temperature_2m_max: numberArray,
    temperature_2m_min: numberArray,
    precipitation_sum: numberArray,
    windspeed_10m_max: numberArray,
    weathercode: numberArray,
    relative_humidity_2m_mean: numberArray,
  }),
})

/** Réponse attendue de `/api/weather/historical`. */
export const historicalPayloadSchema = z.looseObject({
  daily: z.looseObject({
    time: z.array(z.string()),
    temperature_2m_mean: numberArray,
    relative_humidity_2m_mean: numberArray,
    precipitation_sum: numberArray,
    wind_speed_10m_max: numberArray,
    weathercode: numberArray,
  }),
  hourly: z.looseObject({
    time: z.array(z.string()),
    temperature_2m: numberArray,
    relative_humidity_2m: numberArray,
    precipitation: numberArray,
    wind_speed_10m: numberArray,
    weather_code: numberArray,
  }),
})

/** Résultat de géocodage exploitable (nom + coordonnées). */
export const geocodingResultSchema = z.looseObject({
  name: z.string(),
  latitude: z.number(),
  longitude: z.number(),
})

export function parseWithSchema<T>(schema: z.ZodType<T>, payload: unknown): T | null {
  const result = schema.safeParse(payload)
  return result.success ? result.data : null
}

/* ------------------------------------------------------------------ */
/* Normalisation                                                       */
/* ------------------------------------------------------------------ */

/** Convertit un tableau brut en série de longueur fixe ; absents/NaN → null. */
export function toNullableSeries(raw: unknown, length: number): NullableSeries {
  const source = Array.isArray(raw) ? raw : []
  const out: NullableSeries = new Array(length)
  for (let i = 0; i < length; i++) {
    const value = source[i]
    out[i] = typeof value === "number" && Number.isFinite(value) ? value : null
  }
  return out
}

/* ------------------------------------------------------------------ */
/* Prévisions multi-modèles                                            */
/* ------------------------------------------------------------------ */

export interface MultiModelRequest {
  latitude: number
  longitude: number
  modelIds: string[]
  forecastDays: number
}

export function buildMultiModelForecastUrl(req: MultiModelRequest): URL {
  const url = new URL(OPEN_METEO_ENDPOINTS.forecast)
  url.searchParams.set("latitude", String(req.latitude))
  url.searchParams.set("longitude", String(req.longitude))
  url.searchParams.set("hourly", "temperature_2m,precipitation,wind_speed_10m")
  url.searchParams.set(
    "daily",
    "temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max",
  )
  url.searchParams.set("models", req.modelIds.join(","))
  url.searchParams.set("forecast_days", String(req.forecastDays))
  url.searchParams.set("timezone", "auto")
  url.searchParams.set("temperature_unit", "celsius")
  url.searchParams.set("wind_speed_unit", "kmh")
  url.searchParams.set("precipitation_unit", "mm")
  return url
}

export interface ParsedMultiModel {
  timezone: string | null
  elevation: number | null
  models: ModelForecast[]
  missing: string[]
}

/**
 * Normalise une réponse multi-modèles Open-Meteo. Les clés sont suffixées par
 * l'identifiant du modèle (`temperature_2m_ecmwf_ifs025`, …).
 * Retourne `null` si la structure minimale est invalide ou aucun modèle présent.
 */
export function parseMultiModelPayload(payload: unknown, modelIds: string[]): ParsedMultiModel | null {
  const parsed = multiModelPayloadSchema.safeParse(payload)
  if (!parsed.success) return null
  const { hourly, daily } = parsed.data
  if (!hourly) return null

  const time = hourly.time
  const dailyTime = daily?.time ?? []
  const models: ModelForecast[] = []
  const missing: string[] = []

  for (const modelId of modelIds) {
    const temperatureKey = `temperature_2m_${modelId}`
    if (!Array.isArray(hourly[temperatureKey])) {
      missing.push(modelId)
      continue
    }
    const hourlySeries: ModelHourlySeries = {
      time,
      temperature_2m: toNullableSeries(hourly[temperatureKey], time.length),
      precipitation: toNullableSeries(hourly[`precipitation_${modelId}`], time.length),
      wind_speed_10m: toNullableSeries(hourly[`wind_speed_10m_${modelId}`], time.length),
    }
    const dailySeries: ModelDailySeries = {
      time: dailyTime,
      temperature_2m_max: toNullableSeries(daily?.[`temperature_2m_max_${modelId}`], dailyTime.length),
      temperature_2m_min: toNullableSeries(daily?.[`temperature_2m_min_${modelId}`], dailyTime.length),
      precipitation_sum: toNullableSeries(daily?.[`precipitation_sum_${modelId}`], dailyTime.length),
      wind_speed_10m_max: toNullableSeries(daily?.[`wind_speed_10m_max_${modelId}`], dailyTime.length),
    }
    models.push({ modelId, hourly: hourlySeries, daily: dailySeries })
  }

  if (!models.length) return null
  return {
    timezone: parsed.data.timezone ?? null,
    elevation: parsed.data.elevation ?? null,
    models,
    missing,
  }
}

/* ------------------------------------------------------------------ */
/* Prévisions passées (Previous Runs API)                              */
/* ------------------------------------------------------------------ */

export interface PreviousRunsRequest {
  latitude: number
  longitude: number
  modelIds: string[]
  pastDays: number
  leadDays?: readonly number[]
}

export function buildPreviousRunsUrl(req: PreviousRunsRequest): URL {
  const leadDays = req.leadDays ?? VERIFICATION_LEAD_DAYS
  const hourly: string[] = []
  for (const leadDay of leadDays) {
    for (const variable of VERIFICATION_VARIABLES) {
      hourly.push(`${variable}_previous_day${leadDay}`)
    }
  }
  const url = new URL(OPEN_METEO_ENDPOINTS.previousRuns)
  url.searchParams.set("latitude", String(req.latitude))
  url.searchParams.set("longitude", String(req.longitude))
  url.searchParams.set("hourly", hourly.join(","))
  url.searchParams.set("models", req.modelIds.join(","))
  url.searchParams.set("past_days", String(req.pastDays))
  url.searchParams.set("forecast_days", "1")
  url.searchParams.set("timezone", "auto")
  url.searchParams.set("temperature_unit", "celsius")
  url.searchParams.set("wind_speed_unit", "kmh")
  url.searchParams.set("precipitation_unit", "mm")
  return url
}

export interface ParsedPreviousRuns {
  timezone: string | null
  /** Horodatages des jours passés uniquement (heures locales, longueur = pastDays × 24) */
  time: string[]
  models: PreviousRunsModel[]
  missing: string[]
}

/**
 * Normalise la réponse Previous Runs API. Avec plusieurs modèles, les clés sont
 * `temperature_2m_previous_day1_<modele>`, etc. Seuls les jours passés
 * (`pastDays × 24` premières heures) sont conservés : ils disposent d'une
 * référence archive complète.
 */
export function parsePreviousRunsPayload(
  payload: unknown,
  modelIds: string[],
  pastDays: number,
): ParsedPreviousRuns | null {
  const parsed = previousRunsPayloadSchema.safeParse(payload)
  if (!parsed.success) return null
  const hourly = parsed.data.hourly
  const maxHours = Math.max(0, pastDays) * 24
  const time = hourly.time.slice(0, maxHours)
  if (!time.length) return null

  const models: PreviousRunsModel[] = []
  const missing: string[] = []

  for (const modelId of modelIds) {
    const firstKey = `temperature_2m_previous_day1_${modelId}`
    if (!Array.isArray(hourly[firstKey])) {
      missing.push(modelId)
      continue
    }
    const leads: PreviousLeadSeries[] = VERIFICATION_LEAD_DAYS.map((leadDay) => ({
      leadDay,
      temperature_2m: toNullableSeries(
        hourly[`temperature_2m_previous_day${leadDay}_${modelId}`],
        time.length,
      ),
      precipitation: toNullableSeries(
        hourly[`precipitation_previous_day${leadDay}_${modelId}`],
        time.length,
      ),
      wind_speed_10m: toNullableSeries(
        hourly[`wind_speed_10m_previous_day${leadDay}_${modelId}`],
        time.length,
      ),
    }))
    models.push({ modelId, time, leads })
  }

  if (!models.length) return null
  return { timezone: parsed.data.timezone ?? null, time, models, missing }
}

/* ------------------------------------------------------------------ */
/* Référence archive (réanalyse ERA5)                                  */
/* ------------------------------------------------------------------ */

export interface ArchiveRequest {
  latitude: number
  longitude: number
  startDate: string
  endDate: string
}

export function buildArchiveReferenceUrl(req: ArchiveRequest): URL {
  const url = new URL(OPEN_METEO_ENDPOINTS.archive)
  url.searchParams.set("latitude", String(req.latitude))
  url.searchParams.set("longitude", String(req.longitude))
  url.searchParams.set("start_date", req.startDate)
  url.searchParams.set("end_date", req.endDate)
  url.searchParams.set("hourly", "temperature_2m,precipitation,wind_speed_10m")
  url.searchParams.set("timezone", "auto")
  url.searchParams.set("temperature_unit", "celsius")
  url.searchParams.set("wind_speed_unit", "kmh")
  url.searchParams.set("precipitation_unit", "mm")
  return url
}

export function parseArchiveReferencePayload(payload: unknown): ArchiveReference | null {
  const parsed = archivePayloadSchema.safeParse(payload)
  if (!parsed.success) return null
  const hourly = parsed.data.hourly
  const time = hourly.time
  if (!time.length) return null
  return {
    time,
    temperature_2m: toNullableSeries(hourly.temperature_2m, time.length),
    precipitation: toNullableSeries(hourly.precipitation, time.length),
    wind_speed_10m: toNullableSeries(hourly.wind_speed_10m, time.length),
  }
}
