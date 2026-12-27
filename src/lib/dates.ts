/**
 * Utilitaires de dates « wall-clock ».
 *
 * Open-Meteo renvoie, avec `timezone=auto`, des heures locales à la ville
 * SANS offset (ex. "2026-12-27T00:00"). On ne passe donc jamais ces chaînes
 * dans `new Date(...)` côté affichage : on formate directement leurs composants
 * (date/heure telles que fournies par l'API) pour éviter tout décalage lié au
 * fuseau du navigateur.
 */

/** Sépare une chaîne Open-Meteo en partie date (AAAA-MM-JJ) et heure (HH:mm). */
export function splitWallClock(value: string): { date: string; time: string } {
  const [datePart = "", timePart = ""] = value.split("T")
  return { date: datePart, time: timePart.slice(0, 5) }
}

function utcDateFromIsoDate(date: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  if (!m) return null
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])))
}

/** Formate la date d'une chaîne locale Open-Meteo, sans conversion de fuseau. */
export function formatWallDate(
  value: string,
  options: Intl.DateTimeFormatOptions,
): string {
  const { date } = splitWallClock(value)
  const d = utcDateFromIsoDate(date)
  if (!d) return value
  return d.toLocaleDateString("fr-FR", { ...options, timeZone: "UTC" })
}

/** Heure « HH:mm » d'une chaîne locale Open-Meteo (ex. "2026-12-27T14:00" → "14:00"). */
export function formatWallTime(value: string): string {
  return splitWallClock(value).time
}

/** Date locale du navigateur au format AAAA-MM-JJ (sans passer par UTC). */
export function toIsoDateLocal(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, "0")
  const d = String(date.getDate()).padStart(2, "0")
  return `${y}-${m}-${d}`
}

/** Soustrait des années en conservant le jour local (gère le 29 février). */
export function shiftYearsLocal(date: Date, years: number): Date {
  const targetYear = date.getFullYear() + years
  const candidate = new Date(targetYear, date.getMonth(), date.getDate())
  if (candidate.getMonth() !== date.getMonth()) {
    // 29 février → 28 février pour une année non bissextile
    return new Date(targetYear, date.getMonth(), 28)
  }
  return candidate
}
