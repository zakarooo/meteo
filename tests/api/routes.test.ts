import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET as healthGET } from "@/app/api/route";
import { GET as forecastGET } from "@/app/api/weather/forecast/route";
import { GET as historicalGET } from "@/app/api/weather/historical/route";
import { GET as geocodingGET } from "@/app/api/weather/geocoding/route";
import { todayUtcIso } from "@/lib/schemas";
import { forecastPayload, historicalPayload } from "./fixtures";

let ipCounter = 0;
/** Chaque requête utilise une IP distincte pour ne pas partager le bucket du rate limiter. */
function req(path: string): NextRequest {
  ipCounter += 1;
  return new NextRequest(`http://localhost${path}`, {
    headers: { "x-forwarded-for": `198.51.100.${ipCounter % 250}` },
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

describe("GET /api (healthcheck)", () => {
  it("répond 200 avec le statut du service", async () => {
    const res = await healthGET();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "ok", service: "meteo-orpin" });
  });
});

describe("GET /api/weather/forecast", () => {
  it("400 si paramètres manquants ou invalides, sans appel upstream", async () => {
    const missing = await forecastGET(req("/api/weather/forecast"));
    expect(missing.status).toBe(400);

    const invalid = await forecastGET(req("/api/weather/forecast?latitude=abc&longitude=xyz"));
    expect(invalid.status).toBe(400);
    expect((await invalid.json()).error).toContain("latitude");

    const injection = await forecastGET(
      req("/api/weather/forecast?latitude=48.85&longitude=2.35%26hourly=foo%26timezone=UTC"),
    );
    expect(injection.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("200 : appelle Open-Meteo avec une URL encodée, un cache et renvoie Cache-Control", async () => {
    fetchMock.mockResolvedValue(jsonResponse(forecastPayload()));
    const res = await forecastGET(req("/api/weather/forecast?latitude=48.85&longitude=2.35"));

    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toContain("s-maxage=600");
    expect((await res.json()).current.temperature_2m).toBe(9);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [urlArg, initArg] = fetchMock.mock.calls[0];
    const url = urlArg as URL;
    expect(url.hostname).toBe("api.open-meteo.com");
    expect(url.searchParams.get("latitude")).toBe("48.85");
    expect(url.searchParams.get("longitude")).toBe("2.35");
    expect(url.searchParams.get("forecast_days")).toBe("10");
    expect(url.searchParams.get("timezone")).toBe("auto");
    expect((initArg as { next?: { revalidate?: number } }).next?.revalidate).toBe(600);
  });

  it("502 si Open-Meteo renvoie une erreur applicative (error: true)", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ error: true, reason: "boom" }));
    const res = await forecastGET(req("/api/weather/forecast?latitude=48.85&longitude=2.35"));
    expect(res.status).toBe(502);
    expect((await res.json()).error).toBe("Données météo indisponibles pour le moment");
  });

  it("502 si Open-Meteo répond en erreur HTTP", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ error: "server" }, 500));
    const res = await forecastGET(req("/api/weather/forecast?latitude=48.85&longitude=2.35"));
    expect(res.status).toBe(502);
  });

  it("504 en cas de timeout upstream", async () => {
    const timeout = Object.assign(new Error("timeout"), { name: "TimeoutError" });
    fetchMock.mockRejectedValue(timeout);
    const res = await forecastGET(req("/api/weather/forecast?latitude=48.85&longitude=2.35"));
    expect(res.status).toBe(504);
  });

  it("502 si le réseau échoue après la nouvelle tentative", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    const res = await forecastGET(req("/api/weather/forecast?latitude=48.85&longitude=2.35"));
    expect(res.status).toBe(502);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("réessaie une fois après une erreur réseau passagère", async () => {
    fetchMock
      .mockRejectedValueOnce(new TypeError("fetch failed"))
      .mockResolvedValueOnce(jsonResponse(forecastPayload()));
    const res = await forecastGET(req("/api/weather/forecast?latitude=48.85&longitude=2.35"));
    expect(res.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("502 « réponse invalide » si Open-Meteo renvoie un 200 incomplet (hourly absent)", async () => {
    const malformed = forecastPayload() as Record<string, unknown>;
    delete malformed.hourly;
    fetchMock.mockResolvedValue(jsonResponse(malformed));
    const res = await forecastGET(req("/api/weather/forecast?latitude=48.85&longitude=2.35"));
    expect(res.status).toBe(502);
    expect((await res.json()).error).toBe("Réponse du service météo invalide");
  });
});

describe("GET /api/weather/historical", () => {
  const base = "/api/weather/historical?latitude=48.85&longitude=2.35";

  it("400 sur date invalide, date inverse, plage > 5 ans, date < 1940 et date future", async () => {
    const cases = [
      `${base}&start_date=2025-13-45&end_date=2025-01-01`,
      `${base}&start_date=2025-01-05&end_date=2025-01-01`,
      `${base}&start_date=2015-01-01&end_date=2020-06-01`,
      `${base}&start_date=1930-01-01&end_date=1930-12-31`,
      `${base}&start_date=2999-01-01&end_date=2999-12-31`,
    ];
    for (const path of cases) {
      const res = await historicalGET(req(path));
      expect(res.status, path).toBe(400);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("200 : appelle l'archive avec les bons paramètres et un cache d'une heure", async () => {
    fetchMock.mockResolvedValue(jsonResponse(historicalPayload()));
    const res = await historicalGET(req(`${base}&start_date=2025-01-01&end_date=2025-01-05`));

    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toContain("s-maxage=3600");
    const [urlArg, initArg] = fetchMock.mock.calls[0];
    const url = urlArg as URL;
    expect(url.hostname).toBe("archive-api.open-meteo.com");
    expect(url.searchParams.get("start_date")).toBe("2025-01-01");
    expect(url.searchParams.get("end_date")).toBe("2025-01-05");
    expect(url.searchParams.get("timezone")).toBe("auto");
    expect((initArg as { next?: { revalidate?: number } }).next?.revalidate).toBe(3600);
  });

  it("borne end_date à la date UTC courante (client en avance sur UTC)", async () => {
    const today = todayUtcIso();
    const dayMs = 86_400_000;
    const tomorrow = new Date(Date.parse(`${today}T00:00:00Z`) + dayMs).toISOString().slice(0, 10);
    const start = new Date(Date.parse(`${today}T00:00:00Z`) - 2 * dayMs).toISOString().slice(0, 10);
    fetchMock.mockResolvedValue(jsonResponse(historicalPayload()));

    const res = await historicalGET(req(`${base}&start_date=${start}&end_date=${tomorrow}`));

    expect(res.status).toBe(200);
    const url = fetchMock.mock.calls[0][0] as URL;
    expect(url.searchParams.get("start_date")).toBe(start);
    expect(url.searchParams.get("end_date")).toBe(today);
  });

  it("400 si start_date est postérieure à la dernière date d'archive disponible (UTC)", async () => {
    const today = todayUtcIso();
    const dayMs = 86_400_000;
    const tomorrow = new Date(Date.parse(`${today}T00:00:00Z`) + dayMs).toISOString().slice(0, 10);
    const res = await historicalGET(req(`${base}&start_date=${tomorrow}&end_date=${tomorrow}`));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toContain("date UTC");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("GET /api/weather/geocoding", () => {
  it("400 sans nom de ville", async () => {
    const res = await geocodingGET(req("/api/weather/geocoding"));
    expect(res.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("404 si la ville n'existe pas", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ results: [] }));
    const res = await geocodingGET(req("/api/weather/geocoding?name=zzzznotacity"));
    expect(res.status).toBe(404);
    expect((await res.json()).error).toBe("Ville introuvable");
  });

  it("200 : renvoie le premier résultat avec un cache de 24 h", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({
        results: [
          { name: "Antananarivo", latitude: -18.91, longitude: 47.53, country: "Madagascar" },
          { name: "Antananarivo", latitude: 0, longitude: 0 },
        ],
      }),
    );
    const res = await geocodingGET(req("/api/weather/geocoding?name=Antananarivo"));
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toContain("s-maxage=86400");
    expect((await res.json()).country).toBe("Madagascar");
    const url = fetchMock.mock.calls[0][0] as URL;
    expect(url.searchParams.get("name")).toBe("Antananarivo");
    expect(url.searchParams.get("count")).toBe("1");
  });

  it("502 si l'upstream est en erreur", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ error: true, reason: "down" }));
    const res = await geocodingGET(req("/api/weather/geocoding?name=Paris"));
    expect(res.status).toBe(502);
  });

  it("502 si le résultat de géocodage est incomplet (latitude manquante)", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ results: [{ name: "Paris" }] }));
    const res = await geocodingGET(req("/api/weather/geocoding?name=Paris"));
    expect(res.status).toBe(502);
  });
});
