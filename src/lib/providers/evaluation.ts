import type {
  ErrorMetrics,
  ModelVerification,
  NullableSeries,
  VerificationMetricRow,
  VerificationVariable,
} from "./types"

export const VERIFICATION_VARIABLES: VerificationVariable[] = [
  "temperature_2m",
  "precipitation",
  "wind_speed_10m",
]

/** Échéances disponibles dans cette version (J+1, J+2, J+3). */
export const VERIFICATION_LEAD_DAYS = [1, 2, 3] as const

export interface PreviousLeadSeries {
  leadDay: number
  /** °C — valeur prédite `leadDay` jours avant l'échéance */
  temperature_2m: NullableSeries
  /** mm */
  precipitation: NullableSeries
  /** km/h */
  wind_speed_10m: NullableSeries
}

export interface PreviousRunsModel {
  modelId: string
  /** Heures locales (chaînes Open-Meteo sans offset, ex. "2026-12-21T00:00") */
  time: string[]
  leads: PreviousLeadSeries[]
}

export interface ArchiveReference {
  time: string[]
  /** °C — réanalyse ERA5 (archive Open-Meteo), pas une mesure de station */
  temperature_2m: NullableSeries
  precipitation: NullableSeries
  wind_speed_10m: NullableSeries
}

function round3(value: number): number {
  return Math.round(value * 1000) / 1000
}

/**
 * Mailles d'erreur classiques d'une prévision par rapport à une référence :
 * - biais = moyenne(prévision − référence)
 * - MAE  = moyenne(|prévision − référence|)
 * - RMSE = racine(moyenne((prévision − référence)²))
 * Les paires incomplètes (valeur absente/non finie) sont ignorées.
 * Retourne `null` si aucune paire exploitable.
 */
export function computeErrorMetrics(
  pairs: Array<{ predicted: number | null | undefined; reference: number | null | undefined }>,
): ErrorMetrics | null {
  const errors: number[] = []
  for (const pair of pairs) {
    if (typeof pair.predicted !== "number" || !Number.isFinite(pair.predicted)) continue
    if (typeof pair.reference !== "number" || !Number.isFinite(pair.reference)) continue
    errors.push(pair.predicted - pair.reference)
  }
  if (!errors.length) return null
  const n = errors.length
  const mae = errors.reduce((sum, e) => sum + Math.abs(e), 0) / n
  const rmse = Math.sqrt(errors.reduce((sum, e) => sum + e * e, 0) / n)
  const bias = errors.reduce((sum, e) => sum + e, 0) / n
  return { n, mae: round3(mae), rmse: round3(rmse), bias: round3(bias) }
}

/**
 * Évalue les séries de prévisions passées d'un modèle (Previous Runs API)
 * contre une référence alignée par horodatage (réanalyse ERA5).
 */
export function evaluateModelAgainstReference(
  model: PreviousRunsModel,
  reference: ArchiveReference,
): ModelVerification {
  const referenceIndex = new Map<string, number>()
  reference.time.forEach((time, index) => referenceIndex.set(time, index))

  const metrics: VerificationMetricRow[] = []
  for (const lead of model.leads) {
    for (const variable of VERIFICATION_VARIABLES) {
      const predictedSeries = lead[variable]
      const referenceSeries = reference[variable]
      const pairs: Array<{ predicted: number | null; reference: number | null }> = []
      for (let i = 0; i < model.time.length; i++) {
        const refIndex = referenceIndex.get(model.time[i])
        if (refIndex === undefined) continue
        pairs.push({ predicted: predictedSeries[i] ?? null, reference: referenceSeries[refIndex] ?? null })
      }
      const error = computeErrorMetrics(pairs)
      if (error) metrics.push({ leadDay: lead.leadDay, variable, ...error })
    }
  }
  return { modelId: model.modelId, metrics }
}
