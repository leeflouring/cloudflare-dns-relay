import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import app from "./index";

const ZONE_ID = "a".repeat(32);
const RECORD_ID = "b".repeat(32);
const TOKEN = "test-token-with-enough-characters";

function upstreamResponse(result: unknown): Response {
  return Response.json({
    success: true,
    errors: [],
    messages: [],
    result,
  });
}

beforeEach(() => {
  vi.spyOn(console, "info").mockImplementation(() => undefined);
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("worker API", () => {
  it("returns health metadata and a request ID", async () => {
    const response = await app.request("/api/health");
    const body = (await response.json()) as {
      success: boolean;
      requestId: string;
    };

    expect(response.status).toBe(200);
    expect(body.success).toBe(true);
    expect(body.requestId).toBe(response.headers.get("X-Request-Id"));
  });

  it("requires a valid session token header", async () => {
    const response = await app.request("/api/cloudflare/zones");
    const body = (await response.json()) as {
      success: boolean;
      code: string;
    };

    expect(response.status).toBe(401);
    expect(body).toMatchObject({
      success: false,
      code: "REQUEST_FAILED",
    });
  });

  it("lists zones and records through the Cloudflare proxy", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        upstreamResponse([
          {
            id: ZONE_ID,
            name: "example.com",
            status: "active",
            account: { name: "Example account" },
          },
        ]),
      )
      .mockResolvedValueOnce(
        upstreamResponse([
          {
            id: RECORD_ID,
            type: "A",
            name: "example.com",
            content: "192.0.2.1",
            ttl: 1,
            proxied: true,
            proxiable: true,
          },
        ]),
      );
    vi.stubGlobal("fetch", fetchMock);
    const headers = { "X-Cloudflare-Api-Token": TOKEN };

    const zones = await app.request("/api/cloudflare/zones", { headers });
    const records = await app.request(
      `/api/cloudflare/zones/${ZONE_ID}/records`,
      { headers },
    );

    expect(zones.status).toBe(200);
    expect(records.status).toBe(200);
    await expect(zones.json()).resolves.toMatchObject({
      success: true,
      zones: [{ name: "example.com" }],
    });
    await expect(records.json()).resolves.toMatchObject({
      success: true,
      records: [{ id: RECORD_ID, type: "A" }],
    });
  });

  it("validates route identifiers and DNS record input", async () => {
    const headers = {
      "Content-Type": "application/json",
      "X-Cloudflare-Api-Token": TOKEN,
    };
    const invalidIdentifier = await app.request(
      "/api/cloudflare/zones/not-an-id/records",
      { headers },
    );
    const invalidInput = await app.request(
      `/api/cloudflare/zones/${ZONE_ID}/records`,
      {
        method: "POST",
        headers,
        body: JSON.stringify({
          type: "MX",
          name: "example.com",
          content: "mail.example.com",
          ttl: 1,
          proxied: false,
        }),
      },
    );

    expect(invalidIdentifier.status).toBe(400);
    expect(invalidInput.status).toBe(400);
    await expect(invalidInput.json()).resolves.toMatchObject({
      success: false,
      code: "VALIDATION_ERROR",
    });
  });

  it("creates, updates, and deletes records", async () => {
    const record = {
      id: RECORD_ID,
      type: "A",
      name: "example.com",
      content: "192.0.2.1",
      ttl: 1,
      proxied: true,
      proxiable: true,
    };
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(upstreamResponse(record))
      .mockResolvedValueOnce(
        upstreamResponse({ ...record, content: "192.0.2.2" }),
      )
      .mockResolvedValueOnce(upstreamResponse({ id: RECORD_ID }));
    vi.stubGlobal("fetch", fetchMock);
    const headers = {
      "Content-Type": "application/json",
      "X-Cloudflare-Api-Token": TOKEN,
    };
    const input = {
      type: "A",
      name: "example.com",
      content: "192.0.2.1",
      ttl: 1,
      proxied: true,
    };

    const created = await app.request(
      `/api/cloudflare/zones/${ZONE_ID}/records`,
      {
        method: "POST",
        headers,
        body: JSON.stringify(input),
      },
    );
    const updated = await app.request(
      `/api/cloudflare/zones/${ZONE_ID}/records/${RECORD_ID}`,
      {
        method: "PATCH",
        headers,
        body: JSON.stringify({ ...input, content: "192.0.2.2" }),
      },
    );
    const deleted = await app.request(
      `/api/cloudflare/zones/${ZONE_ID}/records/${RECORD_ID}`,
      {
        method: "DELETE",
        headers,
      },
    );

    expect(created.status).toBe(201);
    expect(updated.status).toBe(200);
    expect(deleted.status).toBe(200);
    await expect(deleted.json()).resolves.toEqual({
      success: true,
      id: RECORD_ID,
    });
  });

  it("normalizes upstream permission failures", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>(() =>
        Promise.resolve(
          Response.json(
            {
              success: false,
              errors: [{ message: "sensitive upstream message" }],
              messages: [],
              result: null,
            },
            { status: 403 },
          ),
        ),
      ),
    );

    const response = await app.request("/api/cloudflare/zones", {
      headers: { "X-Cloudflare-Api-Token": TOKEN },
    });
    await expect(response.json()).resolves.toMatchObject({
      success: false,
      code: "INSUFFICIENT_PERMISSION",
      error:
        "The API token does not have permission for this zone or operation.",
    });
  });

  it("returns a JSON 404 for unknown API routes", async () => {
    const response = await app.request("/api/unknown");
    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toMatchObject({
      success: false,
      code: "NOT_FOUND",
    });
  });
});
