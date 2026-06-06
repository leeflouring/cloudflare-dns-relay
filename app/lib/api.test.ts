import { afterEach, describe, expect, it, vi } from "vitest";

import { createDnsRecord, fetchZones } from "@/lib/api";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("frontend API client", () => {
  it("sends the session token in a dedicated request header", async () => {
    const fetchMock = vi.fn<typeof fetch>(() =>
      Promise.resolve(Response.json({ success: true, zones: [] })),
    );
    vi.stubGlobal("fetch", fetchMock);

    await fetchZones("session-token");

    const init = fetchMock.mock.calls[0]?.[1];
    expect(new Headers(init?.headers).get("X-Cloudflare-Api-Token")).toBe(
      "session-token",
    );
  });

  it("surfaces safe API errors", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>(() =>
        Promise.resolve(
          Response.json(
            {
              success: false,
              error: "The token is invalid.",
              code: "INVALID_TOKEN",
            },
            { status: 401 },
          ),
        ),
      ),
    );

    await expect(fetchZones("bad-token")).rejects.toThrow(
      "The token is invalid.",
    );
  });

  it("serializes record creation payloads", async () => {
    const fetchMock = vi.fn<typeof fetch>(() =>
      Promise.resolve(Response.json({ success: true, record: {} })),
    );
    vi.stubGlobal("fetch", fetchMock);

    await createDnsRecord("token", "zone/id", {
      type: "A",
      name: "example.com",
      content: "192.0.2.1",
      ttl: 1,
      proxied: true,
    });

    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe("/api/cloudflare/zones/zone%2Fid/records");
    expect(init?.method).toBe("POST");
    expect(init?.body).toBe(
      JSON.stringify({
        type: "A",
        name: "example.com",
        content: "192.0.2.1",
        ttl: 1,
        proxied: true,
      }),
    );
  });
});
