"use client"

import { Activity, Clock, Loader2, MapPin, RefreshCw } from "lucide-react"
import { Tag, type Tone } from "@/components/app/ui"
import type { WeatherData } from "@/lib/weather"

export interface TopBarProps {
  data: WeatherData | null
  loading: boolean
  loadingText: string
  error: string | null
  lastUpdated: number | null
  /** true lorsque la dernière actualisation dépasse le seuil de péremption (2 h) */
  stale?: boolean
  city: string
  onCityChange: (value: string) => void
  startDate: string
  endDate: string
  onStartDateChange: (value: string) => void
  onEndDateChange: (value: string) => void
  onSubmit: () => void
}

const FIELD_LABEL =
  "mb-1 block text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground"
const FIELD_INPUT =
  "h-8 w-full rounded-md border border-input bg-background/70 px-2.5 text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"

function formatUpdated(timestamp: number | null): string {
  if (!timestamp) return "—"
  return new Date(timestamp).toLocaleString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  })
}

export function TopBar({
  data,
  loading,
  loadingText,
  error,
  lastUpdated,
  stale = false,
  city,
  onCityChange,
  startDate,
  endDate,
  onStartDateChange,
  onEndDateChange,
  onSubmit,
}: TopBarProps) {
  const status: { tone: Tone; label: string; title: string } = loading
    ? { tone: "info", label: "Chargement…", title: "Analyse en cours" }
    : error
      ? { tone: "critical", label: "Erreur de données", title: "La dernière requête a échoué" }
      : data
        ? stale
          ? {
              tone: "warn",
              label: "Données périmées",
              title: "Dernière actualisation il y a plus de 2 h : relancez l'analyse",
            }
          : {
              tone: "ok",
              label: "Données à jour",
              title: "Données actualisées il y a moins de 2 h",
            }
        : { tone: "neutral", label: "Aucune donnée", title: "Aucune analyse chargée" }

  const locationLabel = data
    ? `${data.city}${data.country ? `, ${data.country}` : ""}`
    : "Aucune localisation analysée"

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur-sm">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5 lg:px-6">
        <div className="flex items-center gap-2 lg:hidden">
          <Activity className="h-4 w-4 text-cyan-300" aria-hidden="true" />
          <span className="text-sm font-semibold tracking-tight">Météo Orpin</span>
        </div>

        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            <MapPin className="size-3" aria-hidden="true" />
            Localisation analysée
          </div>
          <div className="truncate text-sm font-semibold tracking-tight text-foreground">
            {locationLabel}
            {data ? (
              <span className="ml-2 font-mono text-[11px] font-normal text-muted-foreground">
                {data.latitude.toFixed(3)}°, {data.longitude.toFixed(3)}°
              </span>
            ) : null}
          </div>
        </div>

        <div className="ml-auto flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-muted-foreground">
          <span className="flex items-center gap-1.5" title="Date et heure de la dernière actualisation">
            <Clock className="size-3.5" aria-hidden="true" />
            <span>
              Actualisé{" "}
              {lastUpdated ? (
                <time dateTime={new Date(lastUpdated).toISOString()}>
                  {formatUpdated(lastUpdated)}
                </time>
              ) : (
                "—"
              )}
            </span>
          </span>
          <Tag tone={status.tone} className="cursor-default" >
            <span title={status.title}>{status.label}</span>
          </Tag>
        </div>
      </div>

      <form
        role="search"
        aria-label="Recherche de ville et période d'analyse"
        onSubmit={(event) => {
          event.preventDefault()
          onSubmit()
        }}
        className="flex flex-wrap items-end gap-x-3 gap-y-2 border-t border-border/70 px-4 py-2 lg:px-6"
      >
        <div className="min-w-[180px] flex-1">
          <label htmlFor="topbar-city" className={FIELD_LABEL}>
            Recherche de ville
          </label>
          <input
            id="topbar-city"
            type="text"
            value={city}
            onChange={(event) => onCityChange(event.target.value)}
            placeholder="Ex. Antananarivo, Paris, Montréal…"
            autoComplete="off"
            maxLength={100}
            disabled={loading}
            className={FIELD_INPUT}
          />
        </div>
        <div className="w-[136px]">
          <label htmlFor="topbar-start" className={FIELD_LABEL}>
            Début de période
          </label>
          <input
            id="topbar-start"
            type="date"
            value={startDate}
            max={endDate || undefined}
            onChange={(event) => onStartDateChange(event.target.value)}
            disabled={loading}
            className={FIELD_INPUT}
          />
        </div>
        <div className="w-[136px]">
          <label htmlFor="topbar-end" className={FIELD_LABEL}>
            Fin de période
          </label>
          <input
            id="topbar-end"
            type="date"
            value={endDate}
            onChange={(event) => onEndDateChange(event.target.value)}
            disabled={loading}
            className={FIELD_INPUT}
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="inline-flex h-8 items-center gap-1.5 rounded-md bg-cyan-500 px-3 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? (
            <>
              <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
              {loadingText}
            </>
          ) : (
            <>
              <RefreshCw className="size-3.5" aria-hidden="true" />
              Lancer l&apos;analyse
            </>
          )}
        </button>
      </form>

      {loading ? (
        <div className="h-0.5 w-full overflow-hidden bg-border" role="presentation">
          <div className="h-full w-1/3 animate-pulse bg-cyan-400" />
        </div>
      ) : null}
    </header>
  )
}
