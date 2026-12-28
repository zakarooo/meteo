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

/* ----------------------------- Qualité de l'air ----------------------------- */

export interface AirQualityCurrent {
  time: string | null
  /** Indice européen (EAQI), 0–20 bon … > 100 extrêmement mauvais */
  european_aqi: number | null
  /** Indice américain (US AQI), 0–50 good … 300–500 hazardous */
  us_aqi: number | null
  /** µg/m³ */
  pm10: number | null
  pm2_5: number | null
  carbon_monoxide: number | null
  nitrogen_dioxide: number | null
  sulphur_dioxide: number | null
  ozone: number | null
}

export interface AirQualityHourly {
  time: string[]
  european_aqi: NullableSeries
  us_aqi: NullableSeries
  pm2_5: NullableSeries
  pm10: NullableSeries
}

/** Réponse de `GET /api/weather/air-quality`. */
export interface AirQualityResponse {
  provider: { id: string; name: string; docsUrl: string; licence: string; attribution: string }
  retrievedAt: string
  timezone: string | null
  units: { aqi: string; pollutants: string }
  current: AirQualityCurrent | null
  hourly: AirQualityHourly
  forecastDays: number
  notes: string[]
}

/* --------------------------- Ensemble (membres) ----------------------------- */

export interface EnsembleRow {
  time: string
  /** Quantiles empiriques (interpolation linéaire) des membres du fournisseur */
  p10: number | null
  p50: number | null
  p90: number | null
  /** Nombre de membres valides à cet horodatage */
  count: number
}

/** Réponse de `GET /api/weather/ensemble`. */
export interface EnsembleResponse {
  provider: { id: string; name: string; docsUrl: string; licence: string; attribution: string }
  retrievedAt: string
  timezone: string | null
  model: { id: string; label: string; members: number }
  forecastDays: number
  rows: EnsembleRow[]
  notes: string[]
}

/* ---------------------- Alertes officielles (NWS, US) ----------------------- */

export interface NormalizedAlert {
  id: string
  event: string
  severity: string
  urgency: string
  certainty: string
  headline: string
  area: string
  onset: string | null
  ends: string | null
  sender: string
  description: string
  instruction: string
}

/** Réponse de `GET /api/weather/alerts`. */
export interface AlertsResponse {
  provider: { id: string; name: string; docsUrl: string; coverageNote: string }
  retrievedAt: string
  available: boolean
  reason: string | null
  alerts: NormalizedAlert[]
  notes: string[]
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
