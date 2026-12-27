import { formatWallDate, formatWallTime } from "@/lib/dates"

export interface HistoricalData {
  daily: {
    time: string[]
    temperature_2m_mean: number[]
    relative_humidity_2m_mean: number[]
    precipitation_sum: number[]
    wind_speed_10m_max: number[]
    weathercode: number[]
  }
  hourly: {
    time: string[]
    temperature_2m: number[]
    relative_humidity_2m: number[]
    precipitation: number[]
    wind_speed_10m: number[]
    weather_code: number[]
  }
}

export interface ForecastData {
  current: {
    time: string
    temperature_2m: number
    relative_humidity_2m: number
    apparent_temperature: number
    weather_code: number
    wind_speed_10m: number
    precipitation: number
    pressure_msl?: number | null
    wind_direction_10m?: number | null
    wind_gusts_10m?: number | null
    cloud_cover?: number | null
  }
  daily: {
    time: string[]
    temperature_2m_max: number[]
    temperature_2m_min: number[]
    precipitation_sum: number[]
    windspeed_10m_max: number[]
    weathercode: number[]
    relative_humidity_2m_mean: number[]
    sunrise: string[]
    sunset: string[]
    uv_index_max?: Array<number | null>
  }
  hourly: {
    time: string[]
    temperature_2m: number[]
    relative_humidity_2m: number[]
    precipitation: number[]
    wind_speed_10m: number[]
    weather_code: number[]
    wind_direction_10m?: number[]
    pressure_msl?: number[]
    uv_index?: number[]
    visibility?: number[]
  }
}

export interface WeatherData {
  city: string
  country: string
  latitude: number
  longitude: number
  timezone?: string
  elevation?: number
  historical: HistoricalData | null
  forecast: ForecastData | null
}

export interface ChartPoint {
  key: string
  label: string
  fullLabel: string
  temp: number | null
  tempMin: number | null
  tempMax: number | null
  bandLow: number | null
  bandHigh: number | null
  rain: number | null
  wind: number | null
  humidity: number | null
  isForecast: boolean
  forecastIndex: number
  weathercode: number | null
  trend: number | null
  movingAvg: number | null
}

export type Granularity = 'hourly' | 'daily'
export type TimeRange = '24h' | '7j' | '30j' | '90j' | 'tout'

export function mean(values: number[]): number {
  const clean = values.filter((v) => typeof v === "number" && !Number.isNaN(v))
  if (!clean.length) return 0
  return clean.reduce((a, b) => a + b, 0) / clean.length
}

export function std(values: number[]): number {
  const clean = values.filter((v) => typeof v === "number" && !Number.isNaN(v))
  if (!clean.length) return 0
  const m = mean(clean)
  return Math.sqrt(clean.reduce((a, b) => a + Math.pow(b - m, 2), 0) / clean.length)
}

export function variance(values: number[]): number {
  const clean = values.filter((v) => typeof v === "number" && !Number.isNaN(v))
  if (!clean.length) return 0
  const m = mean(clean)
  return clean.reduce((a, b) => a + Math.pow(b - m, 2), 0) / clean.length
}

/** Échelle thermique dynamique chaud -> froid */
export function tempColor(t: number): string {
  if (t <= -15) return '#2563eb'
  if (t <= -5) return '#38bdf8'
  if (t <= 5) return '#22d3ee'
  if (t <= 12) return '#34d399'
  if (t <= 18) return '#a3e635'
  if (t <= 24) return '#facc15'
  if (t <= 30) return '#fb923c'
  if (t <= 35) return '#f87171'
  return '#ef4444'
}

export function formatDate(iso: string): string {
  return formatWallDate(iso, { day: '2-digit', month: 'short' })
}

export function formatDateFull(iso: string): string {
  return formatWallDate(iso, {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

export function formatHour(iso: string): string {
  return formatWallTime(iso)
}

/** Libellé WMO (codes 0–99) tel que défini par Open-Meteo. */
export function getWeatherLabel(code: number | null | undefined): string {
  if (code == null) return 'Variable'
  if (code === 0) return 'Ciel dégagé'
  if (code === 1) return 'Peu nuageux'
  if (code === 2) return 'Partiellement nuageux'
  if (code === 3) return 'Couvert'
  if (code === 45 || code === 48) return 'Brouillard'
  if (code >= 51 && code <= 57) return 'Bruine'
  if (code >= 61 && code <= 67) return 'Pluie'
  if (code >= 71 && code <= 77) return 'Neige'
  if (code >= 80 && code <= 82) return 'Averses'
  if (code === 85 || code === 86) return 'Averses de neige'
  if (code >= 95) return 'Orage'
  return 'Variable'
}

export function median(values: number[]): number | null {
  const clean = values
    .filter((v) => typeof v === "number" && !Number.isNaN(v))
    .sort((a, b) => a - b)
  if (!clean.length) return null
  const mid = Math.floor(clean.length / 2)
  return clean.length % 2 === 0 ? (clean[mid - 1] + clean[mid]) / 2 : clean[mid]
}

/** Direction du vent en degrés → rose des vents à 8 secteurs (en français). */
export function windDirectionLabel(degrees: number | null | undefined): string {
  if (degrees == null || Number.isNaN(degrees)) return '—'
  const sectors = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO']
  const normalized = ((degrees % 360) + 360) % 360
  return sectors[Math.round(normalized / 45) % 8]
}

export interface TrendResult {
  slope: number
  intercept: number
}

/** Régression linéaire par moindres carrés sur des valeurs indexées dans le temps */
export function linearRegression(values: number[]): TrendResult {
  const clean: number[] = []
  for (let i = 0; i < values.length; i++) {
    if (typeof values[i] === "number" && !Number.isNaN(values[i])) clean.push(values[i])
  }
  const n = clean.length
  if (n < 2) return { slope: 0, intercept: clean[0] ?? 0 }
  const xMean = (n - 1) / 2
  const yMean = mean(clean)
  let num = 0
  let den = 0
  for (let i = 0; i < n; i++) {
    num += (i - xMean) * (clean[i] - yMean)
    den += Math.pow(i - xMean, 2)
  }
  const slope = den === 0 ? 0 : num / den
  return { slope, intercept: yMean - slope * xMean }
}

/** Moyenne mobile simple (fenêtre glissante) ; null tant que la fenêtre est incomplète */
export function movingAverage(values: (number | null)[], window: number): (number | null)[] {
  return values.map((_, i) => {
    if (i < window - 1) return null
    const slice = values
      .slice(i - window + 1, i + 1)
      .filter((v): v is number => typeof v === "number" && !Number.isNaN(v))
    return slice.length ? mean(slice) : null
  })
}

export interface StabilityResult {
  /** Écart-type (population) des températures moyennes journalières historiques, en °C */
  std: number
  label: string
  color: string
  /** std borné à [0, 1] pour l'affichage (jauge), sans signification probabiliste */
  dispersion: number
}

/**
 * Décrit la dispersion des températures historiques.
 * ⚠️ Ce n'est PAS un indice de confiance de prévision : aucune prévision n'est évaluée ici.
 */
export function computeStability(historical: HistoricalData | null): StabilityResult {
  if (!historical?.daily?.temperature_2m_mean?.length) {
    return { std: 0, label: 'Indisponible', color: '#94a3b8', dispersion: 0 }
  }
  const stdValue = std(historical.daily.temperature_2m_mean)

  let label: string
  let color: string

  if (stdValue < 4) {
    label = 'Dispersion faible'
    color = '#10b981'
  } else if (stdValue < 6) {
    label = 'Dispersion modérée'
    color = '#f59e0b'
  } else {
    label = 'Dispersion forte'
    color = '#ef4444'
  }

  return { std: stdValue, label, color, dispersion: Math.min(stdValue / 10, 1) }
}

/**
 * Fusionne les données historiques et prévisionnelles en une série
 * horaire homogène (24h).
 */
export function buildHourlyPoints(weatherData: WeatherData): ChartPoint[] {
  const points: ChartPoint[] = []
  const hist = weatherData.historical?.hourly
  const fore = weatherData.forecast?.hourly
  const stdValue = std(hist?.temperature_2m ?? [])

  const push = (time: string, data: {
    temp: number | null
    humidity: number | null
    rain: number | null
    wind: number | null
    weathercode: number | null
  }, isForecast: boolean, forecastIndex: number) => {
    const label = formatWallTime(time)
    // Plage descriptive ±σ sur l'historique uniquement. Aucune bande n'est inventée pour les prévisions.
    const spread = isForecast ? null : stdValue
    const temp = data.temp
    points.push({
      key: time,
      label,
      fullLabel: formatWallDate(time, { weekday: "short", day: "2-digit", month: "short" }) + " · " + label,
      temp,
      tempMin: null,
      tempMax: null,
      bandLow: temp != null && spread != null ? temp - spread : null,
      bandHigh: temp != null && spread != null ? temp + spread : null,
      rain: data.rain,
      wind: data.wind,
      humidity: data.humidity,
      isForecast,
      forecastIndex,
      trend: null,
      movingAvg: null,
      weathercode: data.weathercode,
    })
  }

  if (hist) {
    const n = hist.time.length
    for (let i = 0; i < n; i++) {
      push(hist.time[i], {
        temp: hist.temperature_2m[i],
        humidity: hist.relative_humidity_2m[i],
        rain: hist.precipitation[i],
        wind: hist.wind_speed_10m[i],
        weathercode: hist.weather_code?.[i] ?? null,
      }, false, 0)
    }
  }

  if (fore) {
    const n = fore.time.length
    for (let i = 0; i < n; i++) {
      push(fore.time[i], {
        temp: fore.temperature_2m[i],
        humidity: fore.relative_humidity_2m[i],
        rain: fore.precipitation[i],
        wind: fore.wind_speed_10m[i],
        weathercode: fore.weather_code?.[i] ?? null,
      }, true, i)
    }
  }

  return points
}

/**
 * Fusionne les données historiques et prévisionnelles en une série
 * quotidienne homogène (fan chart).
 */
export function buildDailyPoints(weatherData: WeatherData): ChartPoint[] {
  const points: ChartPoint[] = []
  const seen = new Set<string>()

  const hist = weatherData.historical?.daily
  const fore = weatherData.forecast?.daily
  const stdValue = std(hist?.temperature_2m_mean ?? [])

  if (hist) {
    const n = hist.time.length
    for (let i = 0; i < n; i++) {
      const date = hist.time[i]
      seen.add(date)
      const temp = hist.temperature_2m_mean[i] ?? null
      points.push({
        key: date,
        label: formatDate(date),
        fullLabel: formatDateFull(date),
        temp,
        tempMin: null,
        tempMax: null,
        bandLow: temp != null ? temp - stdValue : null,
        bandHigh: temp != null ? temp + stdValue : null,
        rain: hist.precipitation_sum[i] ?? null,
        wind: hist.wind_speed_10m_max[i] ?? null,
        humidity: hist.relative_humidity_2m_mean?.[i] ?? null,
        isForecast: false,
        forecastIndex: 0,
        trend: null,
        movingAvg: null,
        weathercode: hist.weathercode?.[i] ?? null,
      })
    }
  }

  if (fore) {
    const n = fore.time.length
    for (let i = 0; i < n; i++) {
      const date = fore.time[i]
      if (seen.has(date)) continue
      const max = fore.temperature_2m_max[i] ?? null
      const min = fore.temperature_2m_min[i] ?? null
      const mid = max != null && min != null ? (max + min) / 2 : null
      points.push({
        key: date,
        label: formatDate(date),
        fullLabel: formatDateFull(date),
        temp: mid,
        tempMin: min,
        tempMax: max,
        // Pas de bande ±σ pour les prévisions : ce serait une incertitude non calculée.
        bandLow: null,
        bandHigh: null,
        rain: fore.precipitation_sum[i] ?? null,
        wind: fore.windspeed_10m_max[i] ?? null,
        humidity: fore.relative_humidity_2m_mean?.[i] ?? null,
        isForecast: true,
        forecastIndex: i,
        trend: null,
        movingAvg: null,
        weathercode: fore.weathercode?.[i] ?? null,
      })
    }
  }

  return points
}

export function sliceDailyPoints(points: ChartPoint[], range: TimeRange): ChartPoint[] {
  if (range === 'tout') return points
  const days = range === '7j' ? 7 : range === '30j' ? 30 : 90
  return points.slice(-days)
}

export function sliceHourlyPoints(points: ChartPoint[], range: TimeRange): ChartPoint[] {
  if (range !== '24h') return points
  const historical = points.filter((p) => !p.isForecast)
  const forecast = points.filter((p) => p.isForecast)
  const lastHistKey = historical.length ? historical[historical.length - 1].key : ''
  // Ne garde que les prévisions postérieures au dernier point historique (évite les doublons/chevauchements).
  const upcoming = forecast.filter((p) => !lastHistKey || p.key > lastHistKey)
  return [...historical.slice(-24), ...upcoming.slice(0, 24)]
}

export interface Anomaly {
  date: string
  type: 'thermal' | 'rain' | 'wind'
  /** Variable concernée (libellé lisible) */
  variable: 'Température' | 'Précipitations' | 'Vent'
  /** Valeur observée le jour concerné */
  observed: number
  /** Moyenne de la période */
  mean: number
  /** Seuil statistique utilisé (moyenne ± k·σ) */
  threshold: number
  std: number
  sigma: number
  unit: string
  severity: 'info' | 'warn' | 'alert'
  priority: 'faible' | 'moyenne' | 'élevée'
  message: string
}

export function detectAnomalies(historical: HistoricalData | null): Anomaly[] {
  if (!historical?.daily) return []
  const d = historical.daily
  const n = d.time.length
  if (n === 0) return []

  const tempStd = std(d.temperature_2m_mean)
  const tempMean = mean(d.temperature_2m_mean)
  const rainStd = std(d.precipitation_sum)
  const rainMean = mean(d.precipitation_sum)
  const windStd = std(d.wind_speed_10m_max)
  const windMean = mean(d.wind_speed_10m_max)

  const anomalies: Anomaly[] = []

  for (let i = 0; i < n; i++) {
    const date = d.time[i]
    const temp = d.temperature_2m_mean[i]
    const rain = d.precipitation_sum[i]
    const wind = d.wind_speed_10m_max[i]

    if (typeof temp === "number" && !Number.isNaN(temp) && tempStd > 0 && Math.abs(temp - tempMean) > 1.5 * tempStd) {
      const warmer = temp > tempMean
      anomalies.push({
        date,
        type: 'thermal',
        variable: 'Température',
        observed: temp,
        mean: tempMean,
        threshold: warmer ? tempMean + 1.5 * tempStd : tempMean - 1.5 * tempStd,
        std: tempStd,
        sigma: 1.5,
        unit: '°C',
        severity: warmer ? 'warn' : 'info',
        priority: warmer ? 'moyenne' : 'faible',
        message: warmer
          ? `Température élevée : ${temp.toFixed(1)}°C (moyenne ${tempMean.toFixed(1)}°C)`
          : `Température basse : ${temp.toFixed(1)}°C (moyenne ${tempMean.toFixed(1)}°C)`,
      })
    }

    if (rainStd > 0 && rain > rainMean + 1.5 * rainStd && rain > 2) {
      anomalies.push({
        date,
        type: 'rain',
        variable: 'Précipitations',
        observed: rain,
        mean: rainMean,
        threshold: rainMean + 1.5 * rainStd,
        std: rainStd,
        sigma: 1.5,
        unit: 'mm',
        severity: 'alert',
        priority: 'élevée',
        message: `Épisode pluvieux intense : ${rain.toFixed(1)} mm sur la journée`,
      })
    }

    if (windStd > 0 && wind > windMean + 2 * windStd && wind > 30) {
      anomalies.push({
        date,
        type: 'wind',
        variable: 'Vent',
        observed: wind,
        mean: windMean,
        threshold: windMean + 2 * windStd,
        std: windStd,
        sigma: 2,
        unit: 'km/h',
        severity: 'warn',
        priority: 'moyenne',
        message: `Vent soutenu : ${wind.toFixed(0)} km/h (moyenne ${windMean.toFixed(0)} km/h)`,
      })
    }
  }

  return anomalies.slice(0, 6)
}

export function kpiStats(weatherData: WeatherData | null) {
  if (!weatherData?.historical?.daily) return null
  const d = weatherData.historical.daily
  const n = d.time.length
  if (n === 0) return null

  const cleanRain = d.precipitation_sum.filter((v) => typeof v === "number" && !Number.isNaN(v))
  const cleanWind = d.wind_speed_10m_max.filter((v) => typeof v === "number" && !Number.isNaN(v))
  const cleanTemp = d.temperature_2m_mean.filter((v) => typeof v === "number" && !Number.isNaN(v))
  const trend = linearRegression(cleanTemp)

  return {
    avgTemp: mean(d.temperature_2m_mean),
    avgHumidity: d.relative_humidity_2m_mean?.length ? mean(d.relative_humidity_2m_mean) : null,
    totalRain: cleanRain.length ? cleanRain.reduce((a, b) => a + b, 0) : 0,
    maxWind: cleanWind.length ? Math.max(...cleanWind) : 0,
    trendSlope: trend.slope,
    trendDelta: cleanTemp.length >= 2 ? trend.slope * (cleanTemp.length - 1) : 0,
    periodStart: d.time[0],
    periodEnd: d.time[n - 1],
  }
}

/** Coefficient de détermination R² de la régression linéaire (0 = aucun pouvoir explicatif, 1 = ajustement parfait) */
export function rSquared(values: number[], reg: TrendResult): number {
  const clean = values.filter((v) => typeof v === "number" && !Number.isNaN(v))
  if (clean.length < 3) return 0
  const yMean = mean(clean)
  let ssRes = 0
  let ssTot = 0
  for (let i = 0; i < clean.length; i++) {
    const predicted = reg.intercept + reg.slope * i
    ssRes += Math.pow(clean[i] - predicted, 2)
    ssTot += Math.pow(clean[i] - yMean, 2)
  }
  return ssTot === 0 ? 0 : Math.max(0, 1 - ssRes / ssTot)
}

/**
 * Texte d'analyse strictement descriptif : uniquement des faits mesurés sur la période historique.
 * Aucune prévision, aucune « confiance » chiffrée, aucune méthode non implémentée.
 */
export function generateAnalysis(weatherData: WeatherData | null): string {
  const stats = kpiStats(weatherData)
  const daily = weatherData?.historical?.daily
  if (!stats || !daily || daily.time.length === 0) return ''

  const n = daily.time.length
  const cleanTemp = daily.temperature_2m_mean.filter((v) => typeof v === "number" && !Number.isNaN(v))
  const trend = linearRegression(cleanTemp)
  const r2 = rSquared(cleanTemp, trend)
  const stability = computeStability(weatherData?.historical ?? null)
  const rainPerDay = stats.totalRain / n
  const direction = trend.slope > 0 ? 'à la hausse' : trend.slope < 0 ? 'à la baisse' : 'stable'

  return [
    `Sur la période du ${stats.periodStart} au ${stats.periodEnd} (${n} jours), la température moyenne est de ${stats.avgTemp.toFixed(1)} °C, avec un écart-type de ${stability.std.toFixed(2)} °C.`,
    `La tendance linéaire estimée sur la période est ${direction} (${stats.trendDelta >= 0 ? '+' : ''}${stats.trendDelta.toFixed(2)} °C sur la période, R² = ${r2.toFixed(2)}).`,
    `Les précipitations cumulées atteignent ${stats.totalRain.toFixed(1)} mm, soit ${rainPerDay.toFixed(1)} mm par jour en moyenne.`,
    `Ces indicateurs sont descriptifs et portent sur les données historiques Open-Meteo. Les prévisions affichées proviennent d'Open-Meteo et ne sont pas calculées par Data Sense Pro.`,
  ].join('\n\n')
}
