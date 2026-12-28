import { describe, expect, it } from "vitest";
import {
  addTrendAndMovingAverage,
  buildSeriesRows,
  dailyCsv,
  dataQuality,
  formatSigned,
  formatValue,
  historicalTrend,
  monthlySummary,
  previousPeriod,
  selectSeries,
  summarize,
} from "@/lib/analysis";
import {
  buildDailyPoints,
  getWeatherLabel,
  median,
  windDirectionLabel,
} from "@/lib/weather";
import { makeWeatherData } from "../../../tests/fixtures";

describe("statistiques descriptives", () => {
  it("summarize ignore les valeurs manquantes et renvoie null si vide", () => {
    expect(summarize([])).toEqual({
      n: 0,
      mean: null,
      median: null,
      std: null,
      variance: null,
      min: null,
      max: null,
    });
    const s = summarize([1, 2, 3, null, undefined, Number.NaN]);
    expect(s.n).toBe(3);
    expect(s.mean).toBe(2);
    expect(s.median).toBe(2);
    expect(s.min).toBe(1);
    expect(s.max).toBe(3);
    expect(s.variance).toBeCloseTo(2 / 3, 6);
    expect(s.std).toBeCloseTo(Math.sqrt(2 / 3), 6);
  });

  it("median gère les séries paires et impaires", () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
    expect(median([])).toBeNull();
  });

  it("formatSigned / formatValue", () => {
    expect(formatSigned(1.234)).toBe("+1.2");
    expect(formatSigned(-2)).toBe("−2.0");
    expect(formatSigned(0)).toBe("0.0");
    expect(formatValue(null)).toBe("—");
    expect(formatValue(3.14159, 2)).toBe("3.14");
  });
});

describe("libellés météo", () => {
  it("windDirectionLabel : rose à 8 secteurs", () => {
    expect(windDirectionLabel(0)).toBe("N");
    expect(windDirectionLabel(90)).toBe("E");
    expect(windDirectionLabel(180)).toBe("S");
    expect(windDirectionLabel(262)).toBe("O");
    expect(windDirectionLabel(225)).toBe("SO");
    expect(windDirectionLabel(359)).toBe("N");
    expect(windDirectionLabel(null)).toBe("—");
  });

  it("getWeatherLabel distingue bruine, pluie et orage", () => {
    expect(getWeatherLabel(0)).toBe("Ciel dégagé");
    expect(getWeatherLabel(2)).toBe("Partiellement nuageux");
    expect(getWeatherLabel(45)).toBe("Brouillard");
    expect(getWeatherLabel(53)).toBe("Bruine");
    expect(getWeatherLabel(61)).toBe("Pluie");
    expect(getWeatherLabel(95)).toBe("Orage");
  });
});

describe("séries de graphiques", () => {
  it("selectSeries : 24 h en horaire, les autres plages en journalier", () => {
    const wd = makeWeatherData();
    const hourly = selectSeries(wd, "24h");
    expect(hourly.granularity).toBe("hourly");
    expect(hourly.points.length).toBeGreaterThan(0);

    const monthlyRange = selectSeries(wd, "30j");
    expect(monthlyRange.granularity).toBe("daily");
    expect(monthlyRange.points).toHaveLength(8);
  });

  it("buildSeriesRows sépare historique et prévision et ancre la prévision", () => {
    const points = buildDailyPoints(makeWeatherData());
    const rows = buildSeriesRows(points, "temp");
    const historical = rows.filter((r) => !r.isForecast);
    const forecast = rows.filter((r) => r.isForecast);
    expect(historical).toHaveLength(5);
    expect(forecast).toHaveLength(3);
    for (const row of historical) expect(row.forecast === null || row.key === "2026-12-24").toBe(true);
    for (const row of forecast) {
      expect(row.hist).toBeNull();
      expect(row.forecast).not.toBeNull();
    }
    // Le dernier point historique porte aussi la valeur d'ancrage de la ligne prévision.
    const anchor = rows[rows.findIndex((r) => r.isForecast) - 1];
    expect(anchor.forecast).toBe(anchor.hist);
  });

  it("buildSeriesRows aligne la période précédente par rang sur l'historique", () => {
    const wd = makeWeatherData();
    const points = buildDailyPoints(wd);
    const previous = makeWeatherData({
      forecast: null,
      historical: {
        ...wd.historical!,
        daily: {
          ...wd.historical!.daily,
          time: ["2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19"],
          temperature_2m_mean: [1, 2, 3, 4, 5],
        },
      },
    });
    const previousPoints = buildDailyPoints(previous);
    const rows = buildSeriesRows(points, "temp", previousPoints);
    const historical = rows.filter((r) => !r.isForecast);
    expect(historical.map((r) => r.compare)).toEqual([1, 2, 3, 4, 5]);
    for (const row of rows.filter((r) => r.isForecast)) expect(row.compare).toBeNull();
  });

  it("addTrendAndMovingAverage : tendance OLS sur l'historique, moyenne mobile avec fenêtre incomplète", () => {
    const wd = makeWeatherData();
    wd.historical!.daily.time = ["2026-01-01", "2026-01-02", "2026-01-03", "2026-01-04", "2026-01-05"];
    wd.historical!.daily.temperature_2m_mean = [1, 2, 3, 4, 5];
    const rows = buildSeriesRows(buildDailyPoints(wd), "temp");
    const enriched = addTrendAndMovingAverage(rows, 3);
    expect(enriched.filter((r) => !r.isForecast).map((r) => r.trend)).toEqual([1, 2, 3, 4, 5]);
    expect(enriched.filter((r) => !r.isForecast).map((r) => r.ma)).toEqual([null, null, 2, 3, 4]);
    for (const row of enriched.filter((r) => r.isForecast)) {
      expect(row.trend).toBeNull();
      expect(row.ma).toBeNull();
    }
  });

  it("historicalTrend : pente, delta et R² sur série linéaire", () => {
    const wd = makeWeatherData();
    wd.historical!.daily.temperature_2m_mean = [1, 2, 3, 4];
    wd.historical!.daily.time = ["2026-01-01", "2026-01-02", "2026-01-03", "2026-01-04"];
    const trend = historicalTrend(buildDailyPoints(wd), "temp");
    expect(trend.n).toBe(4);
    expect(trend.slope).toBeCloseTo(1, 10);
    expect(trend.delta).toBeCloseTo(3, 10);
    expect(trend.r2).toBeCloseTo(1, 10);
  });
});

describe("agrégation et qualité", () => {
  it("monthlySummary agrège par mois civil", () => {
    const wd = makeWeatherData();
    wd.historical!.daily.time = ["2026-01-30", "2026-01-31", "2026-02-01", "2026-02-02"];
    wd.historical!.daily.temperature_2m_mean = [2, 4, 6, 8];
    wd.historical!.daily.precipitation_sum = [10, 20, 5, 0];
    const months = monthlySummary(wd.historical);
    expect(months).toHaveLength(2);
    expect(months[0].month).toBe("2026-01");
    expect(months[0].days).toBe(2);
    expect(months[0].tempMean).toBe(3);
    expect(months[0].tempMin).toBe(2);
    expect(months[0].tempMax).toBe(4);
    expect(months[0].rainTotal).toBe(30);
    expect(months[1].month).toBe("2026-02");
    expect(months[1].tempMean).toBe(7);
    expect(monthlySummary(null)).toEqual([]);
  });

  it("dataQuality compte les valeurs manquantes sans les remplacer", () => {
    const wd = makeWeatherData();
    const clean = dataQuality(wd.historical)!;
    expect(clean).toMatchObject({ days: 5, tempMissing: 0, rainMissing: 0, windMissing: 0 });
    expect(clean.completeness).toBe(100);

    (wd.historical!.daily.temperature_2m_mean as Array<number | null>)[0] = null;
    const withGap = dataQuality(wd.historical)!;
    expect(withGap.tempMissing).toBe(1);
    expect(withGap.completeness).toBeCloseTo((15 - 1) / 15 * 100, 5);
    expect(dataQuality(null)).toBeNull();
  });

  it("previousPeriod calcule la période précédente de même durée", () => {
    const wd = makeWeatherData();
    expect(previousPeriod(wd.historical)).toEqual({
      start: "2026-12-15",
      end: "2026-12-19",
      days: 5,
    });
    expect(previousPeriod(null)).toBeNull();
  });

  it("dailyCsv exporte un en-tête et une ligne par jour avec le type", () => {
    const csv = dailyCsv(makeWeatherData());
    const lines = csv.split("\n");
    expect(lines[0]).toBe(
      "date,type,temperature_moyenne_C,temperature_min_C,temperature_max_C,precipitations_mm,vent_max_kmh,humidite_pct,code_temps,source,modele,recupere_le",
    );
    expect(lines).toHaveLength(9);
    expect(lines[1].startsWith("2026-12-20,historique,")).toBe(true);
    expect(lines.some((l) => l.startsWith("2026-12-27,prevision,"))).toBe(true);
    // Provenance par défaut si absente : jamais de secret ni de valeur inventée
    expect(lines[1].endsWith(",Open-Meteo,best_match,")).toBe(true);
  });

  it("dailyCsv reprend la provenance des données lorsqu'elle est fournie", () => {
    const wd = makeWeatherData({
      provenance: {
        provider: "Open-Meteo",
        forecastProduct: "Forecast API (10 jours)",
        archiveProduct: "Archive API (réanalyse ERA5)",
        modelSelection: "best_match",
        retrievedAt: "2026-12-28T10:00:00.000Z",
        licence: "CC BY 4.0",
        attribution: "Open-Meteo.com",
      },
    });
    const lines = dailyCsv(wd).split("\n");
    expect(lines[1].endsWith(",Open-Meteo,best_match,2026-12-28T10:00:00.000Z")).toBe(true);
  });

  it("kpiStats et tendance ne remplacent jamais une série manquante par zéro", async () => {
    const { kpiStats, linearTrendIndexed } = await import("@/lib/weather");
    const wd = makeWeatherData();
    const d = wd.historical!.daily;
    d.temperature_2m_mean = [null as unknown as number, null as unknown as number];
    d.precipitation_sum = [null as unknown as number, null as unknown as number];
    d.wind_speed_10m_max = [null as unknown as number, null as unknown as number];
    d.relative_humidity_2m_mean = [null as unknown as number, null as unknown as number];
    d.time = ["2026-12-20", "2026-12-21"];
    const stats = kpiStats(wd)!;
    expect(stats.avgTemp).toBeNull();
    expect(stats.totalRain).toBeNull();
    expect(stats.maxWind).toBeNull();
    expect(stats.avgHumidity).toBeNull();
    expect(stats.trendDelta).toBeNull();

    // Tendance indexée : un jour manquant au milieu ne décale pas les suivants
    const trend = linearTrendIndexed([0, null, 2, null, 4]);
    expect(trend).not.toBeNull();
    expect(trend?.n).toBe(3);
    expect(trend?.slope).toBeCloseTo(1, 10);
    expect(trend?.span).toBe(4);
    expect(trend?.r2).toBeCloseTo(1, 10);
    expect(linearTrendIndexed([1, null, null])).toBeNull();
  });
});
