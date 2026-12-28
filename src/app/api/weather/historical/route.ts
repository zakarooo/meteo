import { NextRequest, NextResponse } from 'next/server'
import { historicalQuerySchema, todayUtcIso, zodErrorMessage } from '@/lib/schemas'
import { rateLimit } from '@/lib/rateLimit'
import { fetchOpenMeteo, jsonWithCache } from '@/lib/upstream'
import { historicalPayloadSchema, parseWithSchema } from '@/lib/providers/open-meteo'

const CACHE_SECONDS = 3600

export async function GET(request: NextRequest) {
  const limited = rateLimit(request, { limit: 30, windowMs: 60_000 })
  if (!limited.ok) {
    return NextResponse.json(
      { error: 'Trop de requêtes, veuillez réessayer dans un instant' },
      { status: 429, headers: { 'Retry-After': String(limited.retryAfter) } },
    )
  }

  const params = request.nextUrl.searchParams
  const parsed = historicalQuerySchema.safeParse({
    latitude: params.get('latitude') ?? '',
    longitude: params.get('longitude') ?? '',
    start_date: params.get('start_date') ?? '',
    end_date: params.get('end_date') ?? '',
  })
  if (!parsed.success) {
    return NextResponse.json({ error: zodErrorMessage(parsed.error) }, { status: 400 })
  }
  const { latitude, longitude, start_date, end_date } = parsed.data

  // L'archive Open-Meteo refuse une end_date postérieure à la date UTC courante.
  // Un client dans un fuseau en avance sur UTC envoie « aujourd'hui » en heure
  // locale (voire +1 jour toléré par le schéma) : on borne la requête à la date
  // UTC disponible au lieu de laisser l'archive répondre 400.
  const utcToday = todayUtcIso()
  const effectiveEndDate = end_date > utcToday ? utcToday : end_date
  if (effectiveEndDate < start_date) {
    return NextResponse.json(
      {
        error: `Données d'archive disponibles jusqu'au ${utcToday} (date UTC) : la date de début demandée est postérieure.`,
      },
      { status: 400 },
    )
  }

  const url = new URL('https://archive-api.open-meteo.com/v1/archive')
  url.searchParams.set('latitude', String(latitude))
  url.searchParams.set('longitude', String(longitude))
  url.searchParams.set('start_date', start_date)
  url.searchParams.set('end_date', effectiveEndDate)
  url.searchParams.set(
    'daily',
    'temperature_2m_mean,precipitation_sum,wind_speed_10m_max,relative_humidity_2m_mean,weathercode',
  )
  url.searchParams.set(
    'hourly',
    'temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m,weather_code',
  )
  url.searchParams.set('timezone', 'auto')

  const upstream = await fetchOpenMeteo(url, CACHE_SECONDS, (payload) =>
    parseWithSchema(historicalPayloadSchema, payload),
  )
  if (!upstream.ok) return upstream.response
  return jsonWithCache(upstream.data, CACHE_SECONDS)
}
