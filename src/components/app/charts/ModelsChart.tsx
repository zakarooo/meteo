"use client"

import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import type { WeatherModelInfo } from "@/lib/providers/open-meteo-models"
import { formatWallDate, splitWallClock } from "@/lib/dates"
import { formatValue } from "@/lib/analysis"

export interface ModelChartRow {
  key: string
  [modelId: string]: string | number | null
}

interface TooltipProps {
  active?: boolean
  payload?: Array<{ payload?: ModelChartRow }>
  models: WeatherModelInfo[]
  unit: string
  decimals: number
  variableLabel: string
}

function rowLabel(key: string): string {
  const { time } = splitWallClock(key)
  const date = formatWallDate(key, { weekday: "short", day: "2-digit", month: "short" })
  return time ? `${date} · ${time}` : date
}

function ModelsTooltip({ active, payload, models, unit, decimals, variableLabel }: TooltipProps) {
  if (!active || !payload?.length) return null
  const row = payload[0]?.payload
  if (!row) return null

  const values: Array<{ model: WeatherModelInfo; value: number | null }> = models.map((model) => {
    const raw = row[model.id]
    return { model, value: typeof raw === "number" && Number.isFinite(raw) ? raw : null }
  })
  const available = values.map((v) => v.value).filter((v): v is number => v != null)
  const spread =
    available.length >= 2 ? Math.max(...available) - Math.min(...available) : null

  return (
    <div className="min-w-[230px] rounded-md border border-border bg-popover px-3 py-2 text-[11px] shadow-xl">
      <div className="mb-1.5 font-medium text-foreground">{rowLabel(String(row.key))}</div>
      <div className="space-y-1">
        {values.map(({ model, value }) => (
          <div key={model.id} className="flex items-center justify-between gap-5">
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <span
                className="inline-block h-0.5 w-3 rounded"
                style={{ backgroundColor: model.color }}
              />
              {model.label}
            </span>
            <span className="font-mono text-foreground">
              {value != null ? `${value.toFixed(decimals)} ${unit}` : "—"}
            </span>
          </div>
        ))}
      </div>
      {spread != null ? (
        <div className="mt-1.5 border-t border-border/70 pt-1.5 text-[10px] text-muted-foreground">
          Écart inter-modèles ({variableLabel.toLowerCase()}) :{" "}
          <span className="font-mono text-foreground">
            {spread.toFixed(decimals)} {unit}
          </span>
        </div>
      ) : null}
    </div>
  )
}

export interface ModelsChartProps {
  rows: ModelChartRow[]
  models: WeatherModelInfo[]
  unit: string
  decimals: number
  variableLabel: string
  ariaLabel: string
  mode: "hourly" | "daily"
  height?: number
  domain?: [number | "auto", number | "auto"]
}

/**
 * Graphique multi-modèles : une ligne par modèle Open-Meteo, même variable,
 * même unité, heures locales. Les valeurs manquantes ne sont pas interpolées.
 */
export function ModelsChart({
  rows,
  models,
  unit,
  decimals,
  variableLabel,
  ariaLabel,
  mode,
  height = 280,
  domain = ["auto", "auto"],
}: ModelsChartProps) {
  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
        {models.map((model) => (
          <span key={model.id} className="flex items-center gap-1.5">
            <span
              className="inline-block h-0.5 w-4 rounded"
              style={{ backgroundColor: model.color }}
            />
            {model.label}
          </span>
        ))}
      </div>

      <div role="img" aria-label={ariaLabel}>
        <ResponsiveContainer width="100%" height={height}>
          <LineChart data={rows} margin={{ top: 6, right: 10, left: -6, bottom: 0 }}>
            <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="key"
              tickLine={false}
              axisLine={{ stroke: "var(--border)" }}
              minTickGap={36}
              tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
              tickFormatter={(key: string) =>
                mode === "hourly"
                  ? `${key.slice(8, 10)}/${key.slice(5, 7)} ${key.slice(11, 13)}h`
                  : formatWallDate(key, { day: "2-digit", month: "2-digit" })
              }
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              width={52}
              domain={domain}
              tickCount={5}
              tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
            />
            <Tooltip
              cursor={{ stroke: "var(--border)", strokeDasharray: "3 3" }}
              content={
                <ModelsTooltip
                  models={models}
                  unit={unit}
                  decimals={decimals}
                  variableLabel={variableLabel}
                />
              }
            />
            {models.map((model) => (
              <Line
                key={model.id}
                type="monotone"
                dataKey={model.id}
                stroke={model.color}
                strokeWidth={2}
                dot={mode === "daily" ? { r: 2.5, strokeWidth: 0, fill: model.color } : false}
                activeDot={{ r: 4, strokeWidth: 0, fill: model.color }}
                connectNulls={false}
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

export function formatSpreadValue(value: number | null, unit: string, decimals = 1): string {
  return value == null ? "—" : `${formatValue(value, decimals)} ${unit}`
}
