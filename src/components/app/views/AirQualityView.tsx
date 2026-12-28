"use client"

import { useCallback, useEffect, useState } from "react"
import { AlertCircle, Loader2, RefreshCw } from "lucide-react"
import {
  AirQualityTable,
  AqiChart,
  ParticulatesChart,
} from "@/components/app/charts/AirQualityChart"
import { Panel, PanelHeader, Tag, ViewHeader, type Tone } from "@/components/app/ui"
import { europeanAqiBand } from "@/lib/providers/air-quality-scale"
import type { AirQualityResponse } from "@/lib/providers/types"
import { formatValue } from "@/lib/analysis"
import { formatWallDate, formatWallTime } from "@/lib/dates"
import type { WeatherData } from "@/lib/weather"
import { cn } from "@/lib/utils"

interface AirState {
  key: string
  status: "success" | "error"
  data: AirQualityResponse | null
  error: string | null
}

function formatRetrievedAt(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return "—"
  return date.toLocaleString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  })
}

function PollutantCard({
  label,
  value,
  unit,
  context,
  tag,
}: {
  label: string
  value: string
  unit?: string
  context: string
  tag?: { label: string; tone: Tone }
}) {
  return (
    <div className="rounded-lg border border-border bg-card px-4 py-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          {label}
        </span>
        {tag ? <Tag tone={tag.tone}>{tag.label}</Tag> : null}
      </div>
      <div className="mt-1.5 flex items-baseline gap-1.5">
        <span className="font-mono text-[26px] font-semibold leading-none tracking-tight text-foreground">
          {value}
        </span>
        {unit ? <span className="text-xs font-medium text-muted-foreground">{unit}</span> : null}
      </div>
      <p className="mt-2 text-[11px] leading-snug text-muted-foreground">{context}</p>
    </div>
  )
}

export function AirQualityView({ data }: { data: WeatherData }) {
  const [refreshKey, setRefreshKey] = useState(0)
  const [state, setState] = useState<AirState | null>(null)

  useEffect(() => {
    const latitude = data.latitude.toFixed(4)
    const longitude = data.longitude.toFixed(4)
    const key = `${latitude},${longitude},${refreshKey}`
    const controller = new AbortController()
    const query = new URLSearchParams({ latitude, longitude })

    void (async () => {
      try {
        const response = await fetch(`/api/weather/air-quality?${query.toString()}`, {
          signal: controller.signal,
        })
        const json = (await response.json().catch(() => null)) as
          | (AirQualityResponse & { error?: string })
          | null
        if (!response.ok || !json || typeof json.error === "string") {
          throw new Error(json?.error ?? `Erreur ${response.status}`)
        }
        if (!controller.signal.aborted) {
          setState({ key, status: "success", data: json, error: null })
        }
      } catch (err) {
        if (controller.signal.aborted) return
        setState({
          key,
          status: "error",
          data: null,
          error: err instanceof Error ? err.message : "Qualité de l'air indisponible.",
        })
      }
    })()

    return () => controller.abort()
  }, [data.latitude, data.longitude, refreshKey])

  const requestKey = `${data.latitude.toFixed(4)},${data.longitude.toFixed(4)},${refreshKey}`
  const loading = state?.key !== requestKey
  const payload = state?.key === requestKey && state.status === "success" ? state.data : null
  const error = state?.key === requestKey && state.status === "error" ? state.error : null
  const refresh = useCallback(() => setRefreshKey((value) => value + 1), [])

  const current = payload?.current ?? null
  const currentBand = europeanAqiBand(current?.european_aqi)

  return (
    <div>
      <ViewHeader
        title="Qualité de l'air"
        description="Indices et polluants fournis par l'API Open-Meteo Air Quality (CAMS Europe / global) pour la localisation analysée : indice européen EAQI, indice américain US AQI, particules et gaz. Aucun calcul de modèle n'est réalisé par Météo Orpin."
        meta={
          <>
            <Tag tone="violet">Source : Open-Meteo · CAMS</Tag>
            <button
              type="button"
              onClick={refresh}
              className="inline-flex h-7 items-center gap-1.5 rounded-md border border-border px-2.5 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <RefreshCw className={cn("size-3", loading && "animate-spin")} aria-hidden="true" />
              Actualiser
            </button>
          </>
        }
      />

      {error ? (
        <div
          role="alert"
          className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-rose-500/30 bg-rose-500/5 px-4 py-2.5 text-xs"
        >
          <span className="flex items-start gap-2 text-rose-300">
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>
              <strong className="font-semibold">Qualité de l&apos;air indisponible.</strong> {error}
            </span>
          </span>
          <button
            type="button"
            onClick={refresh}
            className="rounded-md border border-border px-2.5 py-1 text-[11px] font-medium text-foreground transition-colors hover:bg-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Réessayer
          </button>
        </div>
      ) : null}

      {loading && !payload ? (
        <div role="status" className="flex items-center gap-2 px-1 py-8 text-xs text-muted-foreground">
          <Loader2 className="size-4 animate-spin text-cyan-300" aria-hidden="true" />
          Chargement de la qualité de l&apos;air (Open-Meteo Air Quality / CAMS)…
        </div>
      ) : null}

      {payload ? (
        <>
          <div className="mb-3 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
            <span>Récupéré le {formatRetrievedAt(payload.retrievedAt)}</span>
            {payload.timezone ? <span>· Fuseau : {payload.timezone}</span> : null}
            {current?.time ? (
              <span>
                · Heure de l&apos;observation :{" "}
                {formatWallDate(current.time, { weekday: "short", day: "2-digit", month: "short" })}{" "}
                {formatWallTime(current.time)}
              </span>
            ) : null}
            <Tag tone="info">Prévision {payload.forecastDays} jours</Tag>
          </div>

          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <PollutantCard
              label="AQI européen (EAQI)"
              value={formatValue(current?.european_aqi, 0)}
              context="Indice global CAMS · barème indicatif du fournisseur"
              tag={{ label: currentBand.label, tone: currentBand.tone }}
            />
            <PollutantCard
              label="AQI américain (US AQI)"
              value={formatValue(current?.us_aqi, 0)}
              context="Indice américain fourni par le fournisseur"
            />
            <PollutantCard
              label="Particules PM2.5"
              value={formatValue(current?.pm2_5, 1)}
              unit="µg/m³"
              context="Particules fines (diamètre < 2,5 µm)"
            />
            <PollutantCard
              label="Particules PM10"
              value={formatValue(current?.pm10, 1)}
              unit="µg/m³"
              context="Particules inhalables (diamètre < 10 µm)"
            />
            <PollutantCard
              label="Ozone (O₃)"
              value={formatValue(current?.ozone, 1)}
              unit="µg/m³"
              context="Concentration au niveau du sol"
            />
            <PollutantCard
              label="Dioxyde d'azote (NO₂)"
              value={formatValue(current?.nitrogen_dioxide, 1)}
              unit="µg/m³"
              context="Concentration au niveau du sol"
            />
            <PollutantCard
              label="Dioxyde de soufre (SO₂)"
              value={formatValue(current?.sulphur_dioxide, 1)}
              unit="µg/m³"
              context="Concentration au niveau du sol"
            />
            <PollutantCard
              label="Monoxyde de carbone (CO)"
              value={formatValue(current?.carbon_monoxide, 0)}
              unit="µg/m³"
              context="Concentration au niveau du sol"
            />
          </div>

          {!current ? (
            <p className="mt-2 text-[11px] text-muted-foreground">
              Conditions actuelles non fournies par l&apos;API pour cette localisation : seules les
              séries horaires sont affichées.
            </p>
          ) : null}

          <div className="mt-4 grid gap-4 xl:grid-cols-2">
            <Panel>
              <PanelHeader
                title="Indice européen de qualité de l'air (EAQI)"
                subtitle="Prévision horaire CAMS sur 4 jours — indice sans unité (0–20 bon … > 100 extrêmement mauvais)."
              />
              <div className="px-4 py-3">
                <AqiChart hourly={payload.hourly} />
              </div>
            </Panel>
            <Panel>
              <PanelHeader
                title="Particules PM2.5 et PM10 (µg/m³)"
                subtitle="Même famille de polluants, même unité : les deux séries sont volontairement superposées pour comparaison."
              />
              <div className="px-4 py-3">
                <ParticulatesChart hourly={payload.hourly} />
              </div>
            </Panel>
          </div>

          <Panel className="mt-4">
            <PanelHeader
              title="Données horaires"
              subtitle="Valeurs brutes Open-Meteo Air Quality, heures locales de la localisation."
            />
            <div className="px-4 pb-3 pt-1">
              <AirQualityTable hourly={payload.hourly} />
            </div>
          </Panel>

          <Panel className="mt-4">
            <PanelHeader
              title="Source, licence et limites"
              subtitle={`${payload.provider.name} · ${payload.provider.licence}`}
            />
            <ul className="space-y-1.5 px-4 py-3 text-[11px] leading-relaxed text-muted-foreground">
              {payload.notes.map((note) => (
                <li key={note} className="flex gap-2">
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-amber-400" aria-hidden="true" />
                  {note}
                </li>
              ))}
            </ul>
          </Panel>
        </>
      ) : null}
    </div>
  )
}
