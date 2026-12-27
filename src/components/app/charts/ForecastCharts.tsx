"use client"

import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { formatValue } from "@/lib/analysis"

export interface ForecastTemperatureRow {
  key: string
  label: string
  fullLabel: string
  tmin: number | null
  tmax: number | null
}

interface TempTooltipProps {
  active?: boolean
  payload?: Array<{ payload?: ForecastTemperatureRow }>
}

function TempTooltip({ active, payload }: TempTooltipProps) {
  if (!active || !payload?.length) return null
  const row = payload[0]?.payload
  if (!row) return null
  return (
    <div className="min-w-[170px] rounded-md border border-border bg-popover px-3 py-2 text-[11px] shadow-xl">
      <div className="mb-1.5 font-medium text-foreground">{row.fullLabel}</div>
      <div className="flex items-center justify-between gap-6">
        <span className="flex items-center gap-1.5 text-muted-foreground">
          <span className="h-0.5 w-3 rounded bg-cyan-400" /> Max
        </span>
        <span className="font-mono text-foreground">
          {row.tmax != null ? `${formatValue(row.tmax, 1)} °C` : "—"}
        </span>
      </div>
      <div className="mt-1 flex items-center justify-between gap-6">
        <span className="flex items-center gap-1.5 text-muted-foreground">
          <span className="h-0.5 w-3 rounded bg-blue-500" /> Min
        </span>
        <span className="font-mono text-foreground">
          {row.tmin != null ? `${formatValue(row.tmin, 1)} °C` : "—"}
        </span>
      </div>
      <div className="mt-1 text-[10px] text-violet-300">Prévision API Open-Meteo</div>
    </div>
  )
}

export function ForecastTemperatureChart({
  rows,
  height = 220,
}: {
  rows: ForecastTemperatureRow[]
  height?: number
}) {
  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="inline-block w-4 border-t-2 border-cyan-400" /> Température maximale (°C)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block w-4 border-t-2 border-blue-500" /> Température minimale (°C)
        </span>
        <span className="ml-auto font-mono uppercase tracking-wider text-violet-300">Prévision API</span>
      </div>
      <div role="img" aria-label="Prévisions quotidiennes de température minimale et maximale sur 10 jours">
        <ResponsiveContainer width="100%" height={height}>
          <ComposedChart data={rows} margin={{ top: 6, right: 8, left: -6, bottom: 0 }}>
            <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={{ stroke: "var(--border)" }}
              tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
              minTickGap={8}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              width={48}
              domain={["auto", "auto"]}
              tickCount={5}
              tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
            />
            <Tooltip cursor={{ stroke: "var(--border)", strokeDasharray: "3 3" }} content={<TempTooltip />} />
            <Line
              type="monotone"
              dataKey="tmax"
              stroke="#22d3ee"
              strokeWidth={2}
              dot={{ r: 2.5, strokeWidth: 0, fill: "#22d3ee" }}
              activeDot={{ r: 4, strokeWidth: 0 }}
              connectNulls
              isAnimationActive={false}
            />
            <Line
              type="monotone"
              dataKey="tmin"
              stroke="#3b82f6"
              strokeWidth={2}
              dot={{ r: 2.5, strokeWidth: 0, fill: "#3b82f6" }}
              activeDot={{ r: 4, strokeWidth: 0 }}
              connectNulls
              isAnimationActive={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

export interface ForecastRainRow {
  key: string
  label: string
  fullLabel: string
  rain: number | null
}

interface RainTooltipProps {
  active?: boolean
  payload?: Array<{ payload?: ForecastRainRow }>
}

function RainTooltip({ active, payload }: RainTooltipProps) {
  if (!active || !payload?.length) return null
  const row = payload[0]?.payload
  if (!row) return null
  return (
    <div className="rounded-md border border-border bg-popover px-3 py-2 text-[11px] shadow-xl">
      <div className="mb-1 font-medium text-foreground">{row.fullLabel}</div>
      <div className="font-mono text-foreground">
        {row.rain != null ? `${formatValue(row.rain, 1)} mm` : "—"}
      </div>
      <div className="mt-1 text-[10px] text-violet-300">Prévision API Open-Meteo</div>
    </div>
  )
}

export function ForecastRainChart({
  rows,
  height = 180,
}: {
  rows: ForecastRainRow[]
  height?: number
}) {
  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2 w-3 rounded-sm bg-blue-500" /> Précipitations prévues (mm / jour)
        </span>
        <span className="ml-auto font-mono uppercase tracking-wider text-violet-300">Prévision API</span>
      </div>
      <div role="img" aria-label="Prévisions quotidiennes de précipitations sur 10 jours">
        <ResponsiveContainer width="100%" height={height}>
          <ComposedChart data={rows} margin={{ top: 6, right: 8, left: -6, bottom: 0 }}>
            <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={{ stroke: "var(--border)" }}
              tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
              minTickGap={8}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              width={48}
              domain={[0, "auto"]}
              tickCount={4}
              tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
            />
            <Tooltip cursor={{ fill: "var(--accent)", opacity: 0.4 }} content={<RainTooltip />} />
            <Bar dataKey="rain" fill="#3b82f6" radius={[2, 2, 0, 0]} maxBarSize={26} isAnimationActive={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
