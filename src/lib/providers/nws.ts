/**
 * Connecteur NWS (National Weather Service, NOAA) — alertes officielles actives.
 * Endpoint : https://api.weather.gov/alerts/active?point=latitude,longitude
 * Documentation : https://www.weather.gov/documentation/services-web-api
 * Vérifié le 28/12/2026 : gratuit, sans clé, User-Agent descriptif requis ;
 * couverture États-Unis uniquement (HTTP 400/404 hors couverture).
 * Les alertes renvoyées sont celles du NWS : Météo Orpin ne les calcule pas.
 */
import { z } from "zod"
import type { NormalizedAlert } from "./types"

export const NWS_ALERTS_ENDPOINT = "https://api.weather.gov/alerts/active"
const NWS_DEFAULT_USER_AGENT = "meteo-orpin (https://meteo-orpin.vercel.app)"

/** En-tête User-Agent attendu par le NWS (configurable via NWS_USER_AGENT, sans secret). */
export function nwsUserAgent(): string {
  const configured = process.env.NWS_USER_AGENT?.trim()
  return configured || NWS_DEFAULT_USER_AGENT
}

export function buildNwsAlertsUrl(req: { latitude: number; longitude: number }): URL {
  const url = new URL(NWS_ALERTS_ENDPOINT)
  url.searchParams.set("point", `${req.latitude.toFixed(4)},${req.longitude.toFixed(4)}`)
  return url
}

const optionalString = z.string().nullable().optional()

const alertFeatureSchema = z.looseObject({
  id: z.string().optional(),
  properties: z.looseObject({
    id: optionalString,
    event: optionalString,
    severity: optionalString,
    urgency: optionalString,
    certainty: optionalString,
    headline: optionalString,
    areaDesc: optionalString,
    onset: optionalString,
    ends: optionalString,
    effective: optionalString,
    expires: optionalString,
    senderName: optionalString,
    description: optionalString,
    instruction: optionalString,
  }),
})

const payloadSchema = z.looseObject({
  features: z.array(alertFeatureSchema),
})

const SEVERITY_ORDER: Record<string, number> = {
  Extreme: 0,
  Severe: 1,
  Moderate: 2,
  Minor: 3,
  Unknown: 4,
}

function text(value: string | null | undefined, fallback = ""): string {
  return typeof value === "string" && value.trim() ? value.trim() : fallback
}

/** Normalise les entités GeoJSON du NWS ; retourne null si la structure est invalide. */
export function parseNwsAlertsPayload(payload: unknown): NormalizedAlert[] | null {
  const parsed = payloadSchema.safeParse(payload)
  if (!parsed.success) return null

  const alerts: NormalizedAlert[] = []
  for (const feature of parsed.data.features) {
    const p = feature.properties
    const event = text(p.event, "Alerte")
    const severity = text(p.severity, "Unknown")
    alerts.push({
      id: text(feature.id ?? p.id, event),
      event,
      severity,
      urgency: text(p.urgency, "Unknown"),
      certainty: text(p.certainty, "Unknown"),
      headline: text(p.headline, event),
      area: text(p.areaDesc, "Zone non précisée"),
      onset: p.onset ?? p.effective ?? null,
      ends: p.ends ?? p.expires ?? null,
      sender: text(p.senderName, "NWS"),
      description: text(p.description, ""),
      instruction: text(p.instruction, ""),
    })
  }

  return alerts.sort(
    (a, b) =>
      (SEVERITY_ORDER[a.severity] ?? 4) - (SEVERITY_ORDER[b.severity] ?? 4) ||
      a.event.localeCompare(b.event),
  )
}
