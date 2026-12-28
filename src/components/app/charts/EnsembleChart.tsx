"use client"

import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import type { EnsembleRow } from "@/lib/providers/types"
import { formatValue } from "@/lib/analysis"
import { formatWallDate, formatWallTime } from "@/lib/dates"

interface BandRow {
  key: string
  p10: number | null
  spread: number | null
  p50: number | null
  p90: number | null
  count: number
}

function fullLabel(key: string): string {
  return `${formatWallDate(key, { weekday: "short", day: "2-digit", month: "short" })} · ${formatWallTime(key)}`
}

function EnsembleTooltip({ active, payload }: { active?: boolean; payload?: Array<{ payload?: BandRow }> }) {
  if (!active || !payload?.length) return null
  const row = payload[0]?.payload
  if (!row) return null
  return (
    <div className="min-w-[200px] rounded-md border border-border bg-popover px-3 py-2 text-[11px] shadow-xl">
      <div className="mb-1 font-medium text-foreground">{fullLabel(row.key)}</div>
      {row.p50 != null && row.p10 != null && row.p90 != null ? (
        <>
          <div className="flex items-center justify-between gap-6">
            <span className="text-muted-foreground">Médiane p50</span>
            <span className="font-mono text-foreground">{formatValue(row.p50, 1)} °C</span>
          </div>
          <div className="mt-1 flex items-center justify-between gap-6">
            <span className="text-muted-foreground">p10 – p90</span>
            <span className="font-mono text-foreground">
              {formatValue(row.p10, 1)} – {formatValue(row.p90, 1)} °C
            </span>
          </div>
          <div className="mt-1 text-[10px] text-muted-foreground">
            {row.count} membres valides · quantiles empiriques des membres ECMWF IFS (Open-Meteo)
          </div>
        </>
      ) : (
        <div className="text-muted-foreground">Moins de 5 membres valides : quantiles non publiés.</div>
      )}
    </div>
  )
}

/**
 * Diagramme de dispersion des membres d'ensemble : bande p10–p90 et médiane p50.
 * Les membres sont fournis par Open-Meteo ; les quantiles sont empiriques.
 */
export function EnsembleChart({ rows, height = 240 }: { rows: EnsembleRow[]; height?: number }) {
  const data: BandRow[] = rows.map((row) => ({
    key: row.time,
    p10: row.p10,
    spread: row.p10 != null && row.p90 != null ? Math.round((row.p90 - row.p10) * 100) / 100 : null,
    p50: row.p50,
    p90: row.p90,
    count: row.count,
  }))

  return (
    <div role="img" aria-label="Dispersion des membres d'ensemble ECMWF IFS pour la température à 2 m : bande p10 à p90 et médiane p50 sur 4 jours">
      <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2 w-3 rounded-sm bg-violet-400/50" /> p10 – p90 (membres)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block w-4 border-t-2 border-cyan-400" /> Médiane p50
        </span>
        <span className="ml-auto font-mono uppercase tracking-wider text-violet-300">
          Membres ECMWF IFS · Open-Meteo
        </span>
      </div>
      <ResponsiveContainer width="100%" height={height}>
        <ComposedChart data={data} margin={{ top: 6, right: 10, left: -6, bottom: 0 }}>
          <defs>
            <linearGradient id="ensembleBand" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#a78bfa" stopOpacity={0.38} />
              <stop offset="100%" stopColor="#a78bfa" stopOpacity={0.14} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="key"
            tickLine={false}
            axisLine={{ stroke: "var(--border)" }}
            minTickGap={36}
            tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
            tickFormatter={(key: string) => `${key.slice(8, 10)}/${key.slice(5, 7)} ${key.slice(11, 13)}h`}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            width={48}
            domain={["auto", "auto"]}
            tickCount={5}
            tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
          />
          <Tooltip cursor={{ stroke: "var(--border)", strokeDasharray: "3 3" }} content={<EnsembleTooltip />} />
          <Area type="monotone" dataKey="p10" stackId="band" stroke="none" fill="transparent" connectNulls={false} isAnimationActive={false} />
          <Area
            type="monotone"
            dataKey="spread"
            stackId="band"
            stroke="none"
            fill="url(#ensembleBand)"
            connectNulls={false}
            isAnimationActive={false}
          />
          <Line
            type="monotone"
            dataKey="p50"
            stroke="#22d3ee"
            strokeWidth={2}
            dot={false}
            connectNulls={false}
            isAnimationActive={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}
