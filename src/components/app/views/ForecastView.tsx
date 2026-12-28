"use client"

import { useMemo } from "react"
import {
  ForecastRainChart,
  ForecastTemperatureChart,
  type ForecastRainRow,
  type ForecastTemperatureRow,
} from "@/components/app/charts/ForecastCharts"
import { Panel, PanelHeader, Tag, ViewHeader } from "@/components/app/ui"
import { formatValue } from "@/lib/analysis"
import { formatWallDate, formatWallTime } from "@/lib/dates"
import { getWeatherLabel, windDirectionLabel, type WeatherData } from "@/lib/weather"

interface HourlyRow {
  key: string
  time: string
  date: string
  label: string
  temp: number | null
  rain: number | null
  wind: number | null
  dir: string
  humidity: number | null
}

export function ForecastView({
  data,
  onOpenModels,
}: {
  data: WeatherData
  onOpenModels?: () => void
}) {
  const daily = data.forecast?.daily
  const hourly = data.forecast?.hourly
  const current = data.forecast?.current
  const lastHistoricalDate = data.historical?.daily.time.at(-1) ?? null

  const temperatureRows: ForecastTemperatureRow[] = useMemo(() => {
    if (!daily) return []
    return daily.time.map((date, i) => ({
      key: date,
      label: formatWallDate(date, { weekday: "short", day: "2-digit" }),
      fullLabel: formatWallDate(date, { weekday: "long", day: "numeric", month: "long" }),
      tmin: daily.temperature_2m_min[i] ?? null,
      tmax: daily.temperature_2m_max[i] ?? null,
    }))
  }, [daily])

  const rainRows: ForecastRainRow[] = useMemo(() => {
    if (!daily) return []
    return daily.time.map((date, i) => ({
      key: date,
      label: formatWallDate(date, { weekday: "short", day: "2-digit" }),
      fullLabel: formatWallDate(date, { weekday: "long", day: "numeric", month: "long" }),
      rain: daily.precipitation_sum[i] ?? null,
    }))
  }, [daily])

  const hourlyRows: HourlyRow[] = useMemo(() => {
    if (!hourly) return []
    const rows: HourlyRow[] = []
    for (let i = 0; i < Math.min(48, hourly.time.length); i++) {
      rows.push({
        key: hourly.time[i],
        time: formatWallTime(hourly.time[i]),
        date: formatWallDate(hourly.time[i], { weekday: "short", day: "2-digit", month: "short" }),
        label: getWeatherLabel(hourly.weather_code?.[i]),
        temp: hourly.temperature_2m[i] ?? null,
        rain: hourly.precipitation[i] ?? null,
        wind: hourly.wind_speed_10m[i] ?? null,
        dir: windDirectionLabel(hourly.wind_direction_10m?.[i]),
        humidity: hourly.relative_humidity_2m[i] ?? null,
      })
    }
    return rows
  }, [hourly])

  if (!daily || !hourly) {
    return (
      <div>
        <ViewHeader title="Prévisions" />
        <p className="text-xs text-muted-foreground">Prévisions indisponibles pour cette localisation.</p>
      </div>
    )
  }

  return (
    <div>
      <ViewHeader
        title="Prévisions"
        description="Prévisions issues de la sélection automatique best_match d'Open-Meteo (combinaison DWD ICON, NOAA GFS, ECMWF IFS et modèles régionaux), reproduites telles quelles sur 10 jours. L'application ne calcule aucune probabilité ni bande d'incertitude."
        meta={
          <>
            <Tag tone="violet">Source : Open-Meteo · best_match · {daily.time.length} jours</Tag>
            {onOpenModels ? (
              <button
                type="button"
                onClick={onOpenModels}
                className="inline-flex h-7 items-center rounded-md border border-border px-2.5 text-[11px] font-medium text-cyan-300 transition-colors hover:bg-accent/60 hover:text-cyan-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Comparer les modèles
              </button>
            ) : null}
          </>
        }
      />

      <div className="mb-4 grid gap-3 md:grid-cols-3">
        <div className="rounded-lg border border-border bg-card px-4 py-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              Observations historiques
            </span>
            <Tag tone="info">Historique</Tag>
          </div>
          <p className="mt-1.5 text-sm font-medium text-foreground">
            {lastHistoricalDate ? `Jusqu'au ${formatWallDate(lastHistoricalDate, { day: "2-digit", month: "long", year: "numeric" })}` : "—"}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Archive Open-Meteo (réanalyse ERA5 / ERA5-Land)
          </p>
        </div>
        <div className="rounded-lg border border-border bg-card px-4 py-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              Conditions actuelles
            </span>
            <Tag tone="ok">Actuel</Tag>
          </div>
          <p className="mt-1.5 text-sm font-medium text-foreground">
            {current
              ? `${formatValue(current.temperature_2m, 1)} °C · ${getWeatherLabel(current.weather_code)}`
              : "—"}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            {current?.time
              ? `Open-Meteo Forecast · ${formatWallDate(current.time, { weekday: "short", day: "2-digit", month: "short" })} ${formatWallTime(current.time)}`
              : "Non disponible"}
          </p>
        </div>
        <div className="rounded-lg border border-border bg-card px-4 py-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              Prévisions API
            </span>
            <Tag tone="violet">Prévision</Tag>
          </div>
          <p className="mt-1.5 text-sm font-medium text-foreground">
            {formatWallDate(daily.time[0], { day: "2-digit", month: "long" })} →{" "}
            {formatWallDate(daily.time[daily.time.length - 1], { day: "2-digit", month: "long" })}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Open-Meteo Forecast · best_match · {daily.time.length} jours · {hourlyRows.length} premières heures détaillées
          </p>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Panel>
          <PanelHeader
            title="Températures prévues (°C)"
            subtitle="Enveloppe quotidienne minimale et maximale — deux séries de la même variable."
          />
          <div className="px-4 py-3">
            <ForecastTemperatureChart rows={temperatureRows} />
          </div>
        </Panel>
        <Panel>
          <PanelHeader
            title="Précipitations prévues (mm / jour)"
            subtitle="Cumul quotidien prévu par Open-Meteo."
          />
          <div className="px-4 py-3">
            <ForecastRainChart rows={rainRows} />
          </div>
        </Panel>
      </div>

      <Panel className="mt-4">
        <PanelHeader
          title="Prévisions quotidiennes — 10 jours"
          subtitle="Valeurs issues du bloc « daily » d'Open-Meteo. Les cellules sans donnée affichent « — »."
        />
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-border text-[10px] uppercase tracking-wider text-muted-foreground">
                <th scope="col" className="px-4 py-2 font-medium">Date</th>
                <th scope="col" className="px-4 py-2 font-medium">Condition</th>
                <th scope="col" className="px-4 py-2 text-right font-medium">T min (°C)</th>
                <th scope="col" className="px-4 py-2 text-right font-medium">T max (°C)</th>
                <th scope="col" className="px-4 py-2 text-right font-medium">Pluie (mm)</th>
                <th scope="col" className="px-4 py-2 text-right font-medium">Vent max (km/h)</th>
                <th scope="col" className="px-4 py-2 text-right font-medium">Humidité (%)</th>
                <th scope="col" className="px-4 py-2 text-right font-medium">UV max</th>
              </tr>
            </thead>
            <tbody>
              {daily.time.map((date, i) => (
                <tr key={date} className="border-b border-border/40 last:border-0 hover:bg-accent/30">
                  <td className="whitespace-nowrap px-4 py-2 font-mono text-foreground">
                    {formatWallDate(date, { weekday: "short", day: "2-digit", month: "short" })}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2 text-muted-foreground">
                    {getWeatherLabel(daily.weathercode?.[i])}
                  </td>
                  <td className="px-4 py-2 text-right font-mono text-foreground">
                    {formatValue(daily.temperature_2m_min[i], 1)}
                  </td>
                  <td className="px-4 py-2 text-right font-mono text-foreground">
                    {formatValue(daily.temperature_2m_max[i], 1)}
                  </td>
                  <td className="px-4 py-2 text-right font-mono text-foreground">
                    {formatValue(daily.precipitation_sum[i], 1)}
                  </td>
                  <td className="px-4 py-2 text-right font-mono text-foreground">
                    {formatValue(daily.windspeed_10m_max[i], 1)}
                  </td>
                  <td className="px-4 py-2 text-right font-mono text-foreground">
                    {formatValue(daily.relative_humidity_2m_mean?.[i], 0)}
                  </td>
                  <td className="px-4 py-2 text-right font-mono text-foreground">
                    {formatValue(daily.uv_index_max?.[i], 1)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel className="mt-4">
        <PanelHeader
          title="Prévisions horaires — 48 premières heures"
          subtitle="Heures locales à la ville, telles que fournies par l'API (timezone=auto)."
        />
        <div className="max-h-[420px] overflow-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="sticky top-0 z-10 bg-card">
              <tr className="border-b border-border text-[10px] uppercase tracking-wider text-muted-foreground">
                <th scope="col" className="px-4 py-2 font-medium">Heure</th>
                <th scope="col" className="px-4 py-2 font-medium">Condition</th>
                <th scope="col" className="px-4 py-2 text-right font-medium">Temp. (°C)</th>
                <th scope="col" className="px-4 py-2 text-right font-medium">Pluie (mm)</th>
                <th scope="col" className="px-4 py-2 text-right font-medium">Vent (km/h)</th>
                <th scope="col" className="px-4 py-2 font-medium">Direction</th>
                <th scope="col" className="px-4 py-2 text-right font-medium">Humidité (%)</th>
              </tr>
            </thead>
            <tbody>
              {hourlyRows.map((row) => (
                <tr key={row.key} className="border-b border-border/40 last:border-0 hover:bg-accent/30">
                  <td className="whitespace-nowrap px-4 py-1.5 font-mono text-foreground">
                    <span>{row.time}</span>
                    <span className="ml-2 text-[10px] text-muted-foreground">{row.date}</span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-1.5 text-muted-foreground">{row.label}</td>
                  <td className="px-4 py-1.5 text-right font-mono text-foreground">
                    {formatValue(row.temp, 1)}
                  </td>
                  <td className="px-4 py-1.5 text-right font-mono text-foreground">
                    {formatValue(row.rain, 1)}
                  </td>
                  <td className="px-4 py-1.5 text-right font-mono text-foreground">
                    {formatValue(row.wind, 1)}
                  </td>
                  <td className="px-4 py-1.5 text-muted-foreground">{row.dir}</td>
                  <td className="px-4 py-1.5 text-right font-mono text-foreground">
                    {formatValue(row.humidity, 0)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  )
}
