import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { latitudeSchema, longitudeSchema, zodErrorMessage } from '@/lib/schemas'
import { rateLimit } from '@/lib/rateLimit'
import { fetchOpenMeteo, jsonWithCache } from '@/lib/upstream'
import { OPEN_METEO_AIR_QUALITY } from '@/lib/providers/open-meteo-models'
import { buildAirQualityUrl, parseAirQualityPayload } from '@/lib/providers/air-quality'
import type { AirQualityResponse } from '@/lib/providers/types'

/** Indices et polluants : cache 30 min (CAMS Europe mis à jour quotidiennement). */
const CACHE_SECONDS = 1800
const FORECAST_DAYS = 4

const querySchema = z.object({
  latitude: latitudeSchema,
  longitude: longitudeSchema,
})

/**
 * GET /api/weather/air-quality?latitude=&longitude=
 * Qualité de l'air (Open-Meteo Air Quality API / CAMS) : indices EAQI et US AQI,
 * PM2.5, PM10, ozone, dioxyde d'azote, dioxyde de soufre, CO et séries horaires.
 */
export async function GET(request: NextRequest) {
  const limited = rateLimit(request, { limit: 30, windowMs: 60_000 })
  if (!limited.ok) {
    return NextResponse.json(
      { error: 'Trop de requêtes, veuillez réessayer dans un instant' },
      { status: 429, headers: { 'Retry-After': String(limited.retryAfter) } },
    )
  }

  const params = request.nextUrl.searchParams
  const parsed = querySchema.safeParse({
    latitude: params.get('latitude') ?? '',
    longitude: params.get('longitude') ?? '',
  })
  if (!parsed.success) {
    return NextResponse.json({ error: zodErrorMessage(parsed.error) }, { status: 400 })
  }

  const url = buildAirQualityUrl({
    latitude: parsed.data.latitude,
    longitude: parsed.data.longitude,
    forecastDays: FORECAST_DAYS,
  })
  const upstream = await fetchOpenMeteo(url, CACHE_SECONDS, (payload) =>
    parseAirQualityPayload(payload),
  )
  if (!upstream.ok) return upstream.response

  const body: AirQualityResponse = {
    provider: {
      id: OPEN_METEO_AIR_QUALITY.id,
      name: OPEN_METEO_AIR_QUALITY.name,
      docsUrl: OPEN_METEO_AIR_QUALITY.docsUrl,
      licence: OPEN_METEO_AIR_QUALITY.licence,
      attribution: OPEN_METEO_AIR_QUALITY.attribution,
    },
    retrievedAt: new Date().toISOString(),
    timezone: upstream.data.timezone,
    units: { aqi: 'indice (sans unité)', pollutants: 'µg/m³' },
    current: upstream.data.current,
    hourly: upstream.data.hourly,
    forecastDays: FORECAST_DAYS,
    notes: [
      'Indices et polluants fournis tels quels par l’API Open-Meteo Air Quality : CAMS Europe (~11 km, 4 jours de prévision) et CAMS global (~45 km, 5 jours).',
      'L’indice européen (EAQI) et l’indice américain (US AQI) sont calculés par le fournisseur, pas par Météo Orpin.',
      'Barème EAQI indicatif (Open-Meteo) : 0–20 bon, 20–40 moyen, 40–60 dégradé, 60–80 mauvais, 80–100 très mauvais, > 100 extrêmement mauvais.',
      'Données d’aide à la lecture : elles ne constituent ni un avis médical ni une mesure réglementaire de station.',
      'Attribution obligatoire : CAMS ENSEMBLE (Copernicus) et Open-Meteo — données CC BY 4.0.',
    ],
  }

  return jsonWithCache(body, CACHE_SECONDS)
}
