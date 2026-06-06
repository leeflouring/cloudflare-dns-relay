import type { ContentfulStatusCode } from "hono/utils/http-status";
import { z } from "zod";

import {
  dnsRecordSchema,
  zoneSchema,
  type DnsRecord,
  type DnsRecordInput,
  type Zone,
} from "../types";

const CLOUDFLARE_API_BASE_URL = "https://api.cloudflare.com/client/v4";
const defaultFetcher: typeof fetch = (input, init) => fetch(input, init);

const cloudflareErrorSchema = z.object({
  code: z.number().optional(),
  message: z.string().optional(),
});

const cloudflareEnvelopeSchema = z.object({
  success: z.boolean(),
  errors: z.array(cloudflareErrorSchema).default([]),
  messages: z.array(cloudflareErrorSchema).default([]),
  result: z.unknown().optional(),
});

const upstreamZoneSchema = z.object({
  id: z.string(),
  name: z.string(),
  status: z.string().default("unknown"),
  account: z
    .object({
      name: z.string().optional(),
    })
    .optional(),
});

const upstreamRecordSchema = z.object({
  id: z.string(),
  type: z.string(),
  name: z.string(),
  content: z.string().optional(),
  ttl: z.number().int().positive().default(1),
  proxied: z.boolean().optional(),
  proxiable: z.boolean().optional(),
  priority: z.number().int().min(0).max(65535).optional(),
  comment: z.string().nullable().optional(),
  created_on: z.string().optional(),
  modified_on: z.string().optional(),
  data: z.record(z.string(), z.unknown()).optional(),
});

export class CloudflareApiError extends Error {
  public constructor(
    message: string,
    public readonly status: ContentfulStatusCode,
    public readonly code: string,
  ) {
    super(message);
    this.name = "CloudflareApiError";
  }
}

function normalizeCloudflareError(
  status: number,
  errors: Array<z.infer<typeof cloudflareErrorSchema>>,
): CloudflareApiError {
  if (status === 401) {
    return new CloudflareApiError(
      "The API token is invalid or expired.",
      401,
      "INVALID_TOKEN",
    );
  }

  if (status === 403) {
    return new CloudflareApiError(
      "The API token does not have permission for this zone or operation.",
      403,
      "INSUFFICIENT_PERMISSION",
    );
  }

  if (status === 429) {
    return new CloudflareApiError(
      "Cloudflare rate limit reached. Wait briefly and retry.",
      429,
      "RATE_LIMITED",
    );
  }

  const upstreamMessage = errors.find((item) => item.message)?.message;
  const safeStatus: ContentfulStatusCode =
    status === 400 ||
    status === 404 ||
    status === 405 ||
    status === 409 ||
    status === 422
      ? status
      : 502;
  return new CloudflareApiError(
    upstreamMessage ?? "Cloudflare could not complete the request.",
    safeStatus,
    "CLOUDFLARE_API_ERROR",
  );
}

function toZone(value: z.infer<typeof upstreamZoneSchema>): Zone {
  return zoneSchema.parse({
    id: value.id,
    name: value.name,
    status: value.status,
    accountName: value.account?.name ?? "Cloudflare account",
  });
}

function toRecord(value: z.infer<typeof upstreamRecordSchema>): DnsRecord {
  const fallbackContent =
    value.data === undefined ? "" : JSON.stringify(value.data);

  return dnsRecordSchema.parse({
    id: value.id,
    type: value.type,
    name: value.name,
    content: value.content ?? fallbackContent,
    ttl: value.ttl,
    proxied: value.proxied ?? false,
    proxiable: value.proxiable ?? false,
    priority: value.priority,
    comment: value.comment ?? undefined,
    createdOn: value.created_on,
    modifiedOn: value.modified_on,
  });
}

function toUpstreamRecordInput(input: DnsRecordInput): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    type: input.type,
    name: input.name,
    content: input.content,
    ttl: input.ttl,
  };

  if (input.comment !== undefined && input.comment !== "") {
    payload.comment = input.comment;
  }

  if (
    input.type === "A" ||
    input.type === "AAAA" ||
    input.type === "CNAME"
  ) {
    payload.proxied = input.proxied;
  }

  if (input.type === "MX") {
    payload.priority = input.priority;
  }

  return payload;
}

export class CloudflareClient {
  public constructor(
    private readonly token: string,
    private readonly fetcher: typeof fetch = defaultFetcher,
  ) {}

  public async listZones(): Promise<Zone[]> {
    const result = await this.request(
      "/zones?per_page=50&order=name&direction=asc",
      { method: "GET" },
      z.array(upstreamZoneSchema),
    );
    return result.map(toZone);
  }

  public async listRecords(zoneId: string): Promise<DnsRecord[]> {
    const result = await this.request(
      `/zones/${encodeURIComponent(zoneId)}/dns_records?per_page=5000&order=name&direction=asc`,
      { method: "GET" },
      z.array(upstreamRecordSchema),
    );
    return result.map(toRecord);
  }

  public async createRecord(
    zoneId: string,
    input: DnsRecordInput,
  ): Promise<DnsRecord> {
    const result = await this.request(
      `/zones/${encodeURIComponent(zoneId)}/dns_records`,
      {
        method: "POST",
        body: JSON.stringify(toUpstreamRecordInput(input)),
      },
      upstreamRecordSchema,
    );
    return toRecord(result);
  }

  public async updateRecord(
    zoneId: string,
    recordId: string,
    input: DnsRecordInput,
  ): Promise<DnsRecord> {
    const result = await this.request(
      `/zones/${encodeURIComponent(zoneId)}/dns_records/${encodeURIComponent(recordId)}`,
      {
        method: "PATCH",
        body: JSON.stringify(toUpstreamRecordInput(input)),
      },
      upstreamRecordSchema,
    );
    return toRecord(result);
  }

  public async deleteRecord(
    zoneId: string,
    recordId: string,
  ): Promise<string> {
    const result = await this.request(
      `/zones/${encodeURIComponent(zoneId)}/dns_records/${encodeURIComponent(recordId)}`,
      { method: "DELETE" },
      z.object({ id: z.string() }),
    );
    return result.id;
  }

  private async request<T>(
    path: string,
    init: RequestInit,
    resultSchema: z.ZodType<T>,
  ): Promise<T> {
    let response: Response;

    try {
      const headers = new Headers(init.headers);
      headers.set("Authorization", `Bearer ${this.token}`);
      headers.set("Content-Type", "application/json");
      response = await this.fetcher(`${CLOUDFLARE_API_BASE_URL}${path}`, {
        ...init,
        headers,
      });
    } catch {
      throw new CloudflareApiError(
        "Cloudflare is unreachable. Check the network connection and retry.",
        502,
        "UPSTREAM_UNREACHABLE",
      );
    }

    const rawBody: unknown = await response.json().catch(() => null);
    const envelopeResult = cloudflareEnvelopeSchema.safeParse(rawBody);

    if (!envelopeResult.success) {
      throw new CloudflareApiError(
        "Cloudflare returned an unexpected response.",
        502,
        "INVALID_UPSTREAM_RESPONSE",
      );
    }

    if (!response.ok || !envelopeResult.data.success) {
      throw normalizeCloudflareError(
        response.status,
        envelopeResult.data.errors,
      );
    }

    const parsedResult = resultSchema.safeParse(envelopeResult.data.result);
    if (!parsedResult.success) {
      throw new CloudflareApiError(
        "Cloudflare returned data in an unsupported format.",
        502,
        "INVALID_UPSTREAM_DATA",
      );
    }

    return parsedResult.data;
  }
}
