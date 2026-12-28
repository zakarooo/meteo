/**
 * Connecteur Open-Meteo Air Quality API (serveur) — données CAMS.
 * Endpoint : https://air-quality-api.open-meteo.com/v1/air-quality
 * Vérifié le 28/12/2026 : HTTP 200, CORS `*`, sans clé (offre gratuite non commerciale).
 */
import { z } from "zod"
import { toNullableSeries } from "./open-meteo"
import type { AirQualityCurrent, AirQualityHourly } from "./types"

export const AIR_QUALITY_ENDPOINT = "https://air-quality-api.open-meteo.com/v1/air-quality"

// Les champs numériques sont volontairement tolérants (valeur non numérique → null)
// pour ne pas rejeter toute la réponse à cause d'une seule valeur inattendue.
const looseNumber = z.unknown().optional()

const currentSchema = z.looseObject({
  time: z.string().optional(),
  european_aqi: looseNumber,
  us_aqi: looseNumber,
  pm10: looseNumber,
  pm2_5: looseNumber,
  carbon_monoxide: looseNumber,
  nitrogen_dioxide: looseNumber,
  sulphur_dioxide: looseNumber,
  ozone: looseNumber,
})

const payloadSchema = z.looseObject({
  timezone: z.string().nullable().optional(),
  current: currentSchema.optional(),
  hourly: z.looseObject({ time: z.array(z.string()) }).optional(),
})

function num(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null
}

export interface AirQualityRequest {
  latitude: number
  longitude: number
  forecastDays: number
}

export function buildAirQualityUrl(req: AirQualityRequest): URL {
  const url = new URL(AIR_QUALITY_ENDPOINT)
  url.searchParams.set("latitude", String(req.latitude))
  url.searchParams.set("longitude", String(req.longitude))
  url.searchParams.set(
    "current",
    "european_aqi,us_aqi,pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone",
  )
  url.searchParams.set("hourly", "european_aqi,us_aqi,pm2_5,pm10")
  url.searchParams.set("timezone", "auto")
  url.searchParams.set("forecast_days", String(req.forecastDays))
  return url
}

export interface ParsedAirQuality {
  timezone: string | null
  current: AirQualityCurrent | null
  hourly: AirQualityHourly
}

/**
 * Normalise la réponse qualité de l'air. Unités par défaut d'Open-Meteo :
 * indices EAQI / US AQI sans unité, polluants en µg/m³. Valeurs absentes → null.
 */
export function parseAirQualityPayload(payload: unknown): ParsedAirQuality | null {
  const parsed = payloadSchema.safeParse(payload)
  if (!parsed.success) return null
  const { current, hourly } = parsed.data
  if (!hourly) return null
  const time = hourly.time
  if (!time.length) return null

  const normalizedHourly: AirQualityHourly = {
    time,
    european_aqi: toNullableSeries(hourly.european_aqi, time.length),
    us_aqi: toNullableSeries(hourly.us_aqi, time.length),
    pm2_5: toNullableSeries(hourly.pm2_5, time.length),
    pm10: toNullableSeries(hourly.pm10, time.length),
  }

  const normalizedCurrent: AirQualityCurrent | null = current
    ? {
        time: current.time ?? null,
        european_aqi: num(current.european_aqi),
        us_aqi: num(current.us_aqi),
        pm10: num(current.pm10),
        pm2_5: num(current.pm2_5),
        carbon_monoxide: num(current.carbon_monoxide),
        nitrogen_dioxide: num(current.nitrogen_dioxide),
        sulphur_dioxide: num(current.sulphur_dioxide),
        ozone: num(current.ozone),
      }
    : null

  return {
    timezone: parsed.data.timezone ?? null,
    current: normalizedCurrent,
    hourly: normalizedHourly,
  }
}
