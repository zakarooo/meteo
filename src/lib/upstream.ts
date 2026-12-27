import { NextResponse } from "next/server"

const UPSTREAM_TIMEOUT_MS = 8000

type UpstreamResult =
  | { ok: true; data: Record<string, unknown> }
  | { ok: false; response: NextResponse }

/**
 * Appelle Open-Meteo avec timeout et cache Next.js, et convertit toute erreur
 * upstream en réponse HTTP explicite (502 / 504) au lieu de relayer un 200.
 */
export async function fetchOpenMeteo(
  url: URL,
  revalidateSeconds: number,
): Promise<UpstreamResult> {
  try {
    const response = await fetch(url, {
      next: { revalidate: revalidateSeconds },
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    })
    const data = (await response.json().catch(() => null)) as Record<string, unknown> | null

    if (!response.ok || !data || data.error) {
      const reason =
        typeof data?.reason === "string" ? data.reason : `HTTP ${response.status}`
      console.error(`[open-meteo] ${url.pathname} → ${reason}`)
      return {
        ok: false,
        response: NextResponse.json(
          { error: "Données météo indisponibles pour le moment" },
          { status: 502 },
        ),
      }
    }

    return { ok: true, data }
  } catch (error) {
    const isTimeout =
      error instanceof Error &&
      (error.name === "TimeoutError" || error.name === "AbortError")
    console.error(`[open-meteo] ${url.pathname} →`, error)
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: isTimeout
            ? "Le service météo n'a pas répondu à temps"
            : "Service météo injoignable",
        },
        { status: isTimeout ? 504 : 502 },
      ),
    }
  }
}

/** Réponse JSON avec cache CDN explicite. */
export function jsonWithCache(data: unknown, seconds: number, status = 200): NextResponse {
  return NextResponse.json(data, {
    status,
    headers: {
      "Cache-Control": `public, s-maxage=${seconds}, stale-while-revalidate=${seconds * 6}`,
    },
  })
}
