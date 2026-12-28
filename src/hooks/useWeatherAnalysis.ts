"use client"

import { useCallback, useRef, useState } from "react"
import type { ForecastData, HistoricalData, WeatherData } from "@/lib/weather"
import { toIsoDateLocal } from "@/lib/dates"

export interface AnalysisRequest {
  city: string
  startDate: string
  endDate: string
}

export interface GeoLocation {
  name: string
  latitude: number
  longitude: number
  country?: string
  country_code?: string
  admin1?: string
  timezone?: string
  elevation?: number
}

export type AnalysisStatus = "idle" | "loading" | "success" | "error"

const MAX_RANGE_DAYS = 366 * 5
const MIN_DATE = "1940-01-01"
const DAY_MS = 86_400_000

async function fetchJson<T>(url: string): Promise<T> {
  let response: Response
  try {
    response = await fetch(url)
  } catch {
    throw new Error("Connexion impossible. Vérifiez votre réseau puis réessayez.")
  }
  const data = (await response.json().catch(() => null)) as
    | (Record<string, unknown> & { error?: unknown })
    | null
  if (!response.ok || !data || typeof data.error === "string") {
    const message =
      data && typeof data.error === "string" && data.error
        ? data.error
        : `Le service a répondu avec le statut ${response.status}.`
    throw new Error(message)
  }
  return data as T
}

/** Validation côté client (miroir de `src/lib/schemas.ts` côté serveur). */
export function validateAnalysisRequest(req: AnalysisRequest): string | null {
  const city = req.city.trim()
  if (!city) return "Indiquez une ville."
  if (city.length > 100) return "Le nom de la ville est trop long."
  if (!req.startDate || !req.endDate) return "Choisissez une date de début et une date de fin."
  if (req.startDate < MIN_DATE) return "La date de début doit être postérieure au 1er janvier 1940."
  if (req.endDate < req.startDate) return "La date de début doit précéder la date de fin."
  const today = toIsoDateLocal(new Date())
  if (req.endDate > today) return "La date de fin ne peut pas être dans le futur."
  const start = Date.parse(`${req.startDate}T00:00:00Z`)
  const end = Date.parse(`${req.endDate}T00:00:00Z`)
  if (Number.isNaN(start) || Number.isNaN(end)) return "Dates invalides."
  if ((end - start) / DAY_MS > MAX_RANGE_DAYS) return "La période est limitée à 5 ans."
  return null
}

export function useWeatherAnalysis(
  onSuccess?: (req: AnalysisRequest, location: GeoLocation) => void,
) {
  const [status, setStatus] = useState<AnalysisStatus>("idle")
  const [loadingText, setLoadingText] = useState("Traitement des données...")
  const [weatherData, setWeatherData] = useState<WeatherData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [lastUpdated, setLastUpdated] = useState<number | null>(null)
  const requestIdRef = useRef(0)

  const runAnalysis = useCallback(
    async (req: AnalysisRequest): Promise<boolean> => {
      const validationError = validateAnalysisRequest(req)
      if (validationError) {
        setError(validationError)
        setStatus("error")
        return false
      }

      const requestId = ++requestIdRef.current
      setStatus("loading")
      setError(null)
      setLoadingText("Géolocalisation...")

      try {
        const city = req.city.trim()
        const location = await fetchJson<GeoLocation>(
          `/api/weather/geocoding?name=${encodeURIComponent(city)}`,
        )

        setLoadingText("Analyse de l'historique...")
        const historical = await fetchJson<HistoricalData>(
          `/api/weather/historical?latitude=${encodeURIComponent(String(location.latitude))}&longitude=${encodeURIComponent(String(location.longitude))}&start_date=${encodeURIComponent(req.startDate)}&end_date=${encodeURIComponent(req.endDate)}`,
        )

        setLoadingText("Chargement des prévisions...")
        const forecast = await fetchJson<ForecastData>(
          `/api/weather/forecast?latitude=${encodeURIComponent(String(location.latitude))}&longitude=${encodeURIComponent(String(location.longitude))}`,
        )

        if (requestId !== requestIdRef.current) return false

        setWeatherData({
          city: location.name,
          country: location.country ?? location.country_code ?? "",
          latitude: location.latitude,
          longitude: location.longitude,
          timezone: location.timezone,
          elevation: location.elevation,
          provenance: {
            provider: "Open-Meteo",
            forecastProduct: "Forecast API (10 jours)",
            archiveProduct: "Archive API (réanalyse ERA5 / ERA5-Land)",
            modelSelection: "best_match",
            retrievedAt: new Date().toISOString(),
            licence: "Données CC BY 4.0 — attribution Open-Meteo",
            attribution: "Open-Meteo.com",
          },
          historical,
          forecast,
        })
        setLastUpdated(Date.now())
        setStatus("success")
        onSuccess?.(req, location)
        return true
      } catch (err) {
        if (requestId !== requestIdRef.current) return false
        setError(
          err instanceof Error
            ? err.message
            : "Une erreur inattendue est survenue. Réessayez.",
        )
        setStatus("error")
        return false
      }
    },
    [onSuccess],
  )

  const clearError = useCallback(() => setError(null), [])

  return {
    status,
    loading: status === "loading",
    loadingText,
    weatherData,
    lastUpdated,
    error,
    runAnalysis,
    clearError,
  }
}
