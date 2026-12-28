import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { latitudeSchema, longitudeSchema, zodErrorMessage } from '@/lib/schemas'
import { rateLimit } from '@/lib/rateLimit'
import { fetchOpenMeteo, jsonWithCache } from '@/lib/upstream'
import {
  DEFAULT_COMPARE_MODEL_IDS,
  OPEN_METEO_MODELS,
  isKnownModelId,
} from '@/lib/providers/open-meteo-models'
import {
  buildArchiveReferenceUrl,
  buildPreviousRunsUrl,
  parseArchiveReferencePayload,
  parsePreviousRunsPayload,
} from '@/lib/providers/open-meteo'
import {
  VERIFICATION_LEAD_DAYS,
  VERIFICATION_VARIABLES,
  evaluateModelAgainstReference,
} from '@/lib/providers/evaluation'
import type { VerificationResponse } from '@/lib/providers/types'

/** Les jours passés ne changent plus : cache 3 h. */
const CACHE_SECONDS = 10800
/** Fenêtre d'évaluation : 7 derniers jours complets. */
const PAST_DAYS = 7

const querySchema = z.object({
  latitude: latitudeSchema,
  longitude: longitudeSchema,
})

/**
 * GET /api/weather/verification?latitude=&longitude=&models=
 * Évalue les prévisions passées (Previous Runs API d'Open-Meteo : valeurs
 * prédites à J+1, J+2 et J+3) contre la réanalyse ERA5 de l'archive
 * Open-Meteo. Métriques : n, MAE, RMSE, biais. La référence est une réanalyse,
 * pas une mesure de station.
 */
export async function GET(request: NextRequest) {
  const limited = rateLimit(request, { limit: 20, windowMs: 60_000 })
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

  const { latitude, longitude } = parsed.data

  // 1. Prévisions passées (jours passés uniquement, heures locales).
  const previousUrl = buildPreviousRunsUrl({
    latitude,
    longitude,
    modelIds,
    pastDays: PAST_DAYS,
  })
  const previous = await fetchOpenMeteo(previousUrl, CACHE_SECONDS, (payload) =>
    parsePreviousRunsPayload(payload, modelIds, PAST_DAYS),
  )
  if (!previous.ok) return previous.response

  const { time, models: previousModels, missing } = previous.data
  const startDate = time[0].slice(0, 10)
  const endDate = time[time.length - 1].slice(0, 10)

  // 2. Référence : réanalyse ERA5 sur exactement la même plage locale.
  const archiveUrl = buildArchiveReferenceUrl({ latitude, longitude, startDate, endDate })
  const reference = await fetchOpenMeteo(archiveUrl, CACHE_SECONDS, (payload) =>
    parseArchiveReferencePayload(payload),
  )
  if (!reference.ok) return reference.response

  const models = previousModels.map((model) =>
    evaluateModelAgainstReference(model, reference.data),
  )

  const body: VerificationResponse = {
    reference: {
      id: 'era5-reanalysis',
      label: 'Réanalyse ERA5 (archive Open-Meteo)',
      description:
        'Référence de vérification : réanalyse ERA5 / ERA5-Land de l’archive Open-Meteo (grille d’environ 9 à 25 km), et non une mesure de station. Les écarts incluent l’erreur du modèle comme celle de la référence.',
    },
    retrievedAt: new Date().toISOString(),
    period: { start: startDate, end: endDate, days: PAST_DAYS },
    leadDays: [...VERIFICATION_LEAD_DAYS],
    variables: [...VERIFICATION_VARIABLES],
    models,
    missing,
    catalogue: OPEN_METEO_MODELS,
    notes: [
      'Previous Runs API : valeurs prédites 24 h (J+1), 48 h (J+2) et 72 h (J+3) avant l’échéance.',
      `Fenêtre : ${PAST_DAYS} derniers jours complets (heures locales), soit jusqu’à ${PAST_DAYS * 24} paires par variable et par échéance.`,
      'Les valeurs manquantes sont ignorées paire par paire (n = nombre de paires comparées).',
      'Les modèles régionaux (Météo-France ARPEGE/AROME) ont un horizon plus court : certaines échéances peuvent être absentes.',
      'Échantillon court : métriques indicatives, aucun classement de modèles n’est établi.',
    ],
  }

  return jsonWithCache(body, CACHE_SECONDS)
}
