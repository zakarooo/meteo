import { describe, expect, it } from "vitest";
import {
  buildDailyPoints,
  buildHourlyPoints,
  computeStability,
  detectAnomalies,
  formatDate,
  formatDateFull,
  formatHour,
  generateAnalysis,
  kpiStats,
  linearRegression,
  mean,
  movingAverage,
  rSquared,
  sliceHourlyPoints,
  std,
  variance,
} from "@/lib/weather";
import {
  formatWallDate,
  formatWallTime,
  shiftYearsLocal,
  toIsoDateLocal,
} from "@/lib/dates";
import { makeWeatherData } from "../../../tests/fixtures";

describe("statistiques de base", () => {
  it("mean / std / variance (population, valeurs invalides ignorées)", () => {
    expect(mean([1, 2, 3])).toBe(2);
    expect(mean([1, Number.NaN, 3])).toBe(2);
    expect(mean([])).toBe(0);
    expect(std([2, 4, 4, 4, 5, 5, 7, 9])).toBe(2);
    expect(variance([2, 4, 4, 4, 5, 5, 7, 9])).toBe(4);
  });

  it("linearRegression : pente et ordonnée exactes", () => {
    expect(linearRegression([1, 2, 3])).toEqual({ slope: 1, intercept: 1 });
    expect(linearRegression([2, 2, 2]).slope).toBe(0);
    expect(linearRegression([5])).toEqual({ slope: 0, intercept: 5 });
  });

  it("rSquared : 1 pour une série parfaitement linéaire, 0 pour une constante", () => {
    expect(rSquared([1, 2, 3], linearRegression([1, 2, 3]))).toBe(1);
    expect(rSquared([1, 2, 3], { slope: 0, intercept: 2 })).toBe(0);
    expect(rSquared([1, 2], linearRegression([1, 2]))).toBe(0);
  });

  it("movingAverage : null tant que la fenêtre est incomplète", () => {
    expect(movingAverage([1, 2, 3, 4, 5], 3)).toEqual([null, null, 2, 3, 4]);
    // Fenêtre complète en indices mais contenant un null : la moyenne porte sur les valeurs valides.
    expect(movingAverage([1, null, 3, 4], 2)).toEqual([null, 1, 3, 3.5]);
  });
});

describe("computeStability (ex-« confiance »)", () => {
  it("retourne Indisponible sans historique, sans score en %", () => {
    const result = computeStability(null);
    expect(result.label).toBe("Indisponible");
    expect(result.std).toBe(0);
    expect(Object.keys(result)).not.toContain("score");
  });

  it("décrit la dispersion sans pourcentage", () => {
    const result = computeStability(makeWeatherData().historical);
    expect(result.label).toBe("Dispersion faible");
    expect(result.std).toBeGreaterThan(0);
    expect(result.std).toBeLessThan(4);
    expect(result.dispersion).toBeCloseTo(result.std / 10, 5);
  });

  it("classe les fortes dispersions", () => {
    const wd = makeWeatherData();
    wd.historical!.daily.temperature_2m_mean = [-10, 0, 10, 20, 30];
    expect(computeStability(wd.historical).label).toBe("Dispersion forte");
  });
});

describe("construction des séries", () => {
  it("buildDailyPoints : bande ±σ historique uniquement, aucune bande sur les prévisions", () => {
    const points = buildDailyPoints(makeWeatherData());
    expect(points).toHaveLength(8);
    const hist = points.filter((p) => !p.isForecast);
    const fore = points.filter((p) => p.isForecast);
    expect(hist).toHaveLength(5);
    expect(hist[0].bandLow).not.toBeNull();
    expect(hist[0].bandHigh! - hist[0].temp!).toBeCloseTo(hist[0].temp! - hist[0].bandLow!, 6);
    for (const p of fore) {
      expect(p.bandLow).toBeNull();
      expect(p.bandHigh).toBeNull();
      expect(p.isForecast).toBe(true);
    }
  });

  it("buildDailyPoints : déduplique les dates déjà présentes dans l'historique", () => {
    const wd = makeWeatherData();
    wd.forecast!.daily.time[0] = "2026-12-24";
    const points = buildDailyPoints(wd);
    const keys = points.map((p) => p.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect(points.filter((p) => p.isForecast)).toHaveLength(2);
  });

  it("buildHourlyPoints : libellés wall-clock et pas de bande prévision", () => {
    const points = buildHourlyPoints(makeWeatherData());
    expect(points[0].label).toBe("22:00");
    expect(points[0].fullLabel).toContain("· 22:00");
    expect(points[0].isForecast).toBe(false);
    expect(points[0].bandLow).not.toBeNull();
    const fore = points.filter((p) => p.isForecast);
    expect(fore.length).toBeGreaterThan(0);
    for (const p of fore) {
      expect(p.bandLow).toBeNull();
      expect(p.bandHigh).toBeNull();
    }
  });

  it("sliceHourlyPoints('24h') : pas de chevauchement historique/prévision", () => {
    const points = buildHourlyPoints(makeWeatherData());
    const sliced = sliceHourlyPoints(points, "24h");
    expect(sliced.length).toBeLessThanOrEqual(48);
    const keys = sliced.map((p) => p.key);
    expect([...keys].sort()).toEqual(keys);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("sliceHourlyPoints('24h') : les prévisions antérieures ou égales au dernier point historique sont exclues", () => {
    const wd = makeWeatherData();
    wd.forecast!.hourly.time = ["2026-12-24T22:00", "2026-12-24T23:00", "2026-12-27T00:00"];
    const points = buildHourlyPoints(wd);
    const sliced = sliceHourlyPoints(points, "24h");
    expect(sliced.filter((p) => p.isForecast).map((p) => p.key)).toEqual(["2026-12-27T00:00"]);
  });
});

describe("anomalies et analyse", () => {
  it("detectAnomalies : [] sans historique", () => {
    expect(detectAnomalies(null)).toEqual([]);
  });

  it("detectAnomalies : détecte un pic thermique et plafonne à 6 résultats", () => {
    const wd = makeWeatherData();
    wd.historical!.daily.time = Array.from({ length: 12 }, (_, i) => `2026-01-${String(i + 1).padStart(2, "0")}`);
    wd.historical!.daily.temperature_2m_mean = [1, 1, 1, 1, 1, 25, 1, 1, 1, 1, 1, 1];
    wd.historical!.daily.precipitation_sum = new Array(12).fill(0);
    wd.historical!.daily.wind_speed_10m_max = new Array(12).fill(5);
    wd.historical!.daily.relative_humidity_2m_mean = new Array(12).fill(70);
    wd.historical!.daily.weathercode = new Array(12).fill(1);
    const anomalies = detectAnomalies(wd.historical);
    expect(anomalies.length).toBeGreaterThan(0);
    expect(anomalies.length).toBeLessThanOrEqual(6);
    expect(anomalies[0].type).toBe("thermal");
    expect(anomalies[0].date).toBe("2026-01-06");
  });

  it("detectAnomalies : tolère une température manquante", () => {
    const wd = makeWeatherData();
    (wd.historical!.daily.temperature_2m_mean as Array<number | null>)[2] = null;
    expect(() => detectAnomalies(wd.historical)).not.toThrow();
  });

  it("generateAnalysis : factuel, R² présent, aucune promesse de prédiction", () => {
    expect(generateAnalysis(null)).toBe("");
    const text = generateAnalysis(makeWeatherData());
    expect(text).toContain("R² =");
    expect(text).toContain("Open-Meteo");
    expect(text).toContain("descriptifs");
    expect(text).toContain("écart-type");
    expect(text.toLowerCase()).not.toMatch(/prédit|confiance|algorithme prédictif/);
  });

  it("kpiStats : KPI cohérents", () => {
    const stats = kpiStats(makeWeatherData())!;
    expect(stats.avgTemp).toBeCloseTo(7.74, 2);
    expect(stats.totalRain).toBeCloseTo(4.6, 5);
    expect(stats.maxWind).toBe(25);
    expect(stats.avgHumidity).toBeCloseTo(81.6, 1);
    expect(kpiStats(null)).toBeNull();
  });
});

describe("formatage wall-clock (sans décalage de fuseau)", () => {
  it("formatDate / formatHour / formatDateFull restent sur la date fournie par Open-Meteo", () => {
    expect(formatDate("2026-12-27")).toContain("27");
    expect(formatHour("2026-12-27T05:00")).toBe("05:00");
    expect(formatDateFull("2026-01-01")).toContain("2026");
    expect(formatDateFull("2026-01-01")).toContain("jeu");
  });

  it("helpers dates", () => {
    expect(formatWallTime("2026-01-01T23:45")).toBe("23:45");
    expect(formatWallDate("2026-01-01T00:00", { weekday: "short" })).toBe("jeu.");
    expect(toIsoDateLocal(new Date(2026, 0, 5))).toBe("2026-01-05");
    expect(toIsoDateLocal(shiftYearsLocal(new Date(2024, 1, 29), -1))).toBe("2023-02-28");
    expect(toIsoDateLocal(shiftYearsLocal(new Date(2024, 1, 29), 4))).toBe("2028-02-29");
  });
});
