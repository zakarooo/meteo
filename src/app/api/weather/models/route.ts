import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { latitudeSchema, longitudeSchema, zodErrorMessage } from '@/lib/schemas'
import { rateLimit } from '@/lib/rateLimit'
import { fetchOpenMeteo, jsonWithCache } from '@/lib/upstream'
import {
  DEFAULT_COMPARE_MODEL_IDS,
  MULTI_MODEL_FORECAST_DAYS,
  OPEN_METEO_MODELS,
  OPEN_METEO_PROVIDER,
  isKnownModelId,
} from '@/lib/providers/open-meteo-models'
import {
  NORMALIZED_UNITS,
  buildMultiModelForecastUrl,
  parseMultiModelPayload,
} from '@/lib/providers/open-meteo'
import type { ModelsResponse } from '@/lib/providers/types'

/** Prévisions horaires : cache 30 min (les modèles globaux se mettent à jour toutes les 6 h). */
const CACHE_SECONDS = 1800

const querySchema = z.object({
  latitude: latitudeSchema,
  longitude: longitudeSchema,
  forecastDays: z.coerce
    .number()
    .int()
    .min(1, 'forecast_days doit être compris entre 1 et 4')
    .max(MULTI_MODEL_FORECAST_DAYS, `forecast_days ne peut pas dépasser ${MULTI_MODEL_FORECAST_DAYS}`)
    .optional(),
})

/**
 * GET /api/weather/models?latitude=&longitude=&models=&forecast_days=
 * Comparaison multi-modèles Open-Meteo (ECMWF IFS, DWD ICON, NOAA GFS,
 * Météo-France ARPEGE/AROME). Sortie normalisée (heures locales Open-Meteo,
 * °C, mm, km/h) avec provenance, valeurs manquantes signalées et métadonnées.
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
    forecastDays: params.get('forecast_days') ?? undefined,
  })
  if (!parsed.success) {
    return NextResponse.json({ error: zodErrorMessage(parsed.error) }, { status: 400 })
  }

  const requested = (params.get('models') ?? '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean)
  const modelIds = requested.length ? requested : [...DEFAULT_COMPARE_MODEL_IDS]
  const unknown = modelIds.filter((id) => !isKnownModelId(id))
  if (unknown.length) {
    return NextResponse.json(
      {
        error: `Modèle inconnu : ${unknown.join(', ')}. Modèles disponibles : ${DEFAULT_COMPARE_MODEL_IDS.join(', ')}`,
      },
      { status: 400 },
    )
  }

  const forecastDays = parsed.data.forecastDays ?? MULTI_MODEL_FORECAST_DAYS
  const { latitude, longitude } = parsed.data

  const url = buildMultiModelForecastUrl({ latitude, longitude, modelIds, forecastDays })
  const upstream = await fetchOpenMeteo(url, CACHE_SECONDS, (payload) =>
    parseMultiModelPayload(payload, modelIds),
  )
  if (!upstream.ok) return upstream.response

  const body: ModelsResponse = {
    provider: {
      id: OPEN_METEO_PROVIDER.id,
      name: OPEN_METEO_PROVIDER.name,
      docsUrl: OPEN_METEO_PROVIDER.docsUrl,
      licence: OPEN_METEO_PROVIDER.licence,
      attribution: OPEN_METEO_PROVIDER.attribution,
    },
    retrievedAt: new Date().toISOString(),
    timezone: upstream.data.timezone,
    elevation: upstream.data.elevation,
    forecastDays,
    units: {
      temperature: NORMALIZED_UNITS.temperature,
      precipitation: NORMALIZED_UNITS.precipitation,
      windSpeed: NORMALIZED_UNITS.windSpeed,
    },
    models: upstream.data.models,
    missing: upstream.data.missing,
    catalogue: OPEN_METEO_MODELS,
    notes: [
      "Prévisions brutes des modèles, sans correction ni agrégation locale ; heures locales de la localisation (timezone=auto).",
      "La sélection automatique best_match d'Open-Meteo n'est pas incluse : elle combine plusieurs modèles.",
      `Horizon limité à ${MULTI_MODEL_FORECAST_DAYS} jours pour comparer les modèles sur la même période (Météo-France ARPEGE/AROME : 4 jours).`,
      'Une divergence entre modèles n’est pas une erreur : elle signale une situation où les modèles ne convergent pas.',
    ],
  }

  return jsonWithCache(body, CACHE_SECONDS)
}
