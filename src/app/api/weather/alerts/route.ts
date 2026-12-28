import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { latitudeSchema, longitudeSchema, zodErrorMessage } from '@/lib/schemas'
import { rateLimit } from '@/lib/rateLimit'
import { jsonWithCache } from '@/lib/upstream'
import { buildNwsAlertsUrl, nwsUserAgent, parseNwsAlertsPayload } from '@/lib/providers/nws'
import type { AlertsResponse } from '@/lib/providers/types'

/** Les alertes évoluent vite : cache 5 min. */
const CACHE_SECONDS = 300
const UPSTREAM_TIMEOUT_MS = 8000

const querySchema = z.object({
  latitude: latitudeSchema,
  longitude: longitudeSchema,
})

const PROVIDER = {
  id: 'nws',
  name: 'National Weather Service (NOAA) — alertes officielles',
  docsUrl: 'https://www.weather.gov/documentation/services-web-api',
  coverageNote:
    'Couverture : États-Unis uniquement (y compris zones maritimes américaines). Hors de cette zone, aucune alerte officielle n’est disponible via ce service.',
} as const

const NOTES = [
  'Les alertes affichées sont celles publiées par le NWS (NOAA), reproduites sans modification : Météo Orpin ne les calcule pas.',
  'Une anomalie statistique (écarts σ de la vue Anomalies) n’est pas une alerte météorologique officielle.',
  'Hors couverture NWS, aucune alerte officielle n’est affichée : l’application ne prétend pas couvrir les alertes des autres pays.',
]

/**
 * GET /api/weather/alerts?latitude=&longitude=
 * Alertes météorologiques officielles actives du NWS (États-Unis uniquement).
 * Hors couverture (HTTP 400/404 du NWS) : réponse 200 avec `available: false`.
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

  const url = buildNwsAlertsUrl({
    latitude: parsed.data.latitude,
    longitude: parsed.data.longitude,
  })
  const base: Pick<AlertsResponse, 'provider' | 'retrievedAt' | 'notes'> = {
    provider: PROVIDER,
    retrievedAt: new Date().toISOString(),
    notes: NOTES,
  }

  try {
    const response = await fetch(url, {
      headers: {
        'User-Agent': nwsUserAgent(),
        Accept: 'application/geo+json',
      },
      next: { revalidate: CACHE_SECONDS },
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    })

    // Hors couverture américaine, le NWS répond 400 (point invalide) ou 404.
    if (response.status === 400 || response.status === 404) {
      const body: AlertsResponse = {
        ...base,
        available: false,
        reason:
          'Localisation hors couverture du NWS (États-Unis uniquement) : aucune alerte officielle n’est disponible via ce service pour cette zone.',
        alerts: [],
      }
      return jsonWithCache(body, CACHE_SECONDS)
    }

    const payload = (await response.json().catch(() => null)) as unknown
    if (!response.ok || payload === null) {
      console.error(`[nws] ${url.pathname} → HTTP ${response.status}`)
      return NextResponse.json(
        { error: 'Service d’alertes officielles indisponible pour le moment' },
        { status: 502 },
      )
    }

    const alerts = parseNwsAlertsPayload(payload)
    if (alerts === null) {
      console.error('[nws] réponse invalide (schéma)')
      return NextResponse.json(
        { error: 'Réponse du service d’alertes officielles invalide' },
        { status: 502 },
      )
    }

    const body: AlertsResponse = {
      ...base,
      available: true,
      reason: null,
      alerts,
    }
    return jsonWithCache(body, CACHE_SECONDS)
  } catch (error) {
    const isTimeout =
      error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')
    console.error('[nws] fetch failed:', error)
    return NextResponse.json(
      {
        error: isTimeout
          ? 'Le service d’alertes officielles n’a pas répondu à temps'
          : 'Service d’alertes officielles injoignable',
      },
      { status: isTimeout ? 504 : 502 },
    )
  }
}
