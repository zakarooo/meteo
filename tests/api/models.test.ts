import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET as modelsGET } from "@/app/api/weather/models/route";
import { multiModelPayload } from "./fixtures";

let ipCounter = 0;
function req(path: string): NextRequest {
  ipCounter += 1;
  return new NextRequest(`http://localhost${path}`, {
    headers: { "x-forwarded-for": `198.51.101.${ipCounter % 250}` },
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

describe("GET /api/weather/models", () => {
  it("400 si coordonnées invalides ou absentes, sans appel upstream", async () => {
    expect((await modelsGET(req("/api/weather/models"))).status).toBe(400);
    expect((await modelsGET(req("/api/weather/models?latitude=abc&longitude=2.35"))).status).toBe(400);
    expect((await modelsGET(req("/api/weather/models?latitude=91&longitude=2.35"))).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("400 si modèle inconnu ou horizon hors bornes", async () => {
    const unknown = await modelsGET(
      req("/api/weather/models?latitude=48.85&longitude=2.35&models=not-a-model"),
    );
    expect(unknown.status).toBe(400);
    expect((await unknown.json()).error).toContain("Modèle inconnu");

    const tooLong = await modelsGET(
      req("/api/weather/models?latitude=48.85&longitude=2.35&forecast_days=5"),
    );
    expect(tooLong.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("200 : compare les modèles demandés, normalise et met en cache 30 min", async () => {
    const models = ["ecmwf_ifs025", "icon_seamless"];
    fetchMock.mockResolvedValue(jsonResponse(multiModelPayload(models, 4)));

    const res = await modelsGET(
      req(`/api/weather/models?latitude=48.85&longitude=2.35&models=${models.join(",")}`),
    );

    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toContain("s-maxage=1800");
    const body = await res.json();
    expect(body.provider.id).toBe("open-meteo");
    expect(body.units).toEqual({ temperature: "°C", precipitation: "mm", windSpeed: "km/h" });
    expect(body.forecastDays).toBe(4);
    expect(body.missing).toEqual([]);
    expect(body.models.map((m: { modelId: string }) => m.modelId)).toEqual(models);
    expect(body.models[0].hourly.temperature_2m).toHaveLength(96);
    expect(body.models[0].daily.temperature_2m_max).toHaveLength(4);
    expect(typeof body.retrievedAt).toBe("string");
    expect(body.catalogue.map((m: { id: string }) => m.id)).toContain("meteofrance_seamless");

    const [urlArg, initArg] = fetchMock.mock.calls[0];
    const url = urlArg as URL;
    expect(url.hostname).toBe("api.open-meteo.com");
    expect(url.searchParams.get("models")).toBe(models.join(","));
    expect(url.searchParams.get("forecast_days")).toBe("4");
    expect(url.searchParams.get("timezone")).toBe("auto");
    expect((initArg as { next?: { revalidate?: number } }).next?.revalidate).toBe(1800);
  });

  it("signale un modèle demandé absent de la réponse upstream", async () => {
    fetchMock.mockResolvedValue(jsonResponse(multiModelPayload(["ecmwf_ifs025"], 4)));
    const res = await modelsGET(
      req("/api/weather/models?latitude=48.85&longitude=2.35&models=ecmwf_ifs025,gfs_seamless"),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.models).toHaveLength(1);
    expect(body.missing).toEqual(["gfs_seamless"]);
  });

  it("502 si la réponse upstream est invalide ou en erreur", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ hourly: { time: ["t"] } }));
    const invalid = await modelsGET(
      req("/api/weather/models?latitude=48.85&longitude=2.35&models=ecmwf_ifs025"),
    );
    expect(invalid.status).toBe(502);
    expect((await invalid.json()).error).toBe("Réponse du service météo invalide");

    fetchMock.mockResolvedValueOnce(jsonResponse({ error: true, reason: "bad request" }));
    const upstreamError = await modelsGET(
      req("/api/weather/models?latitude=48.85&longitude=2.35&models=ecmwf_ifs025"),
    );
    expect(upstreamError.status).toBe(502);
  });
});
