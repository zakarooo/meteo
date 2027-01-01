"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import dynamic from "next/dynamic"
import { AlertCircle, Loader2 } from "lucide-react"
import { MobileNav, Sidebar } from "@/components/app/Sidebar"
import { TopBar } from "@/components/app/TopBar"
import { EmptyState } from "@/components/app/ui"
import { SeoIntro } from "@/components/app/SeoIntro"
import { AnomaliesView } from "@/components/app/views/AnomaliesView"
import { OverviewView } from "@/components/app/views/OverviewView"
import { ReportsView } from "@/components/app/views/ReportsView"
import { SettingsView } from "@/components/app/views/SettingsView"

// Vues lourdes (Recharts, Leaflet) chargées à la demande pour alléger le premier affichage.
const viewLoader = () => (
  <div className="h-[420px] w-full animate-pulse rounded-lg border border-border bg-card" />
)

const AnalysisView = dynamic(
  () => import("@/components/app/views/AnalysisView").then((m) => m.AnalysisView),
  { ssr: false, loading: viewLoader },
)
const ForecastView = dynamic(
  () => import("@/components/app/views/ForecastView").then((m) => m.ForecastView),
  { ssr: false, loading: viewLoader },
)
const ModelsView = dynamic(
  () => import("@/components/app/views/ModelsView").then((m) => m.ModelsView),
  { ssr: false, loading: viewLoader },
)
const AirQualityView = dynamic(
  () => import("@/components/app/views/AirQualityView").then((m) => m.AirQualityView),
  { ssr: false, loading: viewLoader },
)
const HistoryView = dynamic(
  () => import("@/components/app/views/HistoryView").then((m) => m.HistoryView),
  { ssr: false, loading: viewLoader },
)
const MapView = dynamic(
  () => import("@/components/app/views/MapView").then((m) => m.MapView),
  { ssr: false, loading: viewLoader },
)
import {
  DEFAULT_PREFERENCES,
  type ComparisonState,
  type Preferences,
  type SavedEntry,
  type ViewKey,
} from "@/components/app/types"
import { useWeatherAnalysis, type AnalysisRequest } from "@/hooks/useWeatherAnalysis"
import { previousPeriod } from "@/lib/analysis"
import { shiftYearsLocal, toIsoDateLocal } from "@/lib/dates"
import type { HistoricalData, TimeRange } from "@/lib/weather"

const SAVED_KEY = "meteo:saved"
const PREFS_KEY = "meteo:prefs:v1"
const MAX_SAVED = 8
/** Au-delà de 2 h sans actualisation, les prévisions affichées sont signalées comme périmées. */
const STALE_AFTER_MS = 2 * 60 * 60 * 1000
const VALID_RANGES: TimeRange[] = ["24h", "7j", "30j", "90j", "tout"]
const DEFAULT_CITY = "Antananarivo"

const EMPTY_COMPARISON: ComparisonState = {
  enabled: false,
  loading: false,
  error: null,
  historical: null,
  label: null,
}

export default function MeteoApp() {
  const [view, setView] = useState<ViewKey>("overview")
  const [city, setCity] = useState(DEFAULT_CITY)
  const [startDate, setStartDate] = useState("")
  const [endDate, setEndDate] = useState("")
  const [range, setRange] = useState<TimeRange>(DEFAULT_PREFERENCES.defaultRange)
  const [prefs, setPrefs] = useState<Preferences>(DEFAULT_PREFERENCES)
  const [prefsLoaded, setPrefsLoaded] = useState(false)
  const [saved, setSaved] = useState<SavedEntry[]>([])
  const [savedLoaded, setSavedLoaded] = useState(false)
  const [comparison, setComparison] = useState<ComparisonState>(EMPTY_COMPARISON)
  const [stale, setStale] = useState(false)
  const autoLoadedRef = useRef(false)

  /* ---- Initialisation côté client (dates locales, préférences, analyses récentes) ---- */
  useEffect(() => {
    const today = new Date()
    const id = window.setTimeout(() => {
      setEndDate(toIsoDateLocal(today))
      setStartDate(toIsoDateLocal(shiftYearsLocal(today, -1)))
    }, 0)
    return () => window.clearTimeout(id)
  }, [])

  useEffect(() => {
    let prefsRaw: string | null = null
    let savedRaw: string | null = null
    try {
      prefsRaw = localStorage.getItem(PREFS_KEY)
      savedRaw = localStorage.getItem(SAVED_KEY)
    } catch {
      // localStorage indisponible : on garde les valeurs par défaut
    }
    const id = window.setTimeout(() => {
      if (prefsRaw) {
        try {
          const parsed = JSON.parse(prefsRaw) as Partial<Preferences>
          const merged: Preferences = { ...DEFAULT_PREFERENCES, ...parsed }
          if (!VALID_RANGES.includes(merged.defaultRange)) {
            merged.defaultRange = DEFAULT_PREFERENCES.defaultRange
          }
          setPrefs(merged)
          setRange(merged.defaultRange)
        } catch {
          // préférences corrompues : valeurs par défaut
        }
      }
      if (savedRaw) {
        try {
          const parsed: unknown = JSON.parse(savedRaw)
          if (Array.isArray(parsed)) {
            setSaved(
              parsed
                .filter(
                  (entry): entry is SavedEntry =>
                    !!entry &&
                    typeof entry === "object" &&
                    typeof (entry as SavedEntry).city === "string" &&
                    typeof (entry as SavedEntry).startDate === "string" &&
                    typeof (entry as SavedEntry).endDate === "string",
                )
                .slice(0, MAX_SAVED),
            )
          }
        } catch {
          // stockage corrompu : on ignore
        }
      }
      setPrefsLoaded(true)
      setSavedLoaded(true)
    }, 0)
    return () => window.clearTimeout(id)
  }, [])

  useEffect(() => {
    if (!prefsLoaded) return
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs))
    } catch {
      // stockage indisponible
    }
  }, [prefs, prefsLoaded])

  useEffect(() => {
    if (!savedLoaded) return
    try {
      localStorage.setItem(SAVED_KEY, JSON.stringify(saved))
    } catch {
      // stockage indisponible
    }
  }, [saved, savedLoaded])

  /* ---- Analyse ---- */
  const addSaved = useCallback((entry: SavedEntry) => {
    setSaved((prev) => {
      const others = prev.filter(
        (e) =>
          !(
            e.city === entry.city &&
            e.startDate === entry.startDate &&
            e.endDate === entry.endDate
          ),
      )
      return [entry, ...others].slice(0, MAX_SAVED)
    })
  }, [])

  const handleAnalysisSuccess = useCallback(
    (req: AnalysisRequest) => {
      addSaved({
        city: req.city.trim(),
        startDate: req.startDate,
        endDate: req.endDate,
      })
      setComparison(EMPTY_COMPARISON)
      setStale(false)
    },
    [addSaved],
  )

  const {
    loading,
    loadingText,
    weatherData,
    lastUpdated,
    error,
    runAnalysis,
    clearError,
  } = useWeatherAnalysis(handleAnalysisSuccess)

  const handleSubmit = useCallback(() => {
    if (!startDate || !endDate) return
    void runAnalysis({ city, startDate, endDate })
  }, [city, startDate, endDate, runAnalysis])

  // Péremption des données : bascule l'état à « périmé » STALE_AFTER_MS après la dernière actualisation.
  useEffect(() => {
    if (!lastUpdated) return
    const remaining = Math.max(0, STALE_AFTER_MS - (Date.now() - lastUpdated))
    const timer = window.setTimeout(() => setStale(true), remaining)
    return () => window.clearTimeout(timer)
  }, [lastUpdated])

  // Chargement initial automatique : la vue d'ensemble est exploitable dès l'ouverture.
  useEffect(() => {
    if (autoLoadedRef.current || !startDate || !endDate) return
    autoLoadedRef.current = true
    void runAnalysis({ city: DEFAULT_CITY, startDate, endDate })
  }, [startDate, endDate, runAnalysis])

  /* ---- Analyses récentes ---- */
  const openSaved = (entry: SavedEntry) => {
    setCity(entry.city)
    setStartDate(entry.startDate)
    setEndDate(entry.endDate)
    void runAnalysis(entry)
  }

  const deleteSaved = (entry: SavedEntry) => {
    setSaved((prev) =>
      prev.filter(
        (e) =>
          !(
            e.city === entry.city &&
            e.startDate === entry.startDate &&
            e.endDate === entry.endDate
          ),
      ),
    )
  }

  const clearSaved = () => setSaved([])

  /* ---- Préférences ---- */
  const updatePrefs = useCallback((patch: Partial<Preferences>) => {
    setPrefs((prev) => ({ ...prev, ...patch }))
  }, [])

  const resetPrefs = () => {
    setPrefs(DEFAULT_PREFERENCES)
    setRange(DEFAULT_PREFERENCES.defaultRange)
  }

  /* ---- Comparaison à la période précédente ---- */
  const loadComparison = async () => {
    if (!weatherData) return
    const previous = previousPeriod(weatherData.historical)
    if (!previous) return
    if (previous.start < "1940-01-01") {
      setComparison({
        enabled: true,
        loading: false,
        error: "Période précédente antérieure au 1er janvier 1940 : comparaison impossible.",
        historical: null,
        label: null,
      })
      return
    }
    const label = `${previous.start} → ${previous.end}`
    setComparison({ enabled: true, loading: true, error: null, historical: null, label })
    try {
      const params = new URLSearchParams({
        latitude: String(weatherData.latitude),
        longitude: String(weatherData.longitude),
        start_date: previous.start,
        end_date: previous.end,
      })
      const response = await fetch(`/api/weather/historical?${params.toString()}`)
      const json = (await response.json().catch(() => null)) as
        | (HistoricalData & { error?: string })
        | null
      if (!response.ok || !json || typeof json.error === "string") {
        throw new Error(
          json && typeof json.error === "string" ? json.error : `Erreur ${response.status}`,
        )
      }
      setComparison({ enabled: true, loading: false, error: null, historical: json, label })
    } catch (err) {
      setComparison({
        enabled: true,
        loading: false,
        error: err instanceof Error ? err.message : "Comparaison indisponible.",
        historical: null,
        label: null,
      })
    }
  }

  const toggleComparison = () => {
    if (comparison.enabled) {
      setComparison(EMPTY_COMPARISON)
      return
    }
    void loadComparison()
  }

  const retryComparison = () => {
    if (comparison.enabled) void loadComparison()
  }

  /* ---- Rendu ---- */
  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar
        view={view}
        onViewChange={setView}
        saved={saved}
        onOpenSaved={openSaved}
        onDeleteSaved={deleteSaved}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          data={weatherData}
          loading={loading}
          loadingText={loadingText}
          error={error}
          lastUpdated={lastUpdated}
          stale={stale}
          city={city}
          onCityChange={setCity}
          startDate={startDate}
          endDate={endDate}
          onStartDateChange={setStartDate}
          onEndDateChange={setEndDate}
          onSubmit={handleSubmit}
        />
        <MobileNav view={view} onViewChange={setView} />

        <main className="min-w-0 flex-1 px-4 py-4 lg:px-6 lg:py-5">
          <SeoIntro />
          {error && !loading ? (
            <div
              role="alert"
              className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-rose-500/30 bg-rose-500/5 px-4 py-2.5 text-xs"
            >
              <div className="flex items-start gap-2 text-rose-300">
                <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span>
                  <strong className="font-semibold">Analyse impossible.</strong> {error}
                </span>
              </div>
              <div className="ml-auto flex gap-2">
                <button
                  type="button"
                  onClick={clearError}
                  className="rounded-md border border-border px-2.5 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Fermer
                </button>
                <button
                  type="button"
                  onClick={handleSubmit}
                  className="rounded-md bg-rose-500/90 px-2.5 py-1 text-[11px] font-semibold text-slate-950 transition-colors hover:bg-rose-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Réessayer
                </button>
              </div>
            </div>
          ) : null}

          {view === "settings" ? (
            <SettingsView
              prefs={prefs}
              onPrefsChange={updatePrefs}
              savedCount={saved.length}
              onClearSaved={clearSaved}
              onResetPrefs={resetPrefs}
            />
          ) : !weatherData && loading ? (
            <div
              role="status"
              aria-live="polite"
              className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-center"
            >
              <Loader2 className="size-5 animate-spin text-cyan-300" aria-hidden="true" />
              <div className="text-sm font-medium text-foreground">
                {loadingText || "Chargement des données météorologiques…"}
              </div>
              <p className="max-w-sm text-[11px] leading-relaxed text-muted-foreground">
                Récupération du géocodage, de l&apos;historique Open-Meteo et des prévisions à
                10 jours.
              </p>
            </div>
          ) : !weatherData ? (
            <EmptyState
              title="Aucune analyse chargée"
              description="Saisissez une ville et une période dans la barre supérieure, puis lancez l'analyse pour afficher la vue d'ensemble."
              action={
                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={!startDate || !endDate || loading}
                  className="rounded-md bg-cyan-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
                >
                  Lancer l&apos;analyse
                </button>
              }
            />
          ) : (
            <>
              {view === "overview" ? (
                <OverviewView data={weatherData} onNavigate={setView} />
              ) : null}
              {view === "analysis" ? (
                <AnalysisView
                  data={weatherData}
                  range={range}
                  onRangeChange={setRange}
                  prefs={prefs}
                  onPrefsChange={updatePrefs}
                  comparison={comparison}
                  onToggleCompare={toggleComparison}
                  onRetryCompare={retryComparison}
                />
              ) : null}
              {view === "forecast" ? (
                <ForecastView data={weatherData} onOpenModels={() => setView("models")} />
              ) : null}
              {view === "models" ? <ModelsView data={weatherData} /> : null}
              {view === "air" ? <AirQualityView data={weatherData} /> : null}
              {view === "history" ? <HistoryView data={weatherData} /> : null}
              {view === "map" ? <MapView data={weatherData} /> : null}
              {view === "anomalies" ? <AnomaliesView data={weatherData} /> : null}
              {view === "reports" ? (
                <ReportsView data={weatherData} lastUpdated={lastUpdated} />
              ) : null}
            </>
          )}
        </main>
      </div>
    </div>
  )
}
