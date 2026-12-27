import type { WeatherData } from "@/lib/weather";

/** Jeu de données synthétique minimal pour les tests (5 jours historiques + 3 jours de prévision). */
export function makeWeatherData(overrides: Partial<WeatherData> = {}): WeatherData {
  return {
    city: "Paris",
    country: "France",
    latitude: 48.85,
    longitude: 2.35,
    historical: {
      daily: {
        time: ["2026-12-20", "2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24"],
        temperature_2m_mean: [8.1, 7.8, 7.2, 7.0, 8.6],
        relative_humidity_2m_mean: [80, 82, 84, 83, 79],
        precipitation_sum: [0, 1.2, 0, 0, 3.4],
        wind_speed_10m_max: [20, 22, 18, 15, 25],
        weathercode: [1, 2, 3, 1, 2],
      },
      hourly: {
        time: ["2026-12-24T22:00", "2026-12-24T23:00"],
        temperature_2m: [8, 7.5],
        relative_humidity_2m: [80, 82],
        precipitation: [0, 0.1],
        wind_speed_10m: [12, 14],
        weather_code: [1, 2],
      },
    },
    forecast: {
      current: {
        time: "2026-12-27T12:00",
        temperature_2m: 9,
        relative_humidity_2m: 78,
        apparent_temperature: 7,
        weather_code: 2,
        wind_speed_10m: 14,
        precipitation: 0,
      },
      daily: {
        time: ["2026-12-27", "2026-12-28", "2026-12-29"],
        temperature_2m_max: [10, 11, 9],
        temperature_2m_min: [5, 6, 4],
        precipitation_sum: [0.2, 1.5, 0],
        windspeed_10m_max: [20, 24, 18],
        weathercode: [2, 61, 3],
        relative_humidity_2m_mean: [80, 85, 82],
        sunrise: ["2026-12-27T08:40", "2026-12-28T08:41", "2026-12-29T08:42"],
        sunset: ["2026-12-27T17:00", "2026-12-28T17:01", "2026-12-29T17:02"],
      },
      hourly: {
        time: ["2026-12-27T00:00", "2026-12-27T01:00", "2026-12-28T00:00"],
        temperature_2m: [6, 6.5, 7],
        relative_humidity_2m: [85, 84, 83],
        precipitation: [0, 0, 0.2],
        wind_speed_10m: [10, 11, 12],
        weather_code: [2, 2, 61],
      },
    },
    ...overrides,
  };
}
