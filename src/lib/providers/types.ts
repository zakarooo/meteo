import type { WeatherModelInfo } from "./open-meteo-models"

/** Série numérique normalisée : chaque valeur absente ou non finie devient `null`. */
export type NullableSeries = Array<number | null>

export interface ModelHourlySeries {
  time: string[]
  /** °C */
  temperature_2m: NullableSeries
  /** mm (somme de l'heure précédente) */
  precipitation: NullableSeries
  /** km/h (moyenne horaire à 10 m) */
  wind_speed_10m: NullableSeries
}

export interface ModelDailySeries {
  time: string[]
  /** °C */
  temperature_2m_max: NullableSeries
  temperature_2m_min: NullableSeries
  /** mm */
  precipitation_sum: NullableSeries
  /** km/h */
  wind_speed_10m_max: NullableSeries
}

export interface ModelForecast {
  modelId: string
  hourly: ModelHourlySeries
  daily: ModelDailySeries
}

/** Réponse de `GET /api/weather/models`. */
export interface ModelsResponse {
  provider: {
    id: string
    name: string
    docsUrl: string
    licence: string
    attribution: string
  }
  /** Date/heure ISO de récupération côté serveur */
  retrievedAt: string
  timezone: string | null
  elevation: number | null
  forecastDays: number
  units: { temperature: string; precipitation: string; windSpeed: string }
  models: ModelForecast[]
  /** Modèles demandés absents de la réponse upstream */
  missing: string[]
  catalogue: WeatherModelInfo[]
  notes: string[]
}

export type VerificationVariable = "temperature_2m" | "precipitation" | "wind_speed_10m"

export interface ErrorMetrics {
  /** Nombre de paires prévision / référence effectivement comparées */
  n: number
  /** Erreur absolue moyenne (même unité que la variable) */
  mae: number
  /** Racine de l'erreur quadratique moyenne (même unité) */
  rmse: number
  /** Biais moyen = moyenne(prévision − référence) */
  bias: number
}

export interface VerificationMetricRow extends ErrorMetrics {
  leadDay: number
  variable: VerificationVariable
}

export interface ModelVerification {
  modelId: string
  metrics: VerificationMetricRow[]
}

/** Réponse de `GET /api/weather/verification`. */
export interface VerificationResponse {
  reference: {
    id: "era5-reanalysis"
    label: string
    description: string
  }
  retrievedAt: string
  period: { start: string; end: string; days: number } | null
  leadDays: number[]
  variables: VerificationVariable[]
  models: ModelVerification[]
  missing: string[]
  catalogue: WeatherModelInfo[]
  notes: string[]
}
