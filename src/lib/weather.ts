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

export interface WeatherData {
  city: string
  country: string
  latitude: number
  longitude: number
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
  const d = new Date(iso)
  return d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' })
}

export function formatDateFull(iso: string): string {
  const d = new Date(iso)
  return d.toLocaleDateString('fr-FR', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

export function formatHour(iso: string): string {
  const d = new Date(iso)
  return d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
}

export function getWeatherLabel(code: number | null | undefined): string {
  if (code == null) return 'Variable'
  if (code === 0) return 'Ciel dégagé'
  if (code <= 3) return 'Partiellement nuageux'
  if (code <= 48) return 'Brouillard'
  if (code <= 67) return 'Pluie'
  if (code <= 77) return 'Neige'
  if (code <= 82) return 'Averses'
  if (code <= 99) return 'Orage'
  return 'Variable'
}

export function getWeatherIcon(code: number | null | undefined): string {
  if (code == null) return '🌤️'
  if (code === 0) return '☀️'
  if (code <= 3) return '⛅'
  if (code <= 48) return '🌫️'
  if (code <= 67) return '🌧️'
  if (code <= 77) return '❄️'
  if (code <= 82) return '🌧️'
  if (code <= 99) return '⛈️'
  return '🌤️'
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

/** Moyenne mobile simple (fenêtre glissante), valeurs null sur les bornes */
export function movingAverage(values: (number | null)[], window: number): (number | null)[] {
  return values.map((_, i) => {
    const start = Math.max(0, i - window + 1)
    const slice = values.slice(start, i + 1).filter((v): v is number => typeof v === "number" && !Number.isNaN(v))
    return slice.length ? mean(slice) : null
  })
}

export interface ConfidenceResult {
  score: number
  label: string
  color: string
  std: number
}

export function computeConfidence(historical: HistoricalData | null): ConfidenceResult {
  if (!historical?.daily?.temperature_2m_mean?.length) {
    return { score: 0, label: 'Indisponible', color: '#94a3b8', std: 0 }
  }
  const v = variance(historical.daily.temperature_2m_mean)
  const stdValue = Math.sqrt(v)

  let score: number
  let label: string
  let color: string

  if (v < 15) {
    score = 92
    label = 'Très élevée'
    color = '#10b981'
  } else if (v < 30) {
    score = 75
    label = 'Élevée'
    color = '#f59e0b'
  } else {
    score = 55
    label = 'Modérée (Instable)'
    color = '#ef4444'
  }

  return { score, label, color, std: stdValue }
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
    const d = new Date(time)
    const label = d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })
    const spread = stdValue * (1 + (isForecast ? 0.35 * (forecastIndex + 1) : 0))
    const temp = data.temp
    points.push({
      key: time,
      label,
      fullLabel: d.toLocaleDateString("fr-FR", { weekday: "short", day: "2-digit", month: "short" }) + " · " + label,
      temp,
      tempMin: null,
      tempMax: null,
      bandLow: temp != null ? temp - spread : null,
      bandHigh: temp != null ? temp + spread : null,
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
      const spread = stdValue * (1 + 0.35 * (i + 1))
      points.push({
        key: date,
        label: formatDate(date),
        fullLabel: formatDateFull(date),
        temp: mid,
        tempMin: min,
        tempMax: max,
        bandLow: mid != null ? mid - spread : null,
        bandHigh: mid != null ? mid + spread : null,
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
  return [...historical.slice(-24), ...forecast.slice(0, 24)]
}

export interface Anomaly {
  date: string
  type: 'thermal' | 'rain' | 'wind'
  message: string
  severity: 'info' | 'warn' | 'alert'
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

    if (tempStd > 0 && Math.abs(temp - tempMean) > 1.5 * tempStd) {
      anomalies.push({
        date,
        type: 'thermal',
        severity: temp > tempMean ? 'warn' : 'info',
        message: temp > tempMean
          ? `Pics de chaleur : ${temp.toFixed(1)}°C (moyenne ${tempMean.toFixed(1)}°C)`
          : `Vague de froid : ${temp.toFixed(1)}°C (moyenne ${tempMean.toFixed(1)}°C)`,
      })
    }

    if (rainStd > 0 && rain > rainMean + 1.5 * rainStd && rain > 2) {
      anomalies.push({
        date,
        type: 'rain',
        severity: 'alert',
        message: `Épisode pluvieux intense : ${rain.toFixed(1)} mm sur la journée`,
      })
    }

    if (windStd > 0 && wind > windMean + 2 * windStd && wind > 30) {
      anomalies.push({
        date,
        type: 'wind',
        severity: 'warn',
        message: `Rafales marquées : ${wind.toFixed(0)} km/h`,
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

export function generateAnalysis(weatherData: WeatherData | null): string {
  const stats = kpiStats(weatherData)
  if (!stats) return ''
  const confidence = computeConfidence(weatherData?.historical ?? null)

  let analysis = `L'analyse de la période sélectionnée révèle une température moyenne stable autour de ${stats.avgTemp.toFixed(1)}°C (moyenne mobile sur ${weatherData?.historical?.daily.time.length ?? 0} jours). `
  if (stats.totalRain > 200) {
    analysis += `Le volume de précipitations (${stats.totalRain.toFixed(1)} mm) suggère une saison particulièrement humide pour cette fenêtre temporelle. `
  } else {
    analysis += `Les précipitations ont été modérées (${stats.totalRain.toFixed(1)} mm cumulés), indiquant des conditions relativement sèches. `
  }
  analysis += `\n\nBasé sur la stabilité des données historiques de cette région (écart-type σ = ${confidence.std.toFixed(2)}°C), notre algorithme prédit une continuité des tendances actuelles avec un degré de certitude de ${confidence.score}%.`

  return analysis
}
