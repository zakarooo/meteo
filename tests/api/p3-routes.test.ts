import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET as airQualityGET } from "@/app/api/weather/air-quality/route";
import { GET as ensembleGET } from "@/app/api/weather/ensemble/route";
import { GET as alertsGET } from "@/app/api/weather/alerts/route";
import { airQualityPayload, ensemblePayload, nwsAlertsPayload } from "./fixtures";

let ipCounter = 0;
function req(path: string): NextRequest {
  ipCounter += 1;
  return new NextRequest(`http://localhost${path}`, {
    headers: { "x-forwarded-for": `198.51.103.${ipCounter % 250}` },
  });
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("GET /api/weather/air-quality", () => {
  it("400 si coordonnées invalides ou absentes, sans appel upstream", async () => {
    expect((await airQualityGET(req("/api/weather/air-quality"))).status).toBe(400);
    expect((await airQualityGET(req("/api/weather/air-quality?latitude=abc&longitude=2.35"))).status).toBe(400);
    expect((await airQualityGET(req("/api/weather/air-quality?latitude=48.85&longitude=200"))).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("200 : normalise indices et polluants, provenance CAMS et cache 30 min", async () => {
    fetchMock.mockResolvedValue(jsonResponse(airQualityPayload()));

    const res = await airQualityGET(req("/api/weather/air-quality?latitude=48.85&longitude=2.35"));

    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toContain("s-maxage=1800");
    const body = await res.json();
    expect(body.provider.id).toBe("open-meteo-air-quality");
    expect(body.provider.attribution).toContain("CAMS");
    expect(body.timezone).toBe("Europe/Paris");
    expect(body.forecastDays).toBe(4);
    expect(body.units.pollutants).toBe("µg/m³");
    expect(body.current).toMatchObject({ european_aqi: 52, us_aqi: 41, pm2_5: 12.7, ozone: 14 });
    expect(body.hourly.time).toEqual(["2026-12-27T00:00", "2026-12-27T01:00"]);
    expect(body.hourly.european_aqi).toEqual([40, 52]);
    expect(body.notes.join(" ")).toContain("ni un avis médical");
    expect(body.notes.join(" ")).toContain("EAQI");

    const [urlArg, initArg] = fetchMock.mock.calls[0];
    const url = urlArg as URL;
    expect(url.hostname).toBe("air-quality-api.open-meteo.com");
    expect(url.searchParams.get("forecast_days")).toBe("4");
    expect(url.searchParams.get("timezone")).toBe("auto");
    expect(url.searchParams.get("current")).toContain("european_aqi");
    expect(url.searchParams.get("hourly")).toBe("european_aqi,us_aqi,pm2_5,pm10");
    expect((initArg as { next?: { revalidate?: number } }).next?.revalidate).toBe(1800);
  });

  it("502 si la réponse upstream est invalide ou en erreur", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ hourly: { time: [] } }));
    const invalid = await airQualityGET(req("/api/weather/air-quality?latitude=48.85&longitude=2.35"));
    expect(invalid.status).toBe(502);
    expect((await invalid.json()).error).toBe("Réponse du service météo invalide");

    fetchMock.mockResolvedValueOnce(jsonResponse({ error: true, reason: "no data" }));
    const upstreamError = await airQualityGET(req("/api/weather/air-quality?latitude=48.85&longitude=2.35"));
    expect(upstreamError.status).toBe(502);
  });
});

describe("GET /api/weather/ensemble", () => {
  it("400 si coordonnées invalides, sans appel upstream", async () => {
    expect((await ensembleGET(req("/api/weather/ensemble"))).status).toBe(400);
    expect((await ensembleGET(req("/api/weather/ensemble?latitude=48.85&longitude=foo"))).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("200 : quantiles p10/p50/p90 des membres ECMWF et cache 30 min", async () => {
    fetchMock.mockResolvedValue(jsonResponse(ensemblePayload(6, 4)));

    const res = await ensembleGET(req("/api/weather/ensemble?latitude=48.85&longitude=2.35"));

    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toContain("s-maxage=1800");
    const body = await res.json();
    expect(body.provider.id).toBe("open-meteo");
    expect(body.model).toEqual({ id: "ecmwf_ifs025", label: "ECMWF IFS — ensemble", members: 6 });
    expect(body.timezone).toBe("Europe/Paris");
    expect(body.forecastDays).toBe(4);
    expect(body.rows).toHaveLength(4);
    // Membres 9..14 : p10 = 9.5, p50 = 11.5, p90 = 13.5 ; pas de zéro inventé.
    expect(body.rows[0]).toEqual({ time: "2026-12-29T00:00", p10: 9.5, p50: 11.5, p90: 13.5, count: 6 });
    expect(body.notes.join(" ")).toContain("quantiles empiriques");
    expect(body.notes.join(" ")).toContain("pas une probabilité calibrée");

    const [urlArg, initArg] = fetchMock.mock.calls[0];
    const url = urlArg as URL;
    expect(url.hostname).toBe("ensemble-api.open-meteo.com");
    expect(url.searchParams.get("models")).toBe("ecmwf_ifs025");
    expect(url.searchParams.get("hourly")).toBe("temperature_2m");
    expect(url.searchParams.get("forecast_days")).toBe("4");
    expect((initArg as { next?: { revalidate?: number } }).next?.revalidate).toBe(1800);
  });

  it("502 si la réponse upstream est invalide", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ hourly: { time: ["t"] } }));
    const res = await ensembleGET(req("/api/weather/ensemble?latitude=48.85&longitude=2.35"));
    expect(res.status).toBe(502);
    expect((await res.json()).error).toBe("Réponse du service météo invalide");
  });
});

describe("GET /api/weather/alerts", () => {
  it("400 si coordonnées invalides, sans appel upstream", async () => {
    expect((await alertsGET(req("/api/weather/alerts"))).status).toBe(400);
    expect((await alertsGET(req("/api/weather/alerts?latitude=abc&longitude=-74.006"))).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("200 : transmet les alertes NWS normalisées et triées, avec User-Agent descriptif", async () => {
    fetchMock.mockResolvedValue(jsonResponse(nwsAlertsPayload()));

    const res = await alertsGET(req("/api/weather/alerts?latitude=40.7128&longitude=-74.006"));

    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toContain("s-maxage=300");
    const body = await res.json();
    expect(body.available).toBe(true);
    expect(body.reason).toBeNull();
    expect(body.provider.id).toBe("nws");
    expect(body.provider.coverageNote).toContain("États-Unis uniquement");
    expect(body.alerts.map((a: { event: string }) => a.event)).toEqual(["Flood Watch", "Wind Advisory"]);
    expect(body.alerts[0]).toMatchObject({
      severity: "Severe",
      area: "Hudson",
      headline: "Flood Watch",
      onset: "2026-12-28T10:00:00-05:00",
      ends: "2026-12-29T12:00:00-05:00",
    });
    expect(body.alerts[1].headline).toBe("Wind Advisory for New York");

    const [urlArg, initArg] = fetchMock.mock.calls[0];
    const url = urlArg as URL;
    expect(url.hostname).toBe("api.weather.gov");
    expect(url.pathname).toBe("/alerts/active");
    expect(url.searchParams.get("point")).toBe("40.7128,-74.0060");
    const headers = (initArg as { headers?: Record<string, string> }).headers ?? {};
    expect(headers["User-Agent"]).toContain("meteo-orpin");
    expect((initArg as { next?: { revalidate?: number } }).next?.revalidate).toBe(300);
  });

  it("200 avec available=false hors couverture (400 ou 404 du NWS)", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ title: "Invalid Parameter" }, 400));
    const outside = await alertsGET(req("/api/weather/alerts?latitude=48.85&longitude=2.35"));
    expect(outside.status).toBe(200);
    const body = await outside.json();
    expect(body.available).toBe(false);
    expect(body.alerts).toEqual([]);
    expect(body.reason).toContain("hors couverture");

    fetchMock.mockResolvedValueOnce(jsonResponse({ title: "Not Found" }, 404));
    const notFound = await alertsGET(req("/api/weather/alerts?latitude=48.85&longitude=2.35"));
    expect(notFound.status).toBe(200);
    expect((await notFound.json()).available).toBe(false);
  });

  it("502 si le NWS renvoie une erreur ou un payload invalide ; 504 en timeout", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ title: "oops" }, 503));
    expect((await alertsGET(req("/api/weather/alerts?latitude=40.7128&longitude=-74.006"))).status).toBe(502);

    fetchMock.mockResolvedValueOnce(jsonResponse({ unexpected: true }));
    const invalid = await alertsGET(req("/api/weather/alerts?latitude=40.7128&longitude=-74.006"));
    expect(invalid.status).toBe(502);
    expect((await invalid.json()).error).toContain("invalide");

    const timeoutError = new Error("timeout");
    timeoutError.name = "TimeoutError";
    fetchMock.mockRejectedValueOnce(timeoutError);
    const timeout = await alertsGET(req("/api/weather/alerts?latitude=40.7128&longitude=-74.006"));
    expect(timeout.status).toBe(504);
  });
});
