import { NextResponse } from "next/server"

const UPSTREAM_TIMEOUT_MS = 8000
const MAX_ATTEMPTS = 2
const RETRY_DELAY_MS = 300

export type UpstreamFailureKind = "timeout" | "network" | "http" | "invalid_payload"

export type UpstreamResult<T> =
  | { ok: true; data: T }
  | { ok: false; response: NextResponse; kind: UpstreamFailureKind }

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function isAbortError(error: unknown): boolean {
  return (
    error instanceof Error &&
    (error.name === "TimeoutError" || error.name === "AbortError")
  )
}

function failureResponse(kind: UpstreamFailureKind): NextResponse {
  if (kind === "timeout") {
    return NextResponse.json(
      { error: "Le service météo n'a pas répondu à temps" },
      { status: 504 },
    )
  }
  if (kind === "invalid_payload") {
    return NextResponse.json(
      { error: "Réponse du service météo invalide" },
      { status: 502 },
    )
  }
  if (kind === "network") {
    return NextResponse.json(
      { error: "Service météo injoignable" },
      { status: 502 },
    )
  }
  return NextResponse.json(
    { error: "Données météo indisponibles pour le moment" },
    { status: 502 },
  )
}

/**
 * Appelle un endpoint Open-Meteo avec :
 * - timeout de 8 s par tentative ;
 * - une nouvelle tentative (300 ms) sur erreur réseau, timeout ou HTTP 5xx ;
 * - validation optionnelle de la charge utile (`parse`) : une réponse 200
 *   malformée devient un 502 « Réponse du service météo invalide » ;
 * - cache Next.js (`revalidate`).
 */
export async function fetchOpenMeteo<T = Record<string, unknown>>(
  url: URL,
  revalidateSeconds: number,
  parse?: (payload: unknown) => T | null,
): Promise<UpstreamResult<T>> {
  let lastKind: UpstreamFailureKind = "network"

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      const response = await fetch(url, {
        next: { revalidate: revalidateSeconds },
        signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      })
      const payload = (await response.json().catch(() => null)) as unknown

      if (response.status >= 500) {
        lastKind = "http"
        console.error(
          `[open-meteo] ${url.pathname} → HTTP ${response.status} (tentative ${attempt}/${MAX_ATTEMPTS})`,
        )
        if (attempt < MAX_ATTEMPTS) {
          await delay(RETRY_DELAY_MS)
          continue
        }
        return { ok: false, kind: lastKind, response: failureResponse(lastKind) }
      }

      const errorFlag =
        !!payload &&
        typeof payload === "object" &&
        Boolean((payload as { error?: unknown }).error)

      if (!response.ok || payload === null || errorFlag) {
        const reason =
          typeof (payload as { reason?: unknown } | null)?.reason === "string"
            ? (payload as { reason: string }).reason
            : `HTTP ${response.status}`
        console.error(`[open-meteo] ${url.pathname} → ${reason}`)
        return { ok: false, kind: "http", response: failureResponse("http") }
      }

      const data = parse ? parse(payload) : (payload as T)
      if (data === null) {
        console.error(`[open-meteo] ${url.pathname} → réponse invalide (schéma)`)
        return {
          ok: false,
          kind: "invalid_payload",
          response: failureResponse("invalid_payload"),
        }
      }
      return { ok: true, data }
    } catch (error) {
      lastKind = isAbortError(error) ? "timeout" : "network"
      console.error(
        `[open-meteo] ${url.pathname} → ${lastKind === "timeout" ? "timeout" : "erreur réseau"} (tentative ${attempt}/${MAX_ATTEMPTS})`,
      )
      if (attempt < MAX_ATTEMPTS) {
        await delay(RETRY_DELAY_MS)
        continue
      }
      return { ok: false, kind: lastKind, response: failureResponse(lastKind) }
    }
  }

  return { ok: false, kind: lastKind, response: failureResponse(lastKind) }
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
