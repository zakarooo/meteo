/**
 * Barème indicatif de l'indice européen de qualité de l'air (EAQI), tel que
 * documenté par Open-Meteo Air Quality API (https://open-meteo.com/en/docs/air-quality-api, consulté le 28/12/2026) :
 * 0–20 bon, 20–40 moyen, 40–60 dégradé, 60–80 mauvais, 80–100 très mauvais, > 100 extrêmement mauvais.
 * Échelle descriptive du fournisseur — ne constitue pas un avis sanitaire.
 */
export interface AqiBand {
  label: string
  tone: "ok" | "info" | "warn" | "critical" | "neutral"
}

export function europeanAqiBand(value: number | null | undefined): AqiBand {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return { label: "Non disponible", tone: "neutral" }
  }
  if (value <= 20) return { label: "Bon", tone: "ok" }
  if (value <= 40) return { label: "Moyen", tone: "info" }
  if (value <= 60) return { label: "Dégradé", tone: "warn" }
  if (value <= 80) return { label: "Mauvais", tone: "critical" }
  if (value <= 100) return { label: "Très mauvais", tone: "critical" }
  return { label: "Extrêmement mauvais", tone: "critical" }
}
