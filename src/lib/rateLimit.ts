/**
 * Rate limiting en mémoire, best-effort (par instance serverless).
 * Suffit pour protéger l'API Open-Meteo gratuite contre les boucles accidentelles ;
 * pour une garantie distribuée, brancher Upstash Redis ou Vercel Firewall.
 */
const buckets = new Map<string, number[]>()
const MAX_BUCKETS = 5000

export interface RateLimitResult {
  ok: boolean
  retryAfter: number
}

export function rateLimit(
  request: Request,
  options: { limit: number; windowMs: number },
): RateLimitResult {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown"
  const now = Date.now()
  const recent = (buckets.get(ip) ?? []).filter((t) => now - t < options.windowMs)

  if (recent.length >= options.limit) {
    buckets.set(ip, recent)
    const retryAfter = Math.max(
      1,
      Math.ceil((options.windowMs - (now - recent[0])) / 1000),
    )
    return { ok: false, retryAfter }
  }

  recent.push(now)
  buckets.set(ip, recent)

  if (buckets.size > MAX_BUCKETS) {
    for (const [key, stamps] of buckets) {
      if (!stamps.length || now - stamps[stamps.length - 1] > options.windowMs) {
        buckets.delete(key)
      }
    }
  }

  return { ok: true, retryAfter: 0 }
}
