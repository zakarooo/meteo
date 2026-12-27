import { describe, expect, it } from "vitest";
import { rateLimit } from "@/lib/rateLimit";

function requestFrom(ip: string) {
  return new Request("http://localhost/api", { headers: { "x-forwarded-for": ip } });
}

describe("rateLimit", () => {
  it("autorise jusqu'à la limite puis renvoie retryAfter", () => {
    const ip = "203.0.113.10";
    expect(rateLimit(requestFrom(ip), { limit: 2, windowMs: 60_000 }).ok).toBe(true);
    expect(rateLimit(requestFrom(ip), { limit: 2, windowMs: 60_000 }).ok).toBe(true);
    const third = rateLimit(requestFrom(ip), { limit: 2, windowMs: 60_000 });
    expect(third.ok).toBe(false);
    expect(third.retryAfter).toBeGreaterThanOrEqual(1);
  });

  it("isole les compteurs par IP", () => {
    expect(rateLimit(requestFrom("203.0.113.20"), { limit: 1, windowMs: 60_000 }).ok).toBe(true);
    expect(rateLimit(requestFrom("203.0.113.20"), { limit: 1, windowMs: 60_000 }).ok).toBe(false);
    expect(rateLimit(requestFrom("203.0.113.21"), { limit: 1, windowMs: 60_000 }).ok).toBe(true);
  });

  it("utilise x-forwarded-for (première IP de la liste)", () => {
    const req = new Request("http://localhost/api", {
      headers: { "x-forwarded-for": "203.0.113.30, 10.0.0.1" },
    });
    expect(rateLimit(req, { limit: 1, windowMs: 60_000 }).ok).toBe(true);
    expect(rateLimit(req, { limit: 1, windowMs: 60_000 }).ok).toBe(false);
  });
});
