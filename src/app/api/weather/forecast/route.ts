import { NextRequest, NextResponse } from 'next/server'
import { forecastQuerySchema, zodErrorMessage } from '@/lib/schemas'
import { rateLimit } from '@/lib/rateLimit'
import { fetchOpenMeteo, jsonWithCache } from '@/lib/upstream'
import { forecastPayloadSchema, parseWithSchema } from '@/lib/providers/open-meteo'

const CACHE_SECONDS = 600

export async function GET(request: NextRequest) {
  const limited = rateLimit(request, { limit: 60, windowMs: 60_000 })
  if (!limited.ok) {
    return NextResponse.json(
      { error: 'Trop de requêtes, veuillez réessayer dans un instant' },
      { status: 429, headers: { 'Retry-After': String(limited.retryAfter) } },
    )
  }

  const params = request.nextUrl.searchParams
  const parsed = forecastQuerySchema.safeParse({
    latitude: params.get('latitude') ?? '',
    longitude: params.get('longitude') ?? '',
  })
  if (!parsed.success) {
    return NextResponse.json({ error: zodErrorMessage(parsed.error) }, { status: 400 })
  }
  const { latitude, longitude } = parsed.data

  const url = new URL('https://api.open-meteo.com/v1/forecast')
  url.searchParams.set('latitude', String(latitude))
  url.searchParams.set('longitude', String(longitude))
  url.searchParams.set(
    'current',
    'temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m,precipitation,pressure_msl,cloud_cover',
  )
  url.searchParams.set(
    'hourly',
    'temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m,wind_direction_10m,weather_code,pressure_msl,uv_index,visibility',
  )
  url.searchParams.set(
    'daily',
    'temperature_2m_max,temperature_2m_min,precipitation_sum,windspeed_10m_max,weathercode,relative_humidity_2m_mean,uv_index_max,sunrise,sunset',
  )
  url.searchParams.set('timezone', 'auto')
  url.searchParams.set('forecast_days', '10')

  // Validation de la réponse (Zod) : une réponse 200 incomplète devient un 502 explicite.
  const upstream = await fetchOpenMeteo(url, CACHE_SECONDS, (payload) =>
    parseWithSchema(forecastPayloadSchema, payload),
  )
  if (!upstream.ok) return upstream.response
  return jsonWithCache(upstream.data, CACHE_SECONDS)
}
