"use client"

import {
  Area,
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"

import {
  ChartPoint,
  Granularity,
  getWeatherIcon,
  linearRegression,
  movingAverage,
  tempColor,
} from "@/lib/weather"

export interface ChartParams {
  temp: boolean
  rain: boolean
  wind: boolean
  humidity: boolean
}

interface WeatherChartProps {
  points: ChartPoint[]
  granularity: Granularity
  params: ChartParams
  showTrend?: boolean
  showMA?: boolean
}

function rainColor(r: number | null): string {
  if (r == null || r <= 0.1) return "#93c5fd"
  if (r <= 2) return "#3b82f6"
  if (r <= 10) return "#2563eb"
  if (r <= 25) return "#1d4ed8"
  return "#1e3a8a"
}

function FanTooltip({
  active,
  payload,
  granularity,
}: {
  active?: boolean
  payload?: any[]
  granularity: Granularity
}) {
  if (!active || !payload?.length) return null
  const point: ChartPoint = payload[0]?.payload
  if (!point) return null

  return (
    <div className="rounded-xl border border-slate-200/80 bg-white/95 p-3 text-xs shadow-xl backdrop-blur-md dark:border-white/10 dark:bg-slate-900/95">
      <div className="mb-2 flex items-center justify-between gap-3">
        <span className="font-semibold text-slate-900 dark:text-slate-100">
          {point.fullLabel}
        </span>
        {point.isForecast ? (
          <span className="rounded-full bg-indigo-500/15 px-2 py-0.5 font-medium text-indigo-500 dark:text-indigo-300">
            Prévision
          </span>
        ) : (
          <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 font-medium text-emerald-600 dark:text-emerald-300">
            Historique
          </span>
        )}
      </div>

      {point.weathercode != null && (
        <div className="mb-2 flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
          <span>{getWeatherIcon(point.weathercode)}</span>
          <span>{point.isForecast ? "Tendance" : "Observé"}</span>
        </div>
      )}

      <div className="space-y-1.5">
        {point.temp != null && (
          <div className="flex items-center justify-between gap-6">
            <span className="text-slate-500 dark:text-slate-400">Température</span>
            <span className="flex items-center gap-1.5 font-semibold" style={{ color: tempColor(point.temp) }}>
              <span className="inline-block size-2 rounded-full" style={{ background: tempColor(point.temp) }} />
              {point.temp.toFixed(1)}°C
            </span>
          </div>
        )}
        {point.tempMin != null && point.tempMax != null && (
          <div className="flex items-center justify-between gap-6">
            <span className="text-slate-500 dark:text-slate-400">Min / Max</span>
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              {point.tempMin.toFixed(0)}° / {point.tempMax.toFixed(0)}°
            </span>
          </div>
        )}
        {point.bandLow != null && point.bandHigh != null && (
          <div className="flex items-center justify-between gap-6">
            <span className="text-slate-500 dark:text-slate-400">Intervalle de confiance</span>
            <span className="font-mono text-slate-600 dark:text-slate-300">
              [{point.bandLow.toFixed(1)}°, {point.bandHigh.toFixed(1)}°]
            </span>
          </div>
        )}
        {point.rain != null && (
          <div className="flex items-center justify-between gap-6">
            <span className="text-slate-500 dark:text-slate-400">Précipitations</span>
            <span className="font-mono font-semibold text-blue-600 dark:text-blue-300">
              {point.rain.toFixed(1)} mm
            </span>
          </div>
        )}
        {point.wind != null && (
          <div className="flex items-center justify-between gap-6">
            <span className="text-slate-500 dark:text-slate-400">Vent</span>
            <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
              {point.wind.toFixed(0)} km/h
            </span>
          </div>
        )}
        {point.humidity != null && (
          <div className="flex items-center justify-between gap-6">
            <span className="text-slate-500 dark:text-slate-400">Humidité</span>
            <span className="font-mono font-semibold text-cyan-600 dark:text-cyan-300">
              {point.humidity.toFixed(0)}%
            </span>
          </div>
        )}
      </div>
    </div>
  )
}

function ThermalDot(props: any) {
  const { cx, cy, payload } = props
  return (
    <circle
      cx={cx ?? 0}
      cy={cy ?? 0}
      r={3}
      fill={payload?.temp != null ? tempColor(payload.temp) : "var(--muted-foreground)"}
      stroke="var(--card)"
      strokeWidth={1.5}
    />
  )
}

export function WeatherChart({ points, granularity, params, showTrend = true, showMA = true }: WeatherChartProps) {
  const firstForecast = points.find((p) => p.isForecast)
  const showDots = points.length <= 40
  const tickInterval = granularity === "hourly" ? 5 : Math.ceil(points.length / 12)
  const bandLowKey = (d: ChartPoint) => (d.bandLow != null ? d.bandLow : d.bandHigh ?? 0)
  const bandSpanKey = (d: ChartPoint) =>
    d.bandLow != null && d.bandHigh != null ? d.bandHigh - d.bandLow : 0

  const enriched = (() => {
    const temps = points.map((p) => p.temp)
    const validIdx = temps
      .map((t, i) => (t != null && !Number.isNaN(t) ? i : -1))
      .filter((i) => i >= 0)
    const reg = linearRegression(validIdx.map((i) => temps[i] as number))
    const trend = new Array<number | null>(points.length).fill(null)
    validIdx.forEach((origIdx, rank) => {
      trend[origIdx] = reg.intercept + reg.slope * rank
    })
    const ma = movingAverage(temps, granularity === "hourly" ? 6 : 7)
    return points.map((p, i) => ({ ...p, trend: trend[i], movingAvg: ma[i] }))
  })()

  return (
    <div className="h-72 w-full lg:h-80">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={enriched} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
          <defs>
            <linearGradient id="tempGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#38bdf8" />
              <stop offset="45%" stopColor="#a3e635" />
              <stop offset="75%" stopColor="#facc15" />
              <stop offset="100%" stopColor="#f87171" />
            </linearGradient>
            <linearGradient id="fanGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#818cf8" stopOpacity={0.45} />
              <stop offset="100%" stopColor="#6366f1" stopOpacity={0.12} />
            </linearGradient>
          </defs>

          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />

          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={false}
            interval={tickInterval}
            minTickGap={16}
            tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
            dy={8}
          />

          <YAxis
            yAxisId="temp"
            tickLine={false}
            axisLine={false}
            width={44}
            tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
            unit="°"
            domain={["auto", "auto"]}
          />
          <YAxis
            yAxisId="hum"
            orientation="left"
            domain={[0, 100]}
            hide
            tick={false}
            axisLine={false}
          />
          <YAxis
            yAxisId="rain"
            orientation="right"
            tickLine={false}
            axisLine={false}
            width={38}
            tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
            unit=" mm"
            domain={[0, "auto"]}
          />
          <YAxis
            yAxisId="wind"
            orientation="right"
            domain={[0, "auto"]}
            hide
            tick={false}
            axisLine={false}
          />

          <Tooltip
            cursor={{ stroke: "var(--border)", strokeDasharray: "3 3" }}
            content={<FanTooltip granularity={granularity} />}
          />

          {firstForecast && params.temp && (
            <ReferenceLine
              yAxisId="temp"
              x={firstForecast.label}
              stroke="var(--muted-foreground)"
              strokeDasharray="4 4"
              strokeOpacity={0.5}
              label={{
                value: "Prévision →",
                position: "insideTopRight",
                fontSize: 10,
                fill: "var(--muted-foreground)",
                dy: 4,
              }}
            />
          )}

          {params.temp && (
            <>
              <Area
                yAxisId="temp"
                type="monotone"
                dataKey={bandLowKey}
                stackId="fan"
                stroke="none"
                fill="transparent"
                isAnimationActive={false}
              />
              <Area
                yAxisId="temp"
                type="monotone"
                dataKey={bandSpanKey}
                stackId="fan"
                stroke="none"
                fill="url(#fanGrad)"
                isAnimationActive={false}
              />
            </>
          )}

          {params.rain && (
            <Bar
              yAxisId="rain"
              dataKey="rain"
              radius={[4, 4, 0, 0]}
              maxBarSize={granularity === "hourly" ? 10 : 26}
              isAnimationActive
            >
              {points.map((p, i) => (
                <Cell key={i} fill={rainColor(p.rain)} />
              ))}
            </Bar>
          )}

          {params.temp && (
            <Line
              yAxisId="temp"
              type="monotone"
              dataKey="temp"
              stroke="url(#tempGrad)"
              strokeWidth={2.5}
              connectNulls
              dot={showDots ? ThermalDot : false}
              activeDot={{ r: 5, fill: "#6366f1", stroke: "var(--card)", strokeWidth: 2 }}
              isAnimationActive
            />
          )}

          {params.temp && showTrend && (
            <Line
              yAxisId="temp"
              type="monotone"
              dataKey="trend"
              stroke="var(--chart-5)"
              strokeWidth={1.5}
              strokeDasharray="8 4"
              connectNulls
              dot={false}
              activeDot={false}
            />
          )}

          {params.temp && showMA && (
            <Line
              yAxisId="temp"
              type="monotone"
              dataKey="movingAvg"
              stroke="var(--chart-3)"
              strokeWidth={1.5}
              strokeDasharray="2 4"
              connectNulls
              dot={false}
              activeDot={{ r: 3, fill: "var(--chart-3)", stroke: "var(--card)", strokeWidth: 2 }}
            />
          )}

          {params.wind && (
            <Line
              yAxisId="wind"
              type="monotone"
              dataKey="wind"
              stroke="var(--chart-2)"
              strokeWidth={1.5}
              strokeDasharray="6 3"
              connectNulls
              dot={false}
              activeDot={{ r: 4, fill: "var(--chart-2)", stroke: "var(--card)", strokeWidth: 2 }}
            />
          )}

          {params.humidity && (
            <Line
              yAxisId="hum"
              type="monotone"
              dataKey="humidity"
              stroke="var(--chart-4)"
              strokeWidth={1.5}
              strokeDasharray="2 4"
              connectNulls
              dot={false}
              activeDot={{ r: 4, fill: "var(--chart-4)", stroke: "var(--card)", strokeWidth: 2 }}
            />
          )}
        </ComposedChart>
      </ResponsiveContainer>

      <p className="mt-2 text-right font-mono text-[10px] text-muted-foreground/70">
        {granularity === "hourly" ? "Données horaires" : "Données quotidiennes"} · bande = écart-type
        historique, élargie avec l'horizon de prévision
      </p>
    </div>
  )
}
