import { describe, expect, it } from "vitest";
import {
  buildArchiveReferenceUrl,
  buildMultiModelForecastUrl,
  buildPreviousRunsUrl,
  forecastPayloadSchema,
  parseArchiveReferencePayload,
  parseMultiModelPayload,
  parsePreviousRunsPayload,
  parseWithSchema,
  toNullableSeries,
} from "@/lib/providers/open-meteo";
import {
  computeErrorMetrics,
  evaluateModelAgainstReference,
  type ArchiveReference,
  type PreviousRunsModel,
} from "@/lib/providers/evaluation";
import {
  buildDailySpread,
  buildMultiModelChartRows,
} from "@/lib/providers/compare";
import type { ModelForecast } from "@/lib/providers/types";
import { forecastPayload } from "../../../tests/api/fixtures";

function times(startDate: string, count: number): string[] {
  const start = Date.parse(`${startDate}T00:00:00Z`);
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(start + i * 3_600_000);
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(d.getUTCHours())}:00`;
  });
}

describe("normalisation des séries", () => {
  it("toNullableSeries convertit les valeurs non finies en null et complète la longueur", () => {
    const out = toNullableSeries([1, "x", null, Number.NaN, Infinity, 3], 8);
    expect(out).toEqual([1, null, null, null, null, 3, null, null]);
    expect(toNullableSeries(undefined, 3)).toEqual([null, null, null]);
    expect(toNullableSeries([1, 2], 1)).toEqual([1]);
  });
});

describe("URLs des connecteurs Open-Meteo", () => {
  it("buildMultiModelForecastUrl : unités explicites, modèles et horizon", () => {
    const url = buildMultiModelForecastUrl({
      latitude: 48.85,
      longitude: 2.35,
      modelIds: ["ecmwf_ifs025", "icon_seamless"],
      forecastDays: 4,
    });
    expect(url.hostname).toBe("api.open-meteo.com");
    expect(url.pathname).toBe("/v1/forecast");
    expect(url.searchParams.get("models")).toBe("ecmwf_ifs025,icon_seamless");
    expect(url.searchParams.get("forecast_days")).toBe("4");
    expect(url.searchParams.get("timezone")).toBe("auto");
    expect(url.searchParams.get("temperature_unit")).toBe("celsius");
    expect(url.searchParams.get("wind_speed_unit")).toBe("kmh");
    expect(url.searchParams.get("precipitation_unit")).toBe("mm");
    expect(url.searchParams.get("hourly")).toContain("temperature_2m");
    expect(url.searchParams.get("daily")).toContain("temperature_2m_max");
  });

  it("buildPreviousRunsUrl : échéances J+1 à J+3 et jours passés uniquement", () => {
    const url = buildPreviousRunsUrl({
      latitude: 48.85,
      longitude: 2.35,
      modelIds: ["ecmwf_ifs025", "gfs_seamless"],
      pastDays: 7,
    });
    expect(url.hostname).toBe("previous-runs-api.open-meteo.com");
    expect(url.searchParams.get("past_days")).toBe("7");
    expect(url.searchParams.get("forecast_days")).toBe("1");
    expect(url.searchParams.get("models")).toBe("ecmwf_ifs025,gfs_seamless");
    const hourly = url.searchParams.get("hourly") ?? "";
    for (const leadDay of [1, 2, 3]) {
      expect(hourly).toContain(`temperature_2m_previous_day${leadDay}`);
      expect(hourly).toContain(`precipitation_previous_day${leadDay}`);
      expect(hourly).toContain(`wind_speed_10m_previous_day${leadDay}`);
    }
    expect(hourly).not.toContain("previous_day4");
  });

  it("buildArchiveReferenceUrl : plage locale et variables comparables", () => {
    const url = buildArchiveReferenceUrl({
      latitude: 48.85,
      longitude: 2.35,
      startDate: "2026-12-21",
      endDate: "2026-12-27",
    });
    expect(url.hostname).toBe("archive-api.open-meteo.com");
    expect(url.searchParams.get("start_date")).toBe("2026-12-21");
    expect(url.searchParams.get("end_date")).toBe("2026-12-27");
    expect(url.searchParams.get("hourly")).toBe("temperature_2m,precipitation,wind_speed_10m");
    expect(url.searchParams.get("timezone")).toBe("auto");
  });
});

describe("parseMultiModelPayload", () => {
  const payload = {
    timezone: "Europe/Paris",
    elevation: 46,
    hourly: {
      time: ["2026-12-29T00:00", "2026-12-29T01:00"],
      temperature_2m_ecmwf_ifs025: [5, 6],
      precipitation_ecmwf_ifs025: [0, null],
      wind_speed_10m_ecmwf_ifs025: [10, "bad"],
      temperature_2m_icon_seamless: [5.5, 6.5],
      precipitation_icon_seamless: [0.2, 0],
      wind_speed_10m_icon_seamless: [12, 13],
    },
    daily: {
      time: ["2026-12-29"],
      temperature_2m_max_ecmwf_ifs025: [10],
      temperature_2m_min_ecmwf_ifs025: [3],
      precipitation_sum_ecmwf_ifs025: [0.2],
      wind_speed_10m_max_ecmwf_ifs025: [20],
      temperature_2m_max_icon_seamless: [11],
      temperature_2m_min_icon_seamless: [4],
      precipitation_sum_icon_seamless: [0.4],
      wind_speed_10m_max_icon_seamless: [22],
    },
  };

  it("associe les clés suffixées par modèle, conserve les valeurs manquantes en null", () => {
    const parsed = parseMultiModelPayload(payload, ["ecmwf_ifs025", "icon_seamless"]);
    expect(parsed).not.toBeNull();
    expect(parsed?.timezone).toBe("Europe/Paris");
    expect(parsed?.elevation).toBe(46);
    expect(parsed?.missing).toEqual([]);
    expect(parsed?.models).toHaveLength(2);
    const ecmwf = parsed?.models.find((m) => m.modelId === "ecmwf_ifs025");
    expect(ecmwf?.hourly.temperature_2m).toEqual([5, 6]);
    expect(ecmwf?.hourly.precipitation).toEqual([0, null]);
    expect(ecmwf?.hourly.wind_speed_10m).toEqual([10, null]);
    expect(ecmwf?.daily.temperature_2m_max).toEqual([10]);
    const icon = parsed?.models.find((m) => m.modelId === "icon_seamless");
    expect(icon?.daily.precipitation_sum).toEqual([0.4]);
  });

  it("signale les modèles demandés absents de la réponse", () => {
    const parsed = parseMultiModelPayload(payload, ["ecmwf_ifs025", "gfs_seamless"]);
    expect(parsed?.models.map((m) => m.modelId)).toEqual(["ecmwf_ifs025"]);
    expect(parsed?.missing).toEqual(["gfs_seamless"]);
  });

  it("retourne null si la structure est invalide ou aucun modèle n'est présent", () => {
    expect(parseMultiModelPayload({}, ["ecmwf_ifs025"])).toBeNull();
    expect(parseMultiModelPayload({ hourly: { time: ["t"] } }, ["ecmwf_ifs025"])).toBeNull();
    expect(parseMultiModelPayload(null, ["ecmwf_ifs025"])).toBeNull();
  });
});

describe("parsePreviousRunsPayload", () => {
  const baseTime = times("2026-12-21", 96); // 3 jours passés + 1 jour courant
  const payload = {
    timezone: "Europe/Paris",
    hourly: {
      time: baseTime,
      temperature_2m_previous_day1_ecmwf_ifs025: baseTime.map((_, i) => 10 + i / 100),
      temperature_2m_previous_day2_ecmwf_ifs025: baseTime.map(() => null),
      temperature_2m_previous_day3_ecmwf_ifs025: baseTime.map(() => 9),
      precipitation_previous_day1_ecmwf_ifs025: baseTime.map(() => 0),
      wind_speed_10m_previous_day1_ecmwf_ifs025: baseTime.map(() => 15),
      temperature_2m_previous_day1_icon_seamless: baseTime.map(() => 11),
    },
  };

  it("tronque aux jours passés (pastDays × 24) et normalise les échéances par modèle", () => {
    const parsed = parsePreviousRunsPayload(payload, ["ecmwf_ifs025", "icon_seamless"], 3);
    expect(parsed).not.toBeNull();
    expect(parsed?.time).toHaveLength(72);
    expect(parsed?.time[0]).toBe("2026-12-21T00:00");
    expect(parsed?.time[71]).toBe("2026-12-23T23:00");
    const ecmwf = parsed?.models.find((m) => m.modelId === "ecmwf_ifs025");
    expect(ecmwf?.leads.map((lead) => lead.leadDay)).toEqual([1, 2, 3]);
    expect(ecmwf?.leads[0].temperature_2m).toHaveLength(72);
    expect(ecmwf?.leads[0].temperature_2m[0]).toBe(10);
    expect(ecmwf?.leads[1].temperature_2m.every((v) => v === null)).toBe(true);
    // Clés d'échéance/variable absentes → séries nulles (jamais zéro inventé) ; présente à 0 → zéros conservés
    expect(ecmwf?.leads[2].precipitation.every((v) => v === null)).toBe(true);
    expect(ecmwf?.leads[1].precipitation.every((v) => v === null)).toBe(true);
    expect(ecmwf?.leads[0].precipitation.every((v) => v === 0)).toBe(true);
    // icon n'a fourni que la température J+1
    const icon = parsed?.models.find((m) => m.modelId === "icon_seamless");
    expect(icon?.leads[0].temperature_2m[0]).toBe(11);
    expect(icon?.leads[0].wind_speed_10m.every((v) => v === null)).toBe(true);
  });

  it("signale les modèles absents et refuse les charges invalides", () => {
    const partial = {
      hourly: { time: baseTime, temperature_2m_previous_day1_ecmwf_ifs025: baseTime.map(() => 1) },
    };
    const parsed = parsePreviousRunsPayload(partial, ["ecmwf_ifs025", "gfs_seamless"], 3);
    expect(parsed?.missing).toEqual(["gfs_seamless"]);
    expect(parsePreviousRunsPayload({ hourly: { time: [] } }, ["ecmwf_ifs025"], 3)).toBeNull();
    expect(parsePreviousRunsPayload({}, ["ecmwf_ifs025"], 3)).toBeNull();
  });
});

describe("parseArchiveReferencePayload & validation forecast", () => {
  it("normalise la référence ERA5", () => {
    const ref = parseArchiveReferencePayload({
      hourly: {
        time: ["2026-12-21T00:00", "2026-12-21T01:00"],
        temperature_2m: [4, 5],
        precipitation: [0, 0.4],
        wind_speed_10m: [10, 12],
      },
    });
    expect(ref?.time).toHaveLength(2);
    expect(ref?.temperature_2m).toEqual([4, 5]);
    expect(ref?.precipitation).toEqual([0, 0.4]);
    expect(parseArchiveReferencePayload({ hourly: { time: [] } })).toBeNull();
    expect(parseArchiveReferencePayload({})).toBeNull();
  });

  it("forecastPayloadSchema accepte une réponse complète et rejette une réponse incomplète", () => {
    expect(parseWithSchema(forecastPayloadSchema, forecastPayload())).not.toBeNull();
    const incomplete = forecastPayload() as Record<string, unknown>;
    delete incomplete.hourly;
    expect(parseWithSchema(forecastPayloadSchema, incomplete)).toBeNull();
  });
});

describe("métriques d'erreur de prévision", () => {
  it("computeErrorMetrics : biais, MAE, RMSE et paires incomplètes ignorées", () => {
    const metrics = computeErrorMetrics([
      { predicted: 1, reference: 0 }, // erreur +1
      { predicted: 2, reference: 2 }, // 0
      { predicted: 3, reference: 5 }, // −2
      { predicted: null, reference: 4 }, // ignorée
      { predicted: 5, reference: null }, // ignorée
      { predicted: Number.NaN, reference: 1 }, // ignorée
    ]);
    expect(metrics).not.toBeNull();
    expect(metrics?.n).toBe(3);
    expect(metrics?.mae).toBeCloseTo(1, 6);
    expect(metrics?.bias).toBeCloseTo(-1 / 3, 3);
    expect(metrics?.rmse).toBeCloseTo(Math.sqrt(5 / 3), 3);
  });

  it("computeErrorMetrics retourne null sans paire exploitable", () => {
    expect(computeErrorMetrics([])).toBeNull();
    expect(computeErrorMetrics([{ predicted: null, reference: 2 }])).toBeNull();
  });

  it("evaluateModelAgainstReference aligne par horodatage et calcule par échéance", () => {
    const model: PreviousRunsModel = {
      modelId: "ecmwf_ifs025",
      time: ["d1T00", "d1T01", "d2T00"],
      leads: [
        {
          leadDay: 1,
          temperature_2m: [1, 2, 3],
          precipitation: [0, 0, 0],
          wind_speed_10m: [10, 10, null],
        },
        {
          leadDay: 2,
          temperature_2m: [null, null, null],
          precipitation: [null, null, null],
          wind_speed_10m: [null, null, null],
        },
      ],
    };
    const reference: ArchiveReference = {
      time: ["d1T00", "d1T01", "d2T01"], // d2T00 absent de la référence
      temperature_2m: [0, 2, 10],
      precipitation: [0, 0, 0],
      wind_speed_10m: [12, 12, 12],
    };
    const result = evaluateModelAgainstReference(model, reference);
    expect(result.modelId).toBe("ecmwf_ifs025");
    const tempJ1 = result.metrics.find((m) => m.leadDay === 1 && m.variable === "temperature_2m");
    expect(tempJ1).toMatchObject({ n: 2, mae: 0.5, bias: 0.5 });
    expect(tempJ1?.rmse).toBeCloseTo(Math.sqrt(0.5), 3);
    const windJ1 = result.metrics.find((m) => m.leadDay === 1 && m.variable === "wind_speed_10m");
    expect(windJ1).toMatchObject({ n: 2, bias: -2, mae: 2, rmse: 2 });
    // J+2 entièrement nul → aucune métrique (pas de zéro inventé)
    expect(result.metrics.some((m) => m.leadDay === 2)).toBe(false);
  });
});

describe("comparaison multi-modèles (compare.ts)", () => {
  function model(id: string, hourly: (number | null)[], daily: (number | null)[]): ModelForecast {
    return {
      modelId: id,
      hourly: {
        time: ["t0", "t1"],
        temperature_2m: hourly,
        precipitation: [0, 0],
        wind_speed_10m: [10, 10],
      },
      daily: {
        time: ["j0", "j1"],
        temperature_2m_max: daily,
        temperature_2m_min: [0, 0],
        precipitation_sum: [0, 0],
        wind_speed_10m_max: [10, 10],
      },
    };
  }

  it("buildMultiModelChartRows aligne les modèles sur les mêmes horodatages", () => {
    const a = model("a", [1, 2], [10, 12]);
    const b = model("b", [3, null], [14, null]);
    const { rows } = buildMultiModelChartRows([a, b], "temperature", "hourly");
    expect(rows).toEqual([
      { key: "t0", a: 1, b: 3 },
      { key: "t1", a: 2, b: null },
    ]);
    const daily = buildMultiModelChartRows([a, b], "temperature", "daily");
    expect(daily.rows).toEqual([
      { key: "j0", a: 10, b: 14 },
      { key: "j1", a: 12, b: null },
    ]);
  });

  it("buildDailySpread calcule min, max et écart sans interpoler les valeurs manquantes", () => {
    const a = model("a", [1, 2], [10, 12]);
    const b = model("b", [3, 4], [14, null]);
    const spread = buildDailySpread([a, b], "temperature");
    expect(spread).toHaveLength(2);
    expect(spread[0]).toMatchObject({ date: "j0", min: 10, max: 14, range: 4, count: 2 });
    expect(spread[1]).toMatchObject({ date: "j1", min: 12, max: 12, range: 0, count: 1 });
    expect(spread[1].values).toEqual({ a: 12, b: null });
    expect(buildDailySpread([], "temperature")).toEqual([]);
  });
});
