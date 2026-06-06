import { afterEach, describe, expect, it, vi } from "vitest";

import {
  CloudflareApiError,
  CloudflareClient,
} from "./cloudflare-client";

function cloudflareResponse(
  result: unknown,
  init?: ResponseInit,
): Response {
  return Response.json(
    {
      success: init?.status === undefined || init.status < 400,
      errors: [],
      messages: [],
      result,
    },
    init,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("CloudflareClient", () => {
  it("calls the global fetch through a context-safe wrapper", async () => {
    const fetcher = vi.fn<typeof fetch>(() =>
      Promise.resolve(cloudflareResponse([])),
    );
    vi.stubGlobal("fetch", fetcher);
    const client = new CloudflareClient("secret-token");

    await expect(client.listZones()).resolves.toEqual([]);
    expect(fetcher).toHaveBeenCalledOnce();
  });

  it("lists zones with a bearer token and maps the response", async () => {
    const fetcher = vi.fn<typeof fetch>(() =>
      Promise.resolve(
        cloudflareResponse([
          {
            id: "zone-id",
            name: "example.com",
            status: "active",
            account: { name: "Example account" },
          },
        ]),
      ),
    );
    const client = new CloudflareClient("secret-token", fetcher);

    await expect(client.listZones()).resolves.toEqual([
      {
        id: "zone-id",
        name: "example.com",
        status: "active",
        accountName: "Example account",
      },
    ]);

    const [url, init] = fetcher.mock.calls[0] ?? [];
    expect(url).toEqual(expect.stringContaining("/zones?per_page=50"));
    expect(new Headers(init?.headers).get("Authorization")).toBe(
      "Bearer secret-token",
    );
  });

  it("builds supported record payloads without unrelated fields", async () => {
    const fetcher = vi.fn<typeof fetch>(() =>
      Promise.resolve(
        cloudflareResponse({
          id: "record-id",
          type: "MX",
          name: "example.com",
          content: "mail.example.com",
          ttl: 1,
          priority: 10,
        }),
      ),
    );
    const client = new CloudflareClient("secret-token", fetcher);

    await client.createRecord("zone-id", {
      type: "MX",
      name: "example.com",
      content: "mail.example.com",
      ttl: 1,
      proxied: false,
      priority: 10,
    });

    const body = fetcher.mock.calls[0]?.[1]?.body;
    expect(body).toBe(
      JSON.stringify({
        type: "MX",
        name: "example.com",
        content: "mail.example.com",
        ttl: 1,
        priority: 10,
      }),
    );
  });

  it("normalizes nullable Cloudflare record comments", async () => {
    const fetcher = vi.fn<typeof fetch>(() =>
      Promise.resolve(
        cloudflareResponse([
          {
            id: "record-without-comment",
            type: "TXT",
            name: "_test.example.com",
            content: "first",
            ttl: 1,
            comment: null,
          },
          {
            id: "record-with-comment",
            type: "TXT",
            name: "_test-comment.example.com",
            content: "second",
            ttl: 300,
            comment: "Managed by DNS Relay",
          },
        ]),
      ),
    );
    const client = new CloudflareClient("secret-token", fetcher);

    await expect(client.listRecords("zone-id")).resolves.toEqual([
      expect.objectContaining({
        id: "record-without-comment",
        comment: undefined,
      }),
      expect.objectContaining({
        id: "record-with-comment",
        comment: "Managed by DNS Relay",
      }),
    ]);
  });

  it("normalizes permission errors without exposing the token", async () => {
    const fetcher = vi.fn<typeof fetch>(() =>
      Promise.resolve(
        Response.json(
          {
            success: false,
            errors: [{ code: 10000, message: "Authentication error" }],
            messages: [],
            result: null,
          },
          { status: 403 },
        ),
      ),
    );
    const client = new CloudflareClient("super-secret", fetcher);

    const promise = client.listZones();
    await expect(promise).rejects.toMatchObject({
      status: 403,
      code: "INSUFFICIENT_PERMISSION",
    });
    await expect(promise).rejects.not.toThrow("super-secret");
  });

  it("converts network and malformed response failures to safe errors", async () => {
    const unreachable = new CloudflareClient(
      "token",
      vi.fn<typeof fetch>(() => Promise.reject(new Error("socket details"))),
    );
    await expect(unreachable.listZones()).rejects.toMatchObject({
      status: 502,
      code: "UPSTREAM_UNREACHABLE",
    });

    const malformed = new CloudflareClient(
      "token",
      vi.fn<typeof fetch>(() =>
        Promise.resolve(Response.json({ unexpected: true })),
      ),
    );
    await expect(malformed.listZones()).rejects.toBeInstanceOf(
      CloudflareApiError,
    );
  });
});
