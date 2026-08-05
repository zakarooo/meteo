"use client"

import { useEffect, useMemo, useState } from "react"
import dynamic from "next/dynamic"
import {
  Activity,
  BarChart3,
  CalendarDays,
  Check,
  Clock,
  CloudRain,
  Download,
  Droplets,
  Flame,
  History,
  Loader2,
  MapPin,
  RefreshCw,
  Search,
  Star,
  Thermometer,
  Trash2,
  TrendingUp,
  Wind,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ThemeToggle } from "@/components/theme-toggle"
import { WeatherChart, ChartParams } from "@/components/weather/WeatherChart"
import { generateReportHtml } from "@/lib/report"
import {
  WeatherData,
  buildDailyPoints,
  buildHourlyPoints,
  computeConfidence,
  detectAnomalies,
  generateAnalysis,
  getWeatherIcon,
  getWeatherLabel,
  kpiStats,
  sliceDailyPoints,
  sliceHourlyPoints,
  TimeRange,
} from "@/lib/weather"

const LocationMap = dynamic(
  () => import("@/components/weather/LocationMap").then((m) => m.LocationMap),
  { ssr: false }
)

interface SavedSearch {
  city: string
  startDate: string
  endDate: string
  params: ChartParams
  favorite: boolean
}

const STORAGE_KEY = "meteo:saved"
const MAX_SAVED = 8

const RANGE_OPTIONS: { value: TimeRange; label: string }[] = [
  { value: "24h", label: "24h" },
  { value: "7j", label: "7 jours" },
  { value: "30j", label: "30 jours" },
  { value: "90j", label: "90 jours" },
  { value: "tout", label: "Tout" },
]

function MetricCard({
  icon,
  label,
  value,
  unit,
  caption,
  gradient,
  active,
  accent,
}: {
  icon: React.ReactNode
  label: string
  value: string
  unit?: string
  caption: string
  gradient: string
  active: boolean
  accent: string
}) {
  return (
    <Card
      className={`group relative overflow-hidden rounded-2xl border p-5 transition-all duration-300 ${
        active
          ? "glass-card hover:-translate-y-0.5 hover:shadow-xl"
          : "glass-card opacity-40 grayscale"
      }`}
    >
      <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${gradient}`} />
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          {label}
        </span>
        <span
          className={`flex size-9 items-center justify-center rounded-xl text-white shadow-md ${accent}`}
        >
          {icon}
        </span>
      </div>
      <div className="mt-3 flex items-baseline gap-1.5">
        <span className="text-3xl font-bold tracking-tight text-foreground">{value}</span>
        {unit && <span className="text-sm font-medium text-muted-foreground">{unit}</span>}
      </div>
      <p className="mt-1 text-xs text-muted-foreground">{caption}</p>
    </Card>
  )
}

function ConfidenceGauge({ score, color, label }: { score: number; color: string; label: string }) {
  const radius = 48
  const circumference = 2 * Math.PI * radius
  const offset = circumference - (circumference * score) / 100

  return (
    <div className="relative mx-auto w-[150px]">
      <svg viewBox="0 0 120 120" width="150" height="150">
        <defs>
          <linearGradient id="gaugeGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.9" />
            <stop offset="100%" stopColor={color} stopOpacity="0.45" />
          </linearGradient>
        </defs>
        <circle
          cx="60"
          cy="60"
          r={radius}
          fill="none"
          stroke="var(--border)"
          strokeWidth="9"
        />
        <circle
          cx="60"
          cy="60"
          r={radius}
          fill="none"
          stroke="url(#gaugeGrad)"
          strokeWidth="9"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          style={{ transform: "rotate(-90deg)", transformOrigin: "50% 50%", transition: "stroke-dashoffset 1.2s ease" }}
        />
        <text x="60" y="58" textAnchor="middle" dominantBaseline="middle" className="fill-foreground" fontSize="26" fontWeight="700">
          {score}%
        </text>
        <text x="60" y="76" textAnchor="middle" className="fill-muted-foreground" fontSize="9">
          confiance
        </text>
      </svg>
      <div className="mt-1 text-center">
        <Badge className="text-xs" style={{ background: `${color}22`, color }} variant="outline">
          {label}
        </Badge>
      </div>
    </div>
  )
}

function RangeTabs({
  value,
  onChange,
  hourlyAvailable,
}: {
  value: TimeRange
  onChange: (r: TimeRange) => void
  hourlyAvailable: boolean
}) {
  return (
    <div className="flex flex-wrap gap-1 rounded-full border border-border/70 bg-card/60 p-1">
      {RANGE_OPTIONS.map((opt) => {
        const disabled = opt.value === "24h" && !hourlyAvailable
        const selected = value === opt.value
        return (
          <button
            key={opt.value}
            disabled={disabled}
            onClick={() => onChange(opt.value)}
            className={`rounded-full px-3 py-1 text-xs font-semibold transition-all ${
              selected
                ? "bg-gradient-to-r from-blue-600 to-cyan-500 text-white shadow"
                : "text-muted-foreground hover:bg-foreground/5"
            } ${disabled ? "cursor-not-allowed opacity-40" : "cursor-pointer"}`}
          >
            {opt.label}
          </button>
        )
      })}
    </div>
  )
}

function ParamChip({
  id,
  label,
  checked,
  onChange,
  icon,
}: {
  id: string
  label: string
  checked: boolean
  onChange: (v: boolean) => void
  icon: React.ReactNode
}) {
  return (
    <label
      htmlFor={id}
      className={`flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition-all ${
        checked
          ? "border-blue-500/40 bg-blue-500/10 text-foreground"
          : "border-border/70 bg-card/40 text-muted-foreground hover:border-border"
      }`}
    >
      <Checkbox
        id={id}
        checked={checked}
        onCheckedChange={(v) => onChange(v as boolean)}
        className="size-4 border-muted-foreground/40 data-[state=checked]:border-blue-600 data-[state=checked]:bg-blue-600"
      />
      <span className="flex items-center gap-1.5">
        {icon}
        {label}
      </span>
    </label>
  )
}

export default function WeatherDashboard() {
  const [loading, setLoading] = useState(false)
  const [loadingText, setLoadingText] = useState("Traitement des données...")
  const [weatherData, setWeatherData] = useState<WeatherData | null>(null)
  const [range, setRange] = useState<TimeRange>("30j")

  const today = new Date()
  const lastYear = new Date(today.getFullYear() - 1, today.getMonth(), today.getDate())

  const [city, setCity] = useState("Antananarivo")
  const [startDate, setStartDate] = useState(lastYear.toISOString().split("T")[0])
  const [endDate, setEndDate] = useState(today.toISOString().split("T")[0])
  const [parameters, setParameters] = useState<ChartParams>({
    temp: true,
    rain: true,
    wind: true,
    humidity: true,
  })
  const [showTrend, setShowTrend] = useState(true)
  const [showMA, setShowMA] = useState(true)
  const [saved, setSaved] = useState<SavedSearch[]>([])

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw) setSaved(JSON.parse(raw))
    } catch {}
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(saved))
    } catch {}
  }, [saved])

  const kpis = useMemo(() => kpiStats(weatherData), [weatherData])
  const confidence = useMemo(() => computeConfidence(weatherData?.historical ?? null), [weatherData])
  const anomalies = useMemo(() => detectAnomalies(weatherData?.historical ?? null), [weatherData])
  const analysis = useMemo(() => generateAnalysis(weatherData), [weatherData])

  const hourlyPoints = useMemo(() => (weatherData ? buildHourlyPoints(weatherData) : []), [weatherData])
  const dailyPoints = useMemo(() => (weatherData ? buildDailyPoints(weatherData) : []), [weatherData])
  const hourlyAvailable = hourlyPoints.length > 0

  const chartPoints = useMemo(() => {
    if (range === "24h") {
      const pts = sliceHourlyPoints(hourlyPoints, range)
      return pts.length ? pts : sliceDailyPoints(dailyPoints, "7j")
    }
    return sliceDailyPoints(dailyPoints, range)
  }, [range, hourlyPoints, dailyPoints])

  const granularity = range === "24h" ? "hourly" : "daily"

  const current = weatherData?.forecast?.current

  const hourlyRows = useMemo(() => {
    const h = weatherData?.forecast?.hourly
    if (!h) return []
    const rows: { time: string; dateKey: string; icon: string; label: string; temp: number | null; rain: number | null; wind: number | null; humidity: number | null }[] = []
    for (let i = 0; i < Math.min(48, h.time.length); i++) {
      const d = new Date(h.time[i])
      rows.push({
        time: h.time[i],
        dateKey: d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }),
        icon: getWeatherIcon(h.weather_code?.[i]),
        label: getWeatherLabel(h.weather_code?.[i]),
        temp: h.temperature_2m[i],
        rain: h.precipitation[i],
        wind: h.wind_speed_10m[i],
        humidity: h.relative_humidity_2m[i],
      })
    }
    return rows
  }, [weatherData])

  const addSaved = (entry: SavedSearch) => {
    setSaved((prev) => {
      const exists = prev.some(
        (s) => s.city === entry.city && s.startDate === entry.startDate && s.endDate === entry.endDate
      )
      const next = exists
        ? prev.map((s) =>
            s.city === entry.city && s.startDate === entry.startDate && s.endDate === entry.endDate
              ? { ...s, params: entry.params }
              : s
          )
        : [{ ...entry }, ...prev]
      return next.slice(0, MAX_SAVED)
    })
  }

  const toggleFavorite = (entry: SavedSearch) => {
    setSaved((prev) =>
      prev.map((s) =>
        s.city === entry.city && s.startDate === entry.startDate && s.endDate === entry.endDate
          ? { ...s, favorite: !s.favorite }
          : s
      )
    )
  }

  const removeSaved = (entry: SavedSearch) => {
    setSaved((prev) =>
      prev.filter(
        (s) => !(s.city === entry.city && s.startDate === entry.startDate && s.endDate === entry.endDate)
      )
    )
  }

  const runAnalysis = async (opts?: { city?: string; startDate?: string; endDate?: string; params?: ChartParams }) => {
    const c = opts?.city ?? city
    const s = opts?.startDate ?? startDate
    const e = opts?.endDate ?? endDate
    const p = opts?.params ?? parameters

    if (!c || !s || !e) {
      alert("Veuillez remplir tous les champs.")
      return
    }

    setLoading(true)
    setLoadingText("Géolocalisation...")

    try {
      const geoRes = await fetch(`/api/weather/geocoding?name=${encodeURIComponent(c)}`)
      const geoData = await geoRes.json()

      if (geoData.error) throw new Error(geoData.error)

      const location = geoData
      setLoadingText("Analyse de l'historique...")

      const histRes = await fetch(
        `/api/weather/historical?latitude=${location.latitude}&longitude=${location.longitude}&start_date=${s}&end_date=${e}`
      )
      const historical = await histRes.json()

      setLoadingText("Calcul des prévisions futures...")

      const foreRes = await fetch(
        `/api/weather/forecast?latitude=${location.latitude}&longitude=${location.longitude}`
      )
      const forecast = await foreRes.json()

      setWeatherData({
        city: location.name,
        country: location.country_code,
        latitude: location.latitude,
        longitude: location.longitude,
        historical,
        forecast,
      })
      addSaved({ city: c, startDate: s, endDate: e, params: p, favorite: false })
    } catch (error: any) {
      console.error(error)
      alert("Erreur: " + error.message)
    } finally {
      setLoading(false)
    }
  }

  const handleDownload = () => {
    if (!weatherData) return
    const html = generateReportHtml(weatherData)
    if (!html) return
    const blob = new Blob([html], { type: "text/html;charset=utf-8" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `Rapport_MeteoPro_${weatherData.city.replace(/\s+/g, "_")}.html`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  const hottestDay = useMemo(() => {
    const d = weatherData?.historical?.daily
    if (!d?.time?.length) return null
    let idx = -1
    d.temperature_2m_mean.forEach((t, i) => {
      if (typeof t !== "number" || Number.isNaN(t)) return
      if (idx === -1 || t > d.temperature_2m_mean[idx]) idx = i
    })
    if (idx === -1) return null
    return { date: d.time[idx], temp: d.temperature_2m_mean[idx] }
  }, [weatherData])

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-gradient-to-br from-slate-50 via-white to-sky-100/60 text-foreground dark:from-slate-950 dark:via-slate-900 dark:to-indigo-950/40">
      {/* Blobs décoratifs */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div className="absolute -left-40 -top-40 size-[30rem] rounded-full bg-sky-400/15 blur-3xl dark:bg-sky-500/10" />
        <div className="absolute -right-32 top-1/4 size-[26rem] rounded-full bg-indigo-400/10 blur-3xl dark:bg-indigo-500/10" />
        <div className="absolute -bottom-40 left-1/3 size-[28rem] rounded-full bg-cyan-400/10 blur-3xl dark:bg-cyan-500/5" />
      </div>

      <div className="relative z-10 mx-auto flex min-h-screen max-w-[1560px] flex-col gap-5 p-4 lg:flex-row lg:gap-6 lg:p-6">
        {/* ===== Sidebar ===== */}
        <aside className="glass-card flex w-full shrink-0 flex-col gap-6 self-start rounded-3xl p-5 lg:sticky lg:top-6 lg:max-h-[calc(100vh-3rem)] lg:w-[22rem] lg:overflow-y-auto lg:p-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-cyan-500 shadow-lg shadow-blue-500/25">
                <BarChart3 className="size-4.5 text-white" />
              </div>
              <div>
                <div className="text-base font-bold tracking-tight text-foreground">
                  Data Sense <span className="bg-gradient-to-r from-blue-600 to-cyan-500 bg-clip-text text-transparent">Pro</span>
                </div>
                <div className="text-[11px] text-muted-foreground">Analyse météorologique</div>
              </div>
            </div>
            <ThemeToggle />
          </div>

          <div className="h-px bg-gradient-to-r from-transparent via-border to-transparent" />

          <div className="space-y-5">
            <div>
              <Label className="mb-2 block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                <span className="flex items-center gap-1.5"><MapPin className="size-3" /> Lieu</span>
              </Label>
              <Input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Ville (ex: Antananarivo)"
                className="rounded-xl border-border/80 bg-card/50 backdrop-blur"
              />
            </div>

            <div>
              <Label className="mb-2 block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                <span className="flex items-center gap-1.5"><CalendarDays className="size-3" /> Analyse Historique</span>
              </Label>
              <div className="space-y-2">
                <Input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="rounded-xl border-border/80 bg-card/50 backdrop-blur [color-scheme:light] dark:[color-scheme:dark]"
                />
                <Input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="rounded-xl border-border/80 bg-card/50 backdrop-blur [color-scheme:light] dark:[color-scheme:dark]"
                />
              </div>
            </div>

            <div>
              <Label className="mb-2 block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                <span className="flex items-center gap-1.5"><Activity className="size-3" /> Paramètres</span>
              </Label>
              <div className="flex flex-wrap gap-2">
                <ParamChip
                  id="c_temp"
                  label="Temp"
                  icon={<Thermometer className="size-3 text-orange-500" />}
                  checked={parameters.temp}
                  onChange={(v) => setParameters((p) => ({ ...p, temp: v }))}
                />
                <ParamChip
                  id="c_rain"
                  label="Pluie"
                  icon={<CloudRain className="size-3 text-blue-500" />}
                  checked={parameters.rain}
                  onChange={(v) => setParameters((p) => ({ ...p, rain: v }))}
                />
                <ParamChip
                  id="c_wind"
                  label="Vent"
                  icon={<Wind className="size-3 text-slate-500" />}
                  checked={parameters.wind}
                  onChange={(v) => setParameters((p) => ({ ...p, wind: v }))}
                />
                <ParamChip
                  id="c_humid"
                  label="Humidité"
                  icon={<Droplets className="size-3 text-cyan-500" />}
                  checked={parameters.humidity}
                  onChange={(v) => setParameters((p) => ({ ...p, humidity: v }))}
                />
              </div>
            </div>
          </div>

          <Button
            onClick={() => runAnalysis()}
            disabled={loading}
            className="mt-1 h-11 w-full rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 text-sm font-semibold shadow-lg shadow-blue-600/25 transition-all hover:from-blue-700 hover:to-cyan-600 hover:shadow-blue-600/40"
          >
            {loading ? (
              <>
                <Loader2 className="mr-2 size-4 animate-spin" />
                {loadingText}
              </>
            ) : (
              <>
                <RefreshCw className="mr-2 size-4" />
                Générer l'analyse
              </>
            )}
          </Button>

          {saved.length > 0 && (
            <div>
              <Label className="mb-2 block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                <span className="flex items-center gap-1.5"><History className="size-3" /> Historique & Favoris</span>
              </Label>
              <ul className="space-y-1.5">
                {saved.map((s, i) => (
                  <li
                    key={`${s.city}-${s.startDate}-${s.endDate}`}
                    className="group flex items-center gap-1.5 rounded-xl border border-border/60 bg-card/40 px-2.5 py-1.5"
                  >
                    <button
                      onClick={() => runAnalysis(s)}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left text-xs"
                    >
                      <Star
                        className={`size-3.5 shrink-0 ${s.favorite ? "fill-amber-400 text-amber-400" : "text-muted-foreground/40"}`}
                      />
                      <span className="min-w-0">
                        <span className="block truncate font-semibold text-foreground">{s.city}</span>
                        <span className="block truncate text-[10px] text-muted-foreground">
                          {s.startDate} → {s.endDate}
                        </span>
                      </span>
                    </button>
                    <button
                      onClick={() => toggleFavorite(s)}
                      title={s.favorite ? "Retirer des favoris" : "Ajouter aux favoris"}
                      className="rounded-md p-1 text-muted-foreground/50 opacity-0 transition-opacity hover:bg-foreground/5 hover:text-amber-500 group-hover:opacity-100"
                    >
                      <Star className="size-3.5" />
                    </button>
                    <button
                      onClick={() => removeSaved(s)}
                      title="Supprimer"
                      className="rounded-md p-1 text-muted-foreground/50 opacity-0 transition-opacity hover:bg-foreground/5 hover:text-red-500 group-hover:opacity-100"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <p className="text-center text-[10px] text-muted-foreground/70">
            Données : Open-Meteo (NOAA · ECMWF · DWD) — gratuit, sans clé API
          </p>
        </aside>

        {/* ===== Main ===== */}
        <main className="min-w-0 flex-1 space-y-5 pb-12 lg:pb-8">
          {loading && (
            <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-background/70 backdrop-blur-md">
              <div className="relative">
                <div className="size-16 animate-spin rounded-full border-4 border-blue-500/20 border-t-blue-600" />
                <BarChart3 className="absolute inset-0 m-auto size-6 animate-pulse text-blue-600" />
              </div>
              <div className="mt-4 font-semibold text-foreground">{loadingText}</div>
              <div className="mt-1 text-xs text-muted-foreground">
                Récupération et traitement des séries temporelles…
              </div>
            </div>
          )}

          {/* ===== Empty state ===== */}
          {!weatherData && !loading && (
            <div className="glass-card flex min-h-[70vh] flex-col items-center justify-center rounded-3xl p-10 text-center">
              <div className="relative mb-6">
                <div className="flex size-24 items-center justify-center rounded-3xl bg-gradient-to-br from-blue-600/15 to-cyan-500/15 shadow-inner">
                  <BarChart3 className="size-12 text-blue-500" />
                </div>
                <span className="absolute -right-2 -top-2 flex size-8 items-center justify-center rounded-full bg-emerald-500 text-white shadow-lg">
                  <Check className="size-4" />
                </span>
              </div>
              <h2 className="mb-2 text-2xl font-bold text-foreground">Système prêt</h2>
              <p className="max-w-md text-sm text-muted-foreground">
                Configurez le lieu, la plage de dates historiques et les paramètres à gauche, puis lancez
                l'analyse pour obtenir les séries temporelles, le fan chart d'incertitude et les prévisions.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-2">
                <Badge variant="secondary" className="rounded-full">Température</Badge>
                <Badge variant="secondary" className="rounded-full">Précipitations</Badge>
                <Badge variant="secondary" className="rounded-full">Vent</Badge>
                <Badge variant="secondary" className="rounded-full">Humidité</Badge>
              </div>
            </div>
          )}

          {/* ===== Dashboard ===== */}
          {weatherData && !loading && (
            <>
              {/* Hero */}
              <div className="glass-card relative overflow-hidden rounded-3xl p-6 lg:p-8">
                <div className="absolute -right-24 -top-24 size-72 rounded-full bg-gradient-to-br from-blue-500/10 to-cyan-400/10 blur-2xl" />
                <div className="relative flex flex-wrap items-start justify-between gap-6">
                  <div>
                    <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      <MapPin className="size-3.5" /> Rapport d'analyse
                    </div>
                    <h1 className="mt-1 text-3xl font-bold tracking-tight text-foreground lg:text-4xl">
                      {weatherData.city},{" "}
                      <span className="text-muted-foreground">{weatherData.country}</span>
                    </h1>
                    <p className="mt-2 font-mono text-xs text-muted-foreground">
                      {kpis?.periodStart} → {kpis?.periodEnd}
                    </p>

                    {current && (
                      <div className="mt-4 flex flex-wrap items-center gap-3">
                        <div className="flex items-center gap-2 rounded-2xl border border-border/70 bg-card/50 px-4 py-2.5 backdrop-blur">
                          <span className="text-2xl">{getWeatherIcon(current.weather_code)}</span>
                          <div>
                            <div className="text-xl font-bold text-foreground">
                              {current.temperature_2m.toFixed(1)}°C
                            </div>
                            <div className="text-[11px] text-muted-foreground">
                              {getWeatherLabel(current.weather_code)} · ressenti{" "}
                              {current.apparent_temperature.toFixed(1)}°C
                            </div>
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-2 text-[11px] font-medium text-muted-foreground">
                          <Badge variant="secondary" className="rounded-full">
                            💧 {current.relative_humidity_2m.toFixed(0)}%
                          </Badge>
                          <Badge variant="secondary" className="rounded-full">
                            🌬️ {current.wind_speed_10m.toFixed(0)} km/h
                          </Badge>
                          <Badge variant="secondary" className="rounded-full">
                            🌧️ {current.precipitation.toFixed(1)} mm
                          </Badge>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="text-right">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      {anomalies.length > 0 ? (
                        <span className="flex items-center justify-end gap-1.5 text-amber-600 dark:text-amber-400">
                          <Flame className="size-3.5" /> {anomalies.length} anomalie{anomalies.length > 1 ? "s" : ""} détectée{anomalies.length > 1 ? "s" : ""}
                        </span>
                      ) : (
                        "Aucune anomalie majeure"
                      )}
                    </div>
                    <div className="mt-2 flex items-center justify-end gap-2">
                      <Badge className="rounded-full bg-gradient-to-r from-blue-600 to-cyan-500 text-white">
                        Data Science
                      </Badge>
                      <Badge variant="outline" className="rounded-full">
                        Open-Meteo
                      </Badge>
                    </div>
                  </div>
                </div>
              </div>

              {/* KPI Cards */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {parameters.temp && kpis && (
                  <MetricCard
                    icon={<Thermometer className="size-4" />}
                    label="Température moyenne"
                    value={kpis.avgTemp.toFixed(1)}
                    unit="°C"
                    caption={`σ = ${confidence.std.toFixed(2)}°C · tendance ${kpis.trendDelta >= 0 ? "+" : ""}${kpis.trendDelta.toFixed(2)}°C sur la période`}
                    gradient="from-orange-500 to-red-500"
                    accent="bg-gradient-to-br from-orange-500 to-red-500"
                    active
                  />
                )}
                {parameters.humidity && kpis?.avgHumidity != null && (
                  <MetricCard
                    icon={<Droplets className="size-4" />}
                    label="Humidité moyenne"
                    value={kpis.avgHumidity.toFixed(0)}
                    unit="%"
                    caption="Relative, moyenne sur la période"
                    gradient="from-cyan-400 to-sky-600"
                    accent="bg-gradient-to-br from-cyan-400 to-sky-600"
                    active
                  />
                )}
                {parameters.rain && kpis && (
                  <MetricCard
                    icon={<CloudRain className="size-4" />}
                    label="Cumul précipitations"
                    value={kpis.totalRain.toFixed(1)}
                    unit="mm"
                    caption="Volume total sur la période"
                    gradient="from-blue-500 to-indigo-600"
                    accent="bg-gradient-to-br from-blue-500 to-indigo-600"
                    active
                  />
                )}
                {parameters.wind && kpis && (
                  <MetricCard
                    icon={<Wind className="size-4" />}
                    label="Vent max"
                    value={kpis.maxWind.toFixed(1)}
                    unit="km/h"
                    caption="Rafale la plus élevée enregistrée"
                    gradient="from-slate-400 to-slate-600"
                    accent="bg-gradient-to-br from-slate-400 to-slate-600"
                    active
                  />
                )}
              </div>

              {/* ===== Central Data Viz ===== */}
              <Card className="glass-card overflow-hidden rounded-3xl p-6 lg:p-7">
                <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 text-base font-bold text-foreground">
                      <TrendingUp className="size-4 text-blue-600" />
                      Visualisation Data Science
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Courbe thermique avec fan chart d'incertitude · histogramme de précipitations
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {parameters.temp && (
                      <>
                        <Button
                          variant={showTrend ? "default" : "outline"}
                          size="sm"
                          onClick={() => setShowTrend((v) => !v)}
                          className={`h-7 gap-1.5 rounded-full px-3 text-[11px] font-semibold ${
                            showTrend
                              ? "bg-violet-600 text-white shadow-sm hover:bg-violet-700"
                              : "text-muted-foreground"
                          }`}
                        >
                          <span className="h-0.5 w-4 rounded border-t-2 border-dashed" />
                          Tendance
                        </Button>
                        <Button
                          variant={showMA ? "default" : "outline"}
                          size="sm"
                          onClick={() => setShowMA((v) => !v)}
                          className={`h-7 gap-1.5 rounded-full px-3 text-[11px] font-semibold ${
                            showMA
                              ? "bg-emerald-600 text-white shadow-sm hover:bg-emerald-700"
                              : "text-muted-foreground"
                          }`}
                        >
                          <span className="h-0.5 w-4 rounded border-t-2 border-dotted" />
                          Moyenne mobile
                        </Button>
                      </>
                    )}
                    <RangeTabs
                      value={range}
                      onChange={setRange}
                      hourlyAvailable={hourlyAvailable}
                    />
                  </div>
                </div>

                {/* Légende */}
                <div className="mb-4 flex flex-wrap gap-3 text-[11px] font-medium text-muted-foreground">
                  {parameters.temp && (
                    <span className="flex items-center gap-1.5">
                      <span className="h-0.5 w-5 rounded bg-gradient-to-r from-sky-400 via-lime-400 to-orange-400" />
                      Température (dégradé thermique)
                    </span>
                  )}
                  {parameters.temp && (
                    <span className="flex items-center gap-1.5">
                      <span className="size-3 rounded-sm bg-indigo-400/40" />
                      Intervalle de confiance (fan)
                    </span>
                  )}
                  {parameters.temp && showTrend && (
                    <span className="flex items-center gap-1.5">
                      <span className="h-0.5 w-5 rounded border-t-2 border-dashed border-violet-500" />
                      Tendance (régression linéaire)
                    </span>
                  )}
                  {parameters.temp && showMA && (
                    <span className="flex items-center gap-1.5">
                      <span className="h-0.5 w-5 rounded border-t-2 border-dotted border-emerald-500" />
                      Moyenne mobile
                    </span>
                  )}
                  {parameters.rain && (
                    <span className="flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-sm bg-blue-500" />
                      Précipitations
                    </span>
                  )}
                  {parameters.wind && (
                    <span className="flex items-center gap-1.5">
                      <span className="h-0.5 w-5 rounded bg-emerald-500" />
                      Vent
                    </span>
                  )}
                  {parameters.humidity && (
                    <span className="flex items-center gap-1.5">
                      <span className="h-0.5 w-5 rounded bg-fuchsia-500" />
                      Humidité
                    </span>
                  )}
                </div>

                <WeatherChart
                  points={chartPoints}
                  granularity={granularity}
                  params={parameters}
                  showTrend={showTrend}
                  showMA={showMA}
                />
              </Card>

              {/* Analysis + Confidence */}
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
                <Card className="glass-card rounded-3xl p-6">
                  <div className="mb-4 text-sm font-bold text-foreground">Indice de confiance</div>
                  <ConfidenceGauge score={confidence.score} color={confidence.color} label={confidence.label} />
                  <div className="mt-4 space-y-2 text-xs text-muted-foreground">
                    <div className="flex items-center justify-between">
                      <span>Écart-type des températures</span>
                      <span className="font-mono font-semibold text-foreground">{confidence.std.toFixed(2)}°C</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Horizon prévisionnel</span>
                      <span className="font-mono font-semibold text-foreground">10 jours</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Modèle</span>
                      <span className="font-mono font-semibold text-foreground">σ → fan chart</span>
                    </div>
                  </div>
                </Card>

                <Card className="glass-card rounded-3xl p-6 lg:col-span-2">
                  <div className="mb-3 flex items-center gap-2 text-sm font-bold text-foreground">
                    <span className="text-xl">🧠</span>
                    Analyse contextuelle & tendance
                  </div>
                  <p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
                    {analysis}
                  </p>

                  {anomalies.length > 0 && (
                    <div className="mt-5">
                      <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                        <Flame className="size-3.5" /> Anomalies de saison détectées
                      </div>
                      <div className="space-y-2">
                        {anomalies.map((a, i) => (
                          <div
                            key={i}
                            className="flex items-center gap-3 rounded-xl border border-border/70 bg-card/50 px-3 py-2 text-xs"
                          >
                            <span className="text-base">
                              {a.type === "thermal"
                                ? a.message.includes("chaleur")
                                  ? "🔥"
                                  : "❄️"
                                : a.type === "rain"
                                  ? "🌧️"
                                  : "💨"}
                            </span>
                            <span className="flex-1 text-muted-foreground">{a.message}</span>
                            <span className="font-mono text-[10px] text-muted-foreground">
                              {new Date(a.date).toLocaleDateString("fr-FR", { day: "2-digit", month: "short" })}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </Card>
              </div>

              {/* Forecast J+1..J+5 */}
              <Card className="glass-card rounded-3xl p-6">
                <div className="mb-4 flex items-center justify-between">
                  <div className="text-base font-bold text-foreground">Prévisions J+1 à J+5</div>
                  <Badge variant="outline" className="rounded-full">Moyen terme</Badge>
                </div>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-5">
                  {weatherData.forecast?.daily.time.slice(1, 6).map((date, i) => {
                    const idx = i + 1
                    const dayName = new Date(date).toLocaleDateString("fr-FR", { weekday: "short" })
                    const isToday = i === 0
                    return (
                      <div
                        key={i}
                        className={`group rounded-2xl border p-4 text-center transition-all hover:-translate-y-0.5 hover:shadow-lg ${
                          isToday
                            ? "border-blue-500/40 bg-blue-500/10"
                            : "border-border/70 bg-card/50"
                        }`}
                      >
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                          {dayName}
                        </div>
                        <div className="my-2 text-2xl transition-transform group-hover:scale-110">
                          {getWeatherIcon(weatherData.forecast!.daily.weathercode[idx])}
                        </div>
                        <div className="text-lg font-bold text-foreground">
                          {weatherData.forecast!.daily.temperature_2m_max[idx]}°
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          min {weatherData.forecast!.daily.temperature_2m_min[idx]}°
                        </div>
                        <div className="mt-1.5 text-[11px] text-blue-500">
                          🌧️ {weatherData.forecast!.daily.precipitation_sum[idx]} mm
                        </div>
                      </div>
                    )
                  })}
                </div>
              </Card>

              {/* Carte interactive */}
              {weatherData.latitude != null && weatherData.longitude != null && (
                <Card className="glass-card overflow-hidden rounded-3xl">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 px-6 py-4">
                    <div className="flex items-center gap-2 text-sm font-bold text-foreground">
                      <MapPin className="size-4 text-blue-600" />
                      Localisation : {weatherData.city}
                    </div>
                    <Badge variant="outline" className="rounded-full">
                      {weatherData.latitude.toFixed(3)}° N · {weatherData.longitude.toFixed(3)}° E
                    </Badge>
                  </div>
                  <div className="p-5">
                    <LocationMap
                      latitude={weatherData.latitude}
                      longitude={weatherData.longitude}
                      city={weatherData.city}
                    />
                  </div>
                </Card>
              )}

              {/* Prévisions détaillées : horaires + journalières */}
              <Card className="glass-card overflow-hidden rounded-3xl">
                <Tabs defaultValue="hourly">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 px-6 py-4">
                    <div className="flex items-center gap-2 text-sm font-bold text-foreground">
                      <Clock className="size-4 text-blue-600" />
                      Prévisions détaillées
                    </div>
                    <TabsList className="rounded-full">
                      <TabsTrigger value="hourly" className="rounded-full">Horaires · 48h</TabsTrigger>
                      <TabsTrigger value="daily" className="rounded-full">Journalières · 10j</TabsTrigger>
                    </TabsList>
                  </div>

                  <TabsContent value="hourly" className="m-0 max-h-[26rem] overflow-y-auto">
                    <Table>
                      <TableHeader>
                        <TableRow className="border-border/50 hover:bg-transparent">
                          <TableHead className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Heure</TableHead>
                          <TableHead className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Condition</TableHead>
                          <TableHead className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Temp</TableHead>
                          <TableHead className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Pluie (mm)</TableHead>
                          <TableHead className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Vent</TableHead>
                          <TableHead className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Humidité</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {hourlyRows.map((row) => (
                          <TableRow key={row.time} className="border-border/40">
                            <TableCell>
                              <div className="text-sm font-semibold text-foreground">
                                {new Date(row.time).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}
                              </div>
                              <div className="text-[10px] capitalize text-muted-foreground">{row.dateKey}</div>
                            </TableCell>
                            <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                              {row.icon} {row.label}
                            </TableCell>
                            <TableCell className="font-mono text-sm font-semibold text-foreground">
                              {row.temp != null ? `${row.temp.toFixed(1)}°C` : "—"}
                            </TableCell>
                            <TableCell className="font-mono text-sm text-foreground">
                              {row.rain != null ? `${row.rain.toFixed(1)} mm` : "—"}
                            </TableCell>
                            <TableCell className="font-mono text-sm text-foreground">
                              {row.wind != null ? `${row.wind.toFixed(0)} km/h` : "—"}
                            </TableCell>
                            <TableCell className="font-mono text-sm text-foreground">
                              {row.humidity != null ? `${row.humidity.toFixed(0)}%` : "—"}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TabsContent>

                  <TabsContent value="daily" className="m-0 max-h-[26rem] overflow-y-auto">
                    <Table>
                      <TableHeader>
                        <TableRow className="border-border/50 hover:bg-transparent">
                          <TableHead className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Date</TableHead>
                          <TableHead className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Condition</TableHead>
                          <TableHead className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Max / Min</TableHead>
                          <TableHead className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Pluie (mm)</TableHead>
                          <TableHead className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Vent max</TableHead>
                          <TableHead className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Humidité</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {weatherData.forecast?.daily.time.map((date, i) => (
                          <TableRow key={i} className="border-border/40">
                            <TableCell className="text-sm text-foreground">
                              {new Date(date).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}
                            </TableCell>
                            <TableCell className="text-sm text-muted-foreground">
                              {getWeatherIcon(weatherData.forecast!.daily.weathercode[i])}{" "}
                              {getWeatherLabel(weatherData.forecast!.daily.weathercode[i])}
                            </TableCell>
                            <TableCell className="text-sm">
                              <span className="font-mono font-semibold text-red-500">
                                {weatherData.forecast!.daily.temperature_2m_max[i]}°
                              </span>
                              {" / "}
                              <span className="font-mono font-semibold text-blue-500">
                                {weatherData.forecast!.daily.temperature_2m_min[i]}°
                              </span>
                            </TableCell>
                            <TableCell className="font-mono text-sm text-foreground">
                              {weatherData.forecast!.daily.precipitation_sum[i]} mm
                            </TableCell>
                            <TableCell className="font-mono text-sm text-foreground">
                              {weatherData.forecast!.daily.windspeed_10m_max[i]} km/h
                            </TableCell>
                            <TableCell className="font-mono text-sm text-foreground">
                              {weatherData.forecast!.daily.relative_humidity_2m_mean?.[i] ?? "—"}%
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TabsContent>
                </Tabs>
              </Card>

              {/* Download */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                {hottestDay && (
                  <div className="text-xs text-muted-foreground">
                    Jour le plus chaud de la période :{" "}
                    <span className="font-semibold text-foreground">
                      {new Date(hottestDay.date).toLocaleDateString("fr-FR", { day: "2-digit", month: "long" })}
                    </span>{" "}
                    · <span className="font-mono font-semibold text-red-500">{hottestDay.temp.toFixed(1)}°C</span>
                  </div>
                )}
                <Button
                  onClick={handleDownload}
                  variant="outline"
                  className="ml-auto rounded-xl border-border/80 bg-card/50 px-5 py-2.5 text-sm font-semibold backdrop-blur hover:border-blue-500/50 hover:bg-blue-500/10 hover:text-blue-600"
                >
                  <Download className="mr-2 size-4" />
                  Télécharger le rapport HTML
                </Button>
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  )
}
