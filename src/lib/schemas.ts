import { z } from "zod"

/** Période historique maximale acceptée (5 ans). */
export const MAX_HISTORY_DAYS = 366 * 5
/** L'archive Open-Meteo commence en 1940. */
export const MIN_HISTORY_DATE = "1940-01-01"

function numericParam(label: string) {
  return z
    .string()
    .trim()
    .regex(/^-?\d+(\.\d+)?$/, `${label} doit être un nombre`)
    .transform((v) => Number(v))
    .refine((n) => Number.isFinite(n), `${label} invalide`)
}

export const latitudeSchema = numericParam("latitude").refine(
  (n) => n >= -90 && n <= 90,
  "latitude doit être comprise entre -90 et 90",
)

export const longitudeSchema = numericParam("longitude").refine(
  (n) => n >= -180 && n <= 180,
  "longitude doit être comprise entre -180 et 180",
)

function isRealIsoDate(value: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!m) return false
  const y = Number(m[1])
  const mo = Number(m[2])
  const d = Number(m[3])
  const dt = new Date(Date.UTC(y, mo - 1, d))
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === mo - 1 &&
    dt.getUTCDate() === d
  )
}

const isoDate = z
  .string()
  .trim()
  .refine(isRealIsoDate, "Date invalide (format attendu : AAAA-MM-JJ)")

const DAY_MS = 86_400_000

export function todayUtcIso(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10)
}

export const forecastQuerySchema = z.object({
  latitude: latitudeSchema,
  longitude: longitudeSchema,
})

export const historicalQuerySchema = z
  .object({
    latitude: latitudeSchema,
    longitude: longitudeSchema,
    start_date: isoDate,
    end_date: isoDate,
  })
  .superRefine((q, ctx) => {
    const start = Date.parse(`${q.start_date}T00:00:00Z`)
    const end = Date.parse(`${q.end_date}T00:00:00Z`)
    if (Number.isNaN(start) || Number.isNaN(end)) return
    if (end < start) {
      ctx.addIssue({
        code: "custom",
        path: ["end_date"],
        message: "end_date doit être supérieure ou égale à start_date",
      })
    }
    if (q.start_date < MIN_HISTORY_DATE) {
      ctx.addIssue({
        code: "custom",
        path: ["start_date"],
        message: `start_date doit être postérieure au ${MIN_HISTORY_DATE}`,
      })
    }
    // Tolérance d'un jour pour les fuseaux horaires en avance sur UTC.
    if (end > Date.parse(todayUtcIso()) + DAY_MS) {
      ctx.addIssue({
        code: "custom",
        path: ["end_date"],
        message: "end_date ne peut pas être dans le futur",
      })
    }
    if ((end - start) / DAY_MS > MAX_HISTORY_DAYS) {
      ctx.addIssue({
        code: "custom",
        path: ["end_date"],
        message: "Période limitée à 5 ans",
      })
    }
  })

export const geocodingQuerySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Le nom de la ville est requis")
    .max(100, "Le nom de la ville est trop long"),
})

export type ForecastQuery = z.infer<typeof forecastQuerySchema>
export type HistoricalQuery = z.infer<typeof historicalQuerySchema>
export type GeocodingQuery = z.infer<typeof geocodingQuerySchema>

export function zodErrorMessage(error: z.ZodError): string {
  return error.issues.map((issue) => issue.message).join(" ; ")
}
