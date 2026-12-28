import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { latitudeSchema, longitudeSchema, zodErrorMessage } from '@/lib/schemas'
import { rateLimit } from '@/lib/rateLimit'
import { fetchOpenMeteo, jsonWithCache } from '@/lib/upstream'
import {
  OPEN_METEO_ENSEMBLE_MODEL,
  OPEN_METEO_PROVIDER,
} from '@/lib/providers/open-meteo-models'
import {
  buildEnsembleUrl,
  computeEnsembleRows,
  parseEnsemblePayload,
} from '@/lib/providers/ensemble'
import type { EnsembleResponse } from '@/lib/providers/types'

const CACHE_SECONDS = 1800
const FORECAST_DAYS = 4

const querySchema = z.object({
  latitude: latitudeSchema,
  longitude: longitudeSchema,
})

/**
 * GET /api/weather/ensemble?latitude=&longitude=
 * Dispersion d'ensemble : membres ECMWF IFS fournis par Open-Meteo
 * (ensemble-api.open-meteo.com, `models=ecmwf_ifs025`). Météo Orpin calcule
 * uniquement les quantiles empiriques p10 / p50 / p90 des membres.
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

  const url = buildEnsembleUrl({
    latitude: parsed.data.latitude,
    longitude: parsed.data.longitude,
    forecastDays: FORECAST_DAYS,
    modelId: OPEN_METEO_ENSEMBLE_MODEL.id,
  })
  const upstream = await fetchOpenMeteo(url, CACHE_SECONDS, (payload) =>
    parseEnsemblePayload(payload),
  )
  if (!upstream.ok) return upstream.response

  const { timezone, time, members, memberCount } = upstream.data
  const rows = computeEnsembleRows(time, members)

  const body: EnsembleResponse = {
    provider: {
      id: OPEN_METEO_PROVIDER.id,
      name: OPEN_METEO_PROVIDER.name,
      docsUrl: OPEN_METEO_ENSEMBLE_MODEL.docsUrl,
      licence: OPEN_METEO_PROVIDER.licence,
      attribution: OPEN_METEO_PROVIDER.attribution,
    },
    retrievedAt: new Date().toISOString(),
    timezone,
    model: {
      id: OPEN_METEO_ENSEMBLE_MODEL.id,
      label: OPEN_METEO_ENSEMBLE_MODEL.label,
      members: memberCount,
    },
    forecastDays: FORECAST_DAYS,
    rows,
    notes: [
      `Membres d’ensemble ECMWF IFS fournis tels quels par Open-Meteo (${memberCount} membres, ensemble-api.open-meteo.com).`,
      'p10, p50 et p90 sont des quantiles empiriques (interpolation linéaire entre rangs) calculés par Météo Orpin à partir des membres, horodatage par horodatage ; aucune pondération ni correction n’est appliquée.',
      'En dessous de 5 membres valides pour un horodatage, aucun quantile n’est publié (valeurs manquantes ignorées, jamais remplacées par zéro).',
      'Ce n’est pas une probabilité calibrée ni une prévision produite par Météo Orpin : il s’agit de la dispersion des membres du fournisseur.',
      'Lecture : un écart p10–p90 large indique des membres divergents pour la température à 2 m ; il ne mesure pas une erreur.',
    ],
  }

  return jsonWithCache(body, CACHE_SECONDS)
}
