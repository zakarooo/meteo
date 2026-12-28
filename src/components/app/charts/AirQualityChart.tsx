"use client"

import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import type { AirQualityHourly } from "@/lib/providers/types"
import { europeanAqiBand } from "@/lib/providers/air-quality-scale"
import { formatValue } from "@/lib/analysis"
import { formatWallDate, formatWallTime } from "@/lib/dates"

function fullLabel(key: string): string {
  return `${formatWallDate(key, { weekday: "short", day: "2-digit", month: "short" })} · ${formatWallTime(key)}`
}

function tickLabel(key: string): string {
  return `${key.slice(8, 10)}/${key.slice(5, 7)} ${key.slice(11, 13)}h`
}

interface AqiRow {
  key: string
  aqi: number | null
}

function AqiTooltip({ active, payload }: { active?: boolean; payload?: Array<{ payload?: AqiRow }> }) {
  if (!active || !payload?.length) return null
  const row = payload[0]?.payload
  if (!row) return null
  const band = europeanAqiBand(row.aqi)
  return (
    <div className="rounded-md border border-border bg-popover px-3 py-2 text-[11px] shadow-xl">
      <div className="mb-1 font-medium text-foreground">{fullLabel(row.key)}</div>
      <div className="flex items-center justify-between gap-6">
        <span className="text-muted-foreground">AQI européen</span>
        <span className="font-mono text-foreground">
          {row.aqi != null ? `${formatValue(row.aqi, 0)} (${band.label})` : "—"}
        </span>
      </div>
      <div className="mt-1 text-[10px] text-muted-foreground">
        Indice EAQI fourni par Open-Meteo (CAMS)
      </div>
    </div>
  )
}

/** Graphique de l'indice européen de qualité de l'air (EAQI) sur 4 jours. */
export function AqiChart({ hourly }: { hourly: AirQualityHourly }) {
  const rows: AqiRow[] = hourly.time.map((key, i) => ({ key, aqi: hourly.european_aqi[i] ?? null }))
  return (
    <div role="img" aria-label="Prévision horaire de l'indice européen de qualité de l'air (EAQI) sur 4 jours">
      <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="inline-block w-4 border-t-2 border-cyan-400" /> AQI européen (EAQI, sans unité)
        </span>
        <span className="ml-auto font-mono uppercase tracking-wider text-violet-300">
          Prévision API · CAMS / Open-Meteo
        </span>
      </div>
      <ResponsiveContainer width="100%" height={220}>
        <AreaChart data={rows} margin={{ top: 6, right: 10, left: -8, bottom: 0 }}>
          <defs>
            <linearGradient id="aqiFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#22d3ee" stopOpacity={0.35} />
              <stop offset="100%" stopColor="#22d3ee" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="key"
            tickLine={false}
            axisLine={{ stroke: "var(--border)" }}
            minTickGap={36}
            tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
            tickFormatter={tickLabel}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            width={44}
            domain={[0, "auto"]}
            tickCount={5}
            tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
          />
          <Tooltip cursor={{ stroke: "var(--border)", strokeDasharray: "3 3" }} content={<AqiTooltip />} />
          <Area
            type="monotone"
            dataKey="aqi"
            stroke="#22d3ee"
            strokeWidth={2}
            fill="url(#aqiFill)"
            connectNulls={false}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}

interface ParticleRow {
  key: string
  pm25: number | null
  pm10: number | null
}

function ParticleTooltip({
  active,
  payload,
}: {
  active?: boolean
  payload?: Array<{ payload?: ParticleRow }>
}) {
  if (!active || !payload?.length) return null
  const row = payload[0]?.payload
  if (!row) return null
  return (
    <div className="min-w-[180px] rounded-md border border-border bg-popover px-3 py-2 text-[11px] shadow-xl">
      <div className="mb-1 font-medium text-foreground">{fullLabel(row.key)}</div>
      <div className="flex items-center justify-between gap-6">
        <span className="flex items-center gap-1.5 text-muted-foreground">
          <span className="inline-block h-0.5 w-3 rounded bg-amber-400" /> PM2.5
        </span>
        <span className="font-mono text-foreground">
          {row.pm25 != null ? `${formatValue(row.pm25, 1)} µg/m³` : "—"}
        </span>
      </div>
      <div className="mt-1 flex items-center justify-between gap-6">
        <span className="flex items-center gap-1.5 text-muted-foreground">
          <span className="inline-block h-0.5 w-3 rounded bg-violet-400" /> PM10
        </span>
        <span className="font-mono text-foreground">
          {row.pm10 != null ? `${formatValue(row.pm10, 1)} µg/m³` : "—"}
        </span>
      </div>
      <div className="mt-1 text-[10px] text-muted-foreground">Particules · prévision CAMS / Open-Meteo</div>
    </div>
  )
}

/** Graphique des particules PM2.5 et PM10 (même famille, même unité µg/m³). */
export function ParticulatesChart({ hourly }: { hourly: AirQualityHourly }) {
  const rows: ParticleRow[] = hourly.time.map((key, i) => ({
    key,
    pm25: hourly.pm2_5[i] ?? null,
    pm10: hourly.pm10[i] ?? null,
  }))
  return (
    <div role="img" aria-label="Prévision horaire des particules PM2.5 et PM10 en microgrammes par mètre cube sur 4 jours">
      <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="inline-block w-4 border-t-2 border-amber-400" /> PM2.5 (µg/m³)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block w-4 border-t-2 border-violet-400" /> PM10 (µg/m³)
        </span>
        <span className="ml-auto font-mono uppercase tracking-wider text-violet-300">
          Prévision API · CAMS / Open-Meteo
        </span>
      </div>
      <ResponsiveContainer width="100%" height={220}>
        <LineChart data={rows} margin={{ top: 6, right: 10, left: -8, bottom: 0 }}>
          <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="key"
            tickLine={false}
            axisLine={{ stroke: "var(--border)" }}
            minTickGap={36}
            tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
            tickFormatter={tickLabel}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            width={44}
            domain={[0, "auto"]}
            tickCount={5}
            tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
          />
          <Tooltip cursor={{ stroke: "var(--border)", strokeDasharray: "3 3" }} content={<ParticleTooltip />} />
          <Line
            type="monotone"
            dataKey="pm25"
            stroke="#fbbf24"
            strokeWidth={2}
            dot={false}
            connectNulls={false}
            isAnimationActive={false}
          />
          <Line
            type="monotone"
            dataKey="pm10"
            stroke="#a78bfa"
            strokeWidth={2}
            dot={false}
            connectNulls={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

/** Tableau accessible des données horaires de qualité de l'air. */
export function AirQualityTable({ hourly }: { hourly: AirQualityHourly }) {
  return (
    <details className="mt-3 rounded-md border border-border/60 bg-background/40 px-3 py-2 text-[11px]">
      <summary className="cursor-pointer select-none font-medium text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        Afficher les données horaires ({hourly.time.length} points)
      </summary>
      <div className="mt-2 max-h-56 overflow-y-auto">
        <table className="w-full border-collapse text-left text-[11px]">
          <thead className="sticky top-0 bg-card text-[10px] uppercase tracking-wider text-muted-foreground">
            <tr className="border-b border-border">
              <th scope="col" className="py-1.5 pr-3 font-medium">Période</th>
              <th scope="col" className="py-1.5 pr-3 text-right font-medium">AQI europ. (EAQI)</th>
              <th scope="col" className="py-1.5 pr-3 text-right font-medium">US AQI</th>
              <th scope="col" className="py-1.5 pr-3 text-right font-medium">PM2.5 (µg/m³)</th>
              <th scope="col" className="py-1.5 text-right font-medium">PM10 (µg/m³)</th>
            </tr>
          </thead>
          <tbody>
            {hourly.time.map((t, i) => (
              <tr key={t} className="border-b border-border/40">
                <td className="py-1 pr-3 text-muted-foreground">{fullLabel(t)}</td>
                <td className="py-1 pr-3 text-right font-mono text-foreground">
                  {hourly.european_aqi[i] != null ? formatValue(hourly.european_aqi[i], 0) : "—"}
                </td>
                <td className="py-1 pr-3 text-right font-mono text-foreground">
                  {hourly.us_aqi[i] != null ? formatValue(hourly.us_aqi[i], 0) : "—"}
                </td>
                <td className="py-1 pr-3 text-right font-mono text-foreground">
                  {hourly.pm2_5[i] != null ? formatValue(hourly.pm2_5[i], 1) : "—"}
                </td>
                <td className="py-1 text-right font-mono text-foreground">
                  {hourly.pm10[i] != null ? formatValue(hourly.pm10[i], 1) : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  )
}
