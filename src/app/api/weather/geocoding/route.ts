import { NextRequest, NextResponse } from 'next/server'
import { geocodingQuerySchema, zodErrorMessage } from '@/lib/schemas'
import { rateLimit } from '@/lib/rateLimit'
import { fetchOpenMeteo, jsonWithCache } from '@/lib/upstream'
import { geocodingResultSchema, parseWithSchema } from '@/lib/providers/open-meteo'

const CACHE_SECONDS = 86400

export async function GET(request: NextRequest) {
  const limited = rateLimit(request, { limit: 60, windowMs: 60_000 })
  if (!limited.ok) {
    return NextResponse.json(
      { error: 'Trop de requêtes, veuillez réessayer dans un instant' },
      { status: 429, headers: { 'Retry-After': String(limited.retryAfter) } },
    )
  }

  const parsed = geocodingQuerySchema.safeParse({
    name: request.nextUrl.searchParams.get('name') ?? '',
  })
  if (!parsed.success) {
    return NextResponse.json({ error: zodErrorMessage(parsed.error) }, { status: 400 })
  }

  const url = new URL('https://geocoding-api.open-meteo.com/v1/search')
  url.searchParams.set('name', parsed.data.name)
  url.searchParams.set('count', '1')
  url.searchParams.set('language', 'fr')
  url.searchParams.set('format', 'json')

  const upstream = await fetchOpenMeteo(url, CACHE_SECONDS)
  if (!upstream.ok) return upstream.response

  const results = upstream.data.results as Array<Record<string, unknown>> | undefined
  if (!Array.isArray(results) || results.length === 0) {
    return NextResponse.json({ error: 'Ville introuvable' }, { status: 404 })
  }

  const first = parseWithSchema(geocodingResultSchema, results[0])
  if (!first) {
    return NextResponse.json(
      { error: 'Réponse du service de géocodage invalide' },
      { status: 502 },
    )
  }

  return jsonWithCache(first, CACHE_SECONDS)
}
