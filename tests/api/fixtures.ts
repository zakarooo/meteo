/** Fixtures réalistes (structure conforme aux réponses Open-Meteo du 28/12/2026) pour les tests de routes. */

function hoursFrom(startDate: string, count: number): string[] {
  const [y, m, d] = startDate.split("-").map(Number)
  const start = Date.UTC(y, m - 1, d, 0, 0)
  return Array.from({ length: count }, (_, i) => {
    const dt = new Date(start + i * 3_600_000)
    const pad = (n: number) => String(n).padStart(2, "0")
    return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}T${pad(dt.getUTCHours())}:00`
  })
}

function daysFrom(startDate: string, count: number): string[] {
  const [y, m, d] = startDate.split("-").map(Number)
  const start = Date.UTC(y, m - 1, d)
  return Array.from({ length: count }, (_, i) => {
    const dt = new Date(start + i * 86_400_000)
    const pad = (n: number) => String(n).padStart(2, "0")
    return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`
  })
}

/** Réponse `/api/weather/forecast` (best_match). */
export function forecastPayload() {
  return {
    latitude: 48.85,
    longitude: 2.35,
    timezone: "Europe/Paris",
    utc_offset_seconds: 3600,
    timezone_abbreviation: "CET",
    elevation: 46,
    current: {
      time: "2026-12-27T12:00",
      interval: 900,
      temperature_2m: 9,
      relative_humidity_2m: 78,
      apparent_temperature: 7,
      weather_code: 2,
      wind_speed_10m: 14,
      precipitation: 0,
      wind_direction_10m: 262,
      wind_gusts_10m: 17,
      pressure_msl: 1022,
      cloud_cover: 100,
    },
    hourly: {
      time: ["2026-12-27T00:00", "2026-12-27T01:00"],
      temperature_2m: [6, 6.5],
      relative_humidity_2m: [85, 84],
      precipitation: [0, 0],
      wind_speed_10m: [10, 11],
      weather_code: [2, 2],
      wind_direction_10m: [200, 210],
      pressure_msl: [1020, 1020],
      uv_index: [0, 0],
      visibility: [20000, 19000],
    },
    daily: {
      time: ["2026-12-27", "2026-12-28"],
      temperature_2m_max: [10, 11],
      temperature_2m_min: [5, 6],
      precipitation_sum: [0.2, 1.5],
      windspeed_10m_max: [20, 24],
      weathercode: [2, 61],
      relative_humidity_2m_mean: [80, 85],
      sunrise: ["2026-12-27T08:40", "2026-12-28T08:41"],
      sunset: ["2026-12-27T17:00", "2026-12-28T17:01"],
      uv_index_max: [1.1, 1.2],
    },
  }
}

/** Réponse `/api/weather/historical` (archive). */
export function historicalPayload() {
  return {
    latitude: 48.85,
    longitude: 2.35,
    timezone: "Europe/Paris",
    utc_offset_seconds: 3600,
    daily: {
      time: ["2025-01-01", "2025-01-02"],
      temperature_2m_mean: [5, 6],
      relative_humidity_2m_mean: [80, 82],
      precipitation_sum: [0, 1.2],
      wind_speed_10m_max: [20, 22],
      weathercode: [1, 2],
    },
    hourly: {
      time: ["2025-01-01T00:00", "2025-01-01T01:00"],
      temperature_2m: [4.5, 4.8],
      relative_humidity_2m: [82, 81],
      precipitation: [0, 0],
      wind_speed_10m: [12, 13],
      weather_code: [1, 1],
    },
  }
}

/** Réponse multi-modèles `/v1/forecast?models=...` : clés suffixées par modèle. */
export function multiModelPayload(modelIds: string[], days = 4) {
  const time = hoursFrom("2026-12-29", days * 24)
  const dailyTime = daysFrom("2026-12-29", days)
  const hourly: Record<string, unknown> = { time }
  const daily: Record<string, unknown> = { time: dailyTime }

  modelIds.forEach((modelId, modelIndex) => {
    hourly[`temperature_2m_${modelId}`] = time.map((_, i) => 5 + modelIndex + (i % 24) / 10)
    hourly[`precipitation_${modelId}`] = time.map((_, i) => (i % 6 === 0 ? 0.2 * (modelIndex + 1) : 0))
    hourly[`wind_speed_10m_${modelId}`] = time.map((_, i) => 10 + modelIndex * 3 + (i % 12))
    daily[`temperature_2m_max_${modelId}`] = dailyTime.map((_, i) => 10 + modelIndex + i)
    daily[`temperature_2m_min_${modelId}`] = dailyTime.map((_, i) => 3 + modelIndex + i)
    daily[`precipitation_sum_${modelId}`] = dailyTime.map((_, i) => (i + 1) * (modelIndex + 1))
    daily[`wind_speed_10m_max_${modelId}`] = dailyTime.map((_, i) => 20 + modelIndex * 4 + i)
  })

  return {
    latitude: 48.85,
    longitude: 2.35,
    timezone: "Europe/Paris",
    utc_offset_seconds: 3600,
    elevation: 46,
    hourly,
    daily,
  }
}

/**
 * Réponse Previous Runs API : `pastDays` jours passés + 1 jour courant
 * (comme l'API réelle : past_days=7&forecast_days=1 → 192 heures).
 */
export function previousRunsPayload(modelIds: string[], pastDays = 7) {
  const time = hoursFrom("2026-12-21", (pastDays + 1) * 24)
  const hourly: Record<string, unknown> = { time }
  modelIds.forEach((modelId, modelIndex) => {
    for (const leadDay of [1, 2, 3]) {
      hourly[`temperature_2m_previous_day${leadDay}_${modelId}`] = time.map((_, i) => 5 + modelIndex + (i % 24) / 10 + leadDay * 0.5)
      hourly[`precipitation_previous_day${leadDay}_${modelId}`] = time.map((_, i) => (i % 8 === 0 ? 0.5 + modelIndex * 0.1 : 0))
      hourly[`wind_speed_10m_previous_day${leadDay}_${modelId}`] = time.map(() => 10 + modelIndex + leadDay)
    }
  })
  return {
    latitude: 48.85,
    longitude: 2.35,
    timezone: "Europe/Paris",
    utc_offset_seconds: 3600,
    hourly,
  }
}

/** Réponse Open-Meteo Air Quality API (CAMS) : indices + polluants. */
export function airQualityPayload() {
  return {
    latitude: 48.85,
    longitude: 2.35,
    timezone: "Europe/Paris",
    utc_offset_seconds: 3600,
    current: {
      time: "2026-12-27T12:00",
      interval: 3600,
      european_aqi: 52,
      us_aqi: 41,
      pm10: 18.2,
      pm2_5: 12.7,
      carbon_monoxide: 272,
      nitrogen_dioxide: 46.4,
      sulphur_dioxide: 4,
      ozone: 14,
    },
    hourly: {
      time: ["2026-12-27T00:00", "2026-12-27T01:00"],
      european_aqi: [40, 52],
      us_aqi: [30, 41],
      pm2_5: [10.5, 12.7],
      pm10: [15.2, 18.2],
    },
  }
}

/** Réponse Open-Meteo Ensemble API : `memberCount` membres + un contrôle. */
export function ensemblePayload(memberCount = 6, hours = 4) {
  const time = hoursFrom("2026-12-29", hours)
  const hourly: Record<string, unknown> = {
    time,
    temperature_2m: time.map(() => 10),
  }
  for (let m = 1; m <= memberCount; m++) {
    hourly[`temperature_2m_member${String(m).padStart(2, "0")}`] = time.map((_, i) => 8 + m + i * 0.1)
  }
  return {
    latitude: 48.85,
    longitude: 2.35,
    timezone: "Europe/Paris",
    utc_offset_seconds: 3600,
    hourly,
  }
}

/** Réponse NWS `alerts/active` (GeoJSON) : une alerte mineure et une sévère, non triées. */
export function nwsAlertsPayload() {
  return {
    type: "FeatureCollection",
    features: [
      {
        id: "urn:oid:minor",
        properties: {
          id: "urn:oid:minor",
          event: "Wind Advisory",
          severity: "Minor",
          urgency: "Expected",
          certainty: "Likely",
          headline: "Wind Advisory for New York",
          areaDesc: "New York",
          onset: "2026-12-28T18:00:00-05:00",
          ends: "2026-12-29T06:00:00-05:00",
          senderName: "NWS New York NY",
          description: "Ligne 1\nLigne 2",
          instruction: "Secure outdoor objects.",
        },
      },
      {
        id: "urn:oid:severe",
        properties: {
          id: "urn:oid:severe",
          event: "Flood Watch",
          severity: "Severe",
          urgency: "Future",
          certainty: "Possible",
          headline: null,
          areaDesc: "Hudson",
          effective: "2026-12-28T10:00:00-05:00",
          expires: "2026-12-29T12:00:00-05:00",
          senderName: "NWS New York NY",
          description: "Flooding possible.",
          instruction: null,
        },
      },
    ],
  }
}

/** Réponse archive pour la période de vérification (heures locales, 7 jours = 168 h). */
export function archiveVerificationPayload(startDate: string, hours = 168) {
  const time = hoursFrom(startDate, hours)
  return {
    latitude: 48.85,
    longitude: 2.35,
    timezone: "Europe/Paris",
    utc_offset_seconds: 3600,
    hourly: {
      time,
      temperature_2m: time.map((_, i) => 5 + (i % 24) / 10 + 1),
      precipitation: time.map((_, i) => (i % 8 === 0 ? 0.4 : 0)),
      wind_speed_10m: time.map(() => 12),
    },
  }
}
