/**
 * Connecteur Open-Meteo Ensemble API (serveur) — membres d'ensemble du fournisseur.
 * Endpoint : https://ensemble-api.open-meteo.com/v1/ensemble
 * Vérifié le 28/12/2026 : HTTP 200 sans clé, CORS `*` ;
 * `models=ecmwf_ifs025` → 50 membres (`temperature_2m_member01..50`, plus un contrôle non utilisé).
 *
 * Les quantiles p10 / p50 / p90 sont de simples quantiles empiriques (interpolation
 * linéaire) calculés sur les membres fournis par Open-Meteo : ce n'est ni un
 * modèle Météo Orpin, ni une probabilité calibrée.
 */
import { z } from "zod"
import { OPEN_METEO_ENSEMBLE_MODEL } from "./open-meteo-models"
import { toNullableSeries } from "./open-meteo"
import type { EnsembleRow, NullableSeries } from "./types"

export const ENSEMBLE_ENDPOINT = "https://ensemble-api.open-meteo.com/v1/ensemble"

/** Nombre minimal de membres valides pour publier des quantiles. */
export const MIN_ENSEMBLE_MEMBERS = 5

const payloadSchema = z.looseObject({
  timezone: z.string().nullable().optional(),
  hourly: z.looseObject({ time: z.array(z.string()) }).optional(),
})

export interface EnsembleRequest {
  latitude: number
  longitude: number
  forecastDays: number
  modelId?: string
}

export function buildEnsembleUrl(req: EnsembleRequest): URL {
  const url = new URL(ENSEMBLE_ENDPOINT)
  url.searchParams.set("latitude", String(req.latitude))
  url.searchParams.set("longitude", String(req.longitude))
  url.searchParams.set("hourly", "temperature_2m")
  url.searchParams.set("models", req.modelId ?? OPEN_METEO_ENSEMBLE_MODEL.id)
  url.searchParams.set("forecast_days", String(req.forecastDays))
  url.searchParams.set("timezone", "auto")
  url.searchParams.set("temperature_unit", "celsius")
  return url
}

export interface ParsedEnsemble {
  timezone: string | null
  time: string[]
  members: NullableSeries[]
  memberCount: number
}

const MEMBER_KEY = /^temperature_2m_member\d+$/

export function parseEnsemblePayload(payload: unknown): ParsedEnsemble | null {
  const parsed = payloadSchema.safeParse(payload)
  if (!parsed.success) return null
  const hourly = parsed.data.hourly
  if (!hourly) return null
  const time = hourly.time
  if (!time.length) return null

  const memberKeys = Object.keys(hourly)
    .filter((key) => MEMBER_KEY.test(key))
    .sort((a, b) => a.localeCompare(b))
  if (!memberKeys.length) return null

  const members = memberKeys.map((key) => toNullableSeries((hourly as Record<string, unknown>)[key], time.length))
  return {
    timezone: parsed.data.timezone ?? null,
    time,
    members,
    memberCount: members.length,
  }
}

/** Quantile empirique (interpolation linéaire entre rangs), q ∈ [0, 1]. */
export function quantile(sortedValues: number[], q: number): number | null {
  const n = sortedValues.length
  if (!n) return null
  if (n === 1) return sortedValues[0]
  const position = (n - 1) * Math.min(1, Math.max(0, q))
  const lower = Math.floor(position)
  const upper = Math.ceil(position)
  const weight = position - lower
  return sortedValues[lower] * (1 - weight) + sortedValues[upper] * weight
}

function round2(value: number): number {
  return Math.round(value * 100) / 100
}

/**
 * Calcule par horodatage les quantiles p10, p50, p90 des membres.
 * En dessous de MIN_ENSEMBLE_MEMBERS valeurs valides, les quantiles restent null.
 */
export function computeEnsembleRows(time: string[], members: NullableSeries[]): EnsembleRow[] {
  return time.map((t, index) => {
    const values = members
      .map((series) => series[index])
      .filter((v): v is number => typeof v === "number" && Number.isFinite(v))
      .sort((a, b) => a - b)

    if (values.length < MIN_ENSEMBLE_MEMBERS) {
      return { time: t, p10: null, p50: null, p90: null, count: values.length }
    }
    const p10 = quantile(values, 0.1)
    const p50 = quantile(values, 0.5)
    const p90 = quantile(values, 0.9)
    return {
      time: t,
      p10: p10 != null ? round2(p10) : null,
      p50: p50 != null ? round2(p50) : null,
      p90: p90 != null ? round2(p90) : null,
      count: values.length,
    }
  })
}
