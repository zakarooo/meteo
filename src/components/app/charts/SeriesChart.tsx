"use client"

import { useMemo } from "react"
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
import { CHART_COLORS, formatValue, type SeriesRow } from "@/lib/analysis"

interface TooltipProps {
  active?: boolean
  payload?: Array<{ payload?: SeriesRow }>
  unit: string
  decimals: number
  showCompare: boolean
  showTrend: boolean
  showMa: boolean
}

function TooltipRow({
  label,
  value,
  className,
}: {
  label: string
  value: string
  className: string
}) {
  return (
    <div className="flex items-center justify-between gap-6">
      <span className="flex items-center gap-1.5 text-muted-foreground">
        <span className={`h-0.5 w-3 rounded ${className}`} />
        {label}
      </span>
      <span className="font-mono text-foreground">{value}</span>
    </div>
  )
}

function SeriesTooltip({
  active,
  payload,
  unit,
  decimals,
  showCompare,
  showTrend,
  showMa,
}: TooltipProps) {
  if (!active || !payload?.length) return null
  const row = payload[0]?.payload
  if (!row) return null
  const suffix = unit ? ` ${unit}` : ""
  return (
    <div className="min-w-[190px] rounded-md border border-border bg-popover px-3 py-2 text-[11px] shadow-xl">
      <div className="mb-1.5 font-medium text-foreground">{row.fullLabel}</div>
      <div className="space-y-1">
        {!row.isForecast && row.hist != null ? (
          <TooltipRow label="Historique" value={`${row.hist.toFixed(decimals)}${suffix}`} className="bg-cyan-400" />
        ) : null}
        {row.isForecast && row.value != null ? (
          <TooltipRow label="Prévision API" value={`${row.value.toFixed(decimals)}${suffix}`} className="bg-violet-400" />
        ) : null}
        {row.isForecast && row.value == null ? (
          <div className="text-muted-foreground">Valeur non disponible</div>
        ) : null}
        {showCompare && row.compare != null ? (
          <TooltipRow label="Période précédente" value={`${row.compare.toFixed(decimals)}${suffix}`} className="bg-slate-500" />
        ) : null}
        {showTrend && row.trend != null ? (
          <TooltipRow label="Tendance linéaire" value={`${row.trend.toFixed(decimals)}${suffix}`} className="bg-pink-400" />
        ) : null}
        {showMa && row.ma != null ? (
          <TooltipRow label="Moyenne mobile" value={`${row.ma.toFixed(decimals)}${suffix}`} className="bg-emerald-400" />
        ) : null}
      </div>
    </div>
  )
}

export interface SeriesChartProps {
  rows: SeriesRow[]
  unit: string
  color: string
  kind?: "line" | "bar"
  height?: number
  decimals?: number
  domain?: [number | "auto", number | "auto"]
  showForecast?: boolean
  showCompare?: boolean
  showTrend?: boolean
  showMa?: boolean
  ariaLabel: string
  tableLabel: string
  tableOpen?: boolean
}

export function SeriesChart({
  rows,
  unit,
  color,
  kind = "line",
  height = 220,
  decimals = 1,
  domain = ["auto", "auto"],
  showForecast = false,
  showCompare = false,
  showTrend = false,
  showMa = false,
  ariaLabel,
  tableLabel,
  tableOpen = false,
}: SeriesChartProps) {
  const labelByKey = useMemo(
    () => new Map(rows.map((r) => [r.key, r.label])),
    [rows],
  )
  const hasForecast = showForecast && rows.some((r) => r.forecast != null)
  const hasCompare = showCompare && rows.some((r) => r.compare != null)
  const multiYear = rows.length > 366
  const suffix = unit ? ` ${unit}` : ""

  const legend: Array<{ label: string; swatch: string; dashed?: boolean }> = [
    { label: "Historique", swatch: color },
    ...(hasForecast ? [{ label: "Prévision API", swatch: CHART_COLORS.forecast, dashed: true }] : []),
    ...(hasCompare ? [{ label: "Période précédente", swatch: CHART_COLORS.compare, dashed: true }] : []),
    ...(showTrend ? [{ label: "Tendance linéaire", swatch: CHART_COLORS.trend, dashed: true }] : []),
    ...(showMa ? [{ label: "Moyenne mobile", swatch: CHART_COLORS.movingAvg, dashed: true }] : []),
  ]

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] text-muted-foreground">
        {legend.map((item) => (
          <span key={item.label} className="flex items-center gap-1.5">
            <span
              className="inline-block w-4 border-t-2"
              style={{
                borderColor: item.swatch,
                borderTopStyle: item.dashed ? "dashed" : "solid",
              }}
            />
            {item.label}
          </span>
        ))}
      </div>

      <div role="img" aria-label={ariaLabel}>
        <ResponsiveContainer width="100%" height={height}>
          <ComposedChart data={rows} margin={{ top: 6, right: 8, left: -6, bottom: 0 }}>
            <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="key"
              tickLine={false}
              axisLine={{ stroke: "var(--border)" }}
              minTickGap={28}
              tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
              tickFormatter={(key: string) => {
                if (multiYear) return key.slice(2, 7)
                if (key.length > 10) return key.slice(11, 16)
                return labelByKey.get(key) ?? key
              }}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              width={52}
              domain={domain}
              tickCount={5}
              tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
              tickFormatter={(v: number) => `${v}${unit === "%" ? "%" : ""}`}
              label={undefined}
            />
            <Tooltip
              cursor={{ stroke: "var(--border)", strokeDasharray: "3 3" }}
              content={
                <SeriesTooltip
                  unit={unit}
                  decimals={decimals}
                  showCompare={hasCompare}
                  showTrend={showTrend}
                  showMa={showMa}
                />
              }
            />

            {hasCompare ? (
              <Line
                type="monotone"
                dataKey="compare"
                stroke={CHART_COLORS.compare}
                strokeWidth={1.5}
                strokeDasharray="3 3"
                dot={false}
                connectNulls
                isAnimationActive={false}
              />
            ) : null}

            {hasForecast ? (
              <Line
                type="monotone"
                dataKey="forecast"
                stroke={CHART_COLORS.forecast}
                strokeWidth={2}
                strokeDasharray="6 4"
                dot={false}
                connectNulls={false}
                isAnimationActive={false}
              />
            ) : null}

            {kind === "bar" ? (
              <>
                <Bar dataKey="hist" stackId="value" fill={color} maxBarSize={20} radius={[2, 2, 0, 0]} isAnimationActive={false} />
                {hasForecast ? (
                  <Bar dataKey="forecast" stackId="value" fill={CHART_COLORS.forecast} maxBarSize={20} radius={[2, 2, 0, 0]} isAnimationActive={false} />
                ) : null}
              </>
            ) : (
              <Line
                type="monotone"
                dataKey="hist"
                stroke={color}
                strokeWidth={2}
                dot={rows.length <= 31 ? { r: 2, strokeWidth: 0, fill: color } : false}
                activeDot={{ r: 4, strokeWidth: 0, fill: color }}
                connectNulls
                isAnimationActive={false}
              />
            )}

            {showTrend ? (
              <Line
                type="monotone"
                dataKey="trend"
                stroke={CHART_COLORS.trend}
                strokeWidth={1.5}
                strokeDasharray="2 3"
                dot={false}
                connectNulls
                isAnimationActive={false}
              />
            ) : null}
            {showMa ? (
              <Line
                type="monotone"
                dataKey="ma"
                stroke={CHART_COLORS.movingAvg}
                strokeWidth={1.5}
                dot={false}
                connectNulls
                isAnimationActive={false}
              />
            ) : null}
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      <details
        className="mt-2 rounded-md border border-border/60 bg-background/40 px-3 py-2 text-[11px]"
        open={tableOpen}
      >
        <summary className="cursor-pointer select-none font-medium text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          {tableLabel} ({rows.length} points)
        </summary>
        <div className="mt-2 max-h-56 overflow-y-auto">
          <table className="w-full border-collapse text-left text-[11px]">
            <thead className="sticky top-0 bg-card text-[10px] uppercase tracking-wider text-muted-foreground">
              <tr className="border-b border-border">
                <th scope="col" className="py-1.5 pr-3 font-medium">Période</th>
                <th scope="col" className="py-1.5 pr-3 font-medium">Source</th>
                <th scope="col" className="py-1.5 pr-3 text-right font-medium">Valeur</th>
                {hasCompare ? (
                  <th scope="col" className="py-1.5 text-right font-medium">Période précédente</th>
                ) : null}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.key} className="border-b border-border/40">
                  <td className="py-1 pr-3 text-muted-foreground">{row.fullLabel}</td>
                  <td className="py-1 pr-3 text-muted-foreground">
                    {row.isForecast ? "Prévision" : "Historique"}
                  </td>
                  <td className="py-1 pr-3 text-right font-mono text-foreground">
                    {row.value != null ? `${formatValue(row.value, decimals)}${suffix}` : "—"}
                  </td>
                  {hasCompare ? (
                    <td className="py-1 text-right font-mono text-muted-foreground">
                      {row.compare != null ? `${formatValue(row.compare, decimals)}${suffix}` : "—"}
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  )
}
