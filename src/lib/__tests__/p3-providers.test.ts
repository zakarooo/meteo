import { describe, expect, it } from "vitest";
import {
  buildAirQualityUrl,
  parseAirQualityPayload,
} from "@/lib/providers/air-quality";
import { europeanAqiBand } from "@/lib/providers/air-quality-scale";
import {
  buildEnsembleUrl,
  computeEnsembleRows,
  parseEnsemblePayload,
  quantile,
} from "@/lib/providers/ensemble";
import {
  buildNwsAlertsUrl,
  nwsUserAgent,
  parseNwsAlertsPayload,
} from "@/lib/providers/nws";
import type { NullableSeries } from "@/lib/providers/types";

describe("qualité de l'air — connecteur Open-Meteo Air Quality", () => {
  it("buildAirQualityUrl : endpoint, variables et unités implicites d'Open-Meteo", () => {
    const url = buildAirQualityUrl({ latitude: 48.85, longitude: 2.35, forecastDays: 4 });
    expect(url.hostname).toBe("air-quality-api.open-meteo.com");
    expect(url.pathname).toBe("/v1/air-quality");
    expect(url.searchParams.get("latitude")).toBe("48.85");
    expect(url.searchParams.get("longitude")).toBe("2.35");
    expect(url.searchParams.get("timezone")).toBe("auto");
    expect(url.searchParams.get("forecast_days")).toBe("4");
    const current = url.searchParams.get("current") ?? "";
    for (const variable of ["european_aqi", "us_aqi", "pm10", "pm2_5", "carbon_monoxide", "nitrogen_dioxide", "sulphur_dioxide", "ozone"]) {
      expect(current).toContain(variable);
    }
    expect(url.searchParams.get("hourly")).toBe("european_aqi,us_aqi,pm2_5,pm10");
  });

  it("parseAirQualityPayload : normalise les valeurs, absentes → null", () => {
    const parsed = parseAirQualityPayload({
      timezone: "Europe/Paris",
      current: { time: "2026-12-27T12:00", european_aqi: 52, us_aqi: null, pm2_5: 12.7, ozone: "bad" },
      hourly: {
        time: ["t0", "t1"],
        european_aqi: [40, 52],
        us_aqi: [30, null],
        pm2_5: [10.5, Number.NaN],
        pm10: [15.2, 18.2],
      },
    });
    expect(parsed).not.toBeNull();
    expect(parsed?.timezone).toBe("Europe/Paris");
    expect(parsed?.current).toMatchObject({ european_aqi: 52, us_aqi: null, pm2_5: 12.7, ozone: null, pm10: null });
    expect(parsed?.hourly.pm2_5).toEqual([10.5, null]);
    expect(parsed?.hourly.us_aqi).toEqual([30, null]);
    expect(parsed?.hourly.pm10).toEqual([15.2, 18.2]);
  });

  it("parseAirQualityPayload : retourne null pour une réponse invalide", () => {
    expect(parseAirQualityPayload({})).toBeNull();
    expect(parseAirQualityPayload({ hourly: { time: [] } })).toBeNull();
    expect(parseAirQualityPayload(null)).toBeNull();
  });

  it("europeanAqiBand : barème EAQI documenté par Open-Meteo", () => {
    expect(europeanAqiBand(10)).toEqual({ label: "Bon", tone: "ok" });
    expect(europeanAqiBand(20)).toEqual({ label: "Bon", tone: "ok" });
    expect(europeanAqiBand(20.1)).toEqual({ label: "Moyen", tone: "info" });
    expect(europeanAqiBand(52)).toEqual({ label: "Dégradé", tone: "warn" });
    expect(europeanAqiBand(70)).toEqual({ label: "Mauvais", tone: "critical" });
    expect(europeanAqiBand(90)).toEqual({ label: "Très mauvais", tone: "critical" });
    expect(europeanAqiBand(150)).toEqual({ label: "Extrêmement mauvais", tone: "critical" });
    expect(europeanAqiBand(null)).toEqual({ label: "Non disponible", tone: "neutral" });
  });
});

describe("ensemble — connecteur Open-Meteo Ensemble API", () => {
  it("buildEnsembleUrl : membres ECMWF, 4 jours, unité °C", () => {
    const url = buildEnsembleUrl({ latitude: 48.85, longitude: 2.35, forecastDays: 4 });
    expect(url.hostname).toBe("ensemble-api.open-meteo.com");
    expect(url.pathname).toBe("/v1/ensemble");
    expect(url.searchParams.get("hourly")).toBe("temperature_2m");
    expect(url.searchParams.get("models")).toBe("ecmwf_ifs025");
    expect(url.searchParams.get("forecast_days")).toBe("4");
    expect(url.searchParams.get("timezone")).toBe("auto");
    expect(url.searchParams.get("temperature_unit")).toBe("celsius");
  });

  it("parseEnsemblePayload : ne garde que les membres, ignore le contrôle", () => {
    const parsed = parseEnsemblePayload({
      timezone: "Europe/Paris",
      hourly: {
        time: ["t0", "t1"],
        temperature_2m: [99, 99],
        temperature_2m_member02: [11, 12],
        temperature_2m_member01: [10, null],
      },
    });
    expect(parsed).not.toBeNull();
    expect(parsed?.memberCount).toBe(2);
    expect(parsed?.members).toEqual([
      [10, null],
      [11, 12],
    ]);
    expect(parseEnsemblePayload({ hourly: { time: ["t0"], temperature_2m: [10] } })).toBeNull();
    expect(parseEnsemblePayload({})).toBeNull();
  });

  it("quantile : interpolation linéaire entre rangs", () => {
    expect(quantile([1, 2, 3, 4, 5], 0)).toBe(1);
    expect(quantile([1, 2, 3, 4, 5], 0.5)).toBe(3);
    expect(quantile([1, 2, 3, 4, 5], 0.1)).toBeCloseTo(1.4, 10);
    expect(quantile([1, 2, 3, 4, 5], 0.9)).toBeCloseTo(4.6, 10);
    expect(quantile([1, 2, 3, 4, 5], 1)).toBe(5);
    expect(quantile([7], 0.5)).toBe(7);
    expect(quantile([], 0.5)).toBeNull();
  });

  it("computeEnsembleRows : p10/p50/p90 par horodatage, seuil minimal de 5 membres", () => {
    const time = ["h0", "h1", "h2"];
    const members: NullableSeries[] = [
      [1, 1, null],
      [2, 2, null],
      [3, 3, null],
      [4, 4, null],
      [5, 5, null],
      [null, null, null],
    ];
    const rows = computeEnsembleRows(time, members);
    expect(rows[0]).toEqual({ time: "h0", p10: 1.4, p50: 3, p90: 4.6, count: 5 });
    expect(rows[1]).toEqual({ time: "h1", p10: 1.4, p50: 3, p90: 4.6, count: 5 });
    // Seulement 4 membres valides → aucun quantile publié (jamais de valeur inventée)
    const partial = computeEnsembleRows(["x"], [[1], [2], [3], [4], [null]]);
    expect(partial[0]).toEqual({ time: "x", p10: null, p50: null, p90: null, count: 4 });
  });
});

describe("alertes officielles — connecteur NWS", () => {
  it("buildNwsAlertsUrl : point arrondi à 4 décimales", () => {
    const url = buildNwsAlertsUrl({ latitude: 40.71284, longitude: -74.00601 });
    expect(url.hostname).toBe("api.weather.gov");
    expect(url.pathname).toBe("/alerts/active");
    expect(url.searchParams.get("point")).toBe("40.7128,-74.0060");
  });

  it("nwsUserAgent : en-tête descriptif par défaut", () => {
    expect(nwsUserAgent()).toContain("meteo-orpin");
  });

  it("parseNwsAlertsPayload : trie par sévérité et normalise les champs absents", () => {
    const payload = {
      features: [
        {
          id: "urn:oid:minor",
          properties: {
            event: "Wind Advisory",
            severity: "Minor",
            urgency: "Expected",
            certainty: "Likely",
            headline: "Wind Advisory headline",
            areaDesc: "New York",
            onset: "2026-12-28T18:00:00-05:00",
            ends: "2026-12-29T06:00:00-05:00",
            senderName: "NWS New York NY",
            description: "Ligne 1\nLigne 2",
            instruction: "Secure objects.",
          },
        },
        {
          id: "urn:oid:severe",
          properties: {
            event: "Flood Watch",
            severity: "Severe",
            urgency: "Future",
            certainty: "Possible",
            headline: null,
            areaDesc: "Hudson",
            effective: "2026-12-28T10:00:00-05:00",
            expires: "2026-12-29T12:00:00-05:00",
            senderName: "NWS New York NY",
            description: "Flooding possible.",
            instruction: null,
          },
        },
      ],
    };
    const alerts = parseNwsAlertsPayload(payload);
    expect(alerts).not.toBeNull();
    expect(alerts?.map((a) => a.event)).toEqual(["Flood Watch", "Wind Advisory"]);
    expect(alerts?.[0]).toMatchObject({
      severity: "Severe",
      headline: "Flood Watch",
      onset: "2026-12-28T10:00:00-05:00",
      ends: "2026-12-29T12:00:00-05:00",
      instruction: "",
    });
    expect(alerts?.[1].description).toBe("Ligne 1\nLigne 2");
    expect(parseNwsAlertsPayload({})).toBeNull();
    expect(parseNwsAlertsPayload({ features: "bad" })).toBeNull();
  });
});
