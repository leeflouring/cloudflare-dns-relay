import type {
  ApiError,
  DeleteRecordOutput,
  DnsRecordInput,
  ListRecordsOutput,
  ListZonesOutput,
  RecordOutput,
} from "@worker/routes/cloudflare/types";

type ApiRequestOptions = {
  token: string;
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
};

function isApiError(value: unknown): value is ApiError {
  return (
    typeof value === "object" &&
    value !== null &&
    "success" in value &&
    value.success === false &&
    "error" in value &&
    typeof value.error === "string"
  );
}

async function requestApi<T>(
  path: string,
  options: ApiRequestOptions,
): Promise<T> {
  const response = await fetch(path, {
    method: options.method ?? "GET",
    headers: {
      "Content-Type": "application/json",
      "X-Cloudflare-Api-Token": options.token,
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });

  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    if (isApiError(body)) {
      throw new Error(body.error);
    }
    throw new Error(`Request failed with status ${String(response.status)}.`);
  }

  return body as T;
}

export function fetchZones(token: string): Promise<ListZonesOutput> {
  return requestApi<ListZonesOutput>("/api/cloudflare/zones", { token });
}

export function fetchRecords(
  token: string,
  zoneId: string,
): Promise<ListRecordsOutput> {
  return requestApi<ListRecordsOutput>(
    `/api/cloudflare/zones/${encodeURIComponent(zoneId)}/records`,
    { token },
  );
}

export function createDnsRecord(
  token: string,
  zoneId: string,
  input: DnsRecordInput,
): Promise<RecordOutput> {
  return requestApi<RecordOutput>(
    `/api/cloudflare/zones/${encodeURIComponent(zoneId)}/records`,
    { token, method: "POST", body: input },
  );
}

export function updateDnsRecord(
  token: string,
  zoneId: string,
  recordId: string,
  input: DnsRecordInput,
): Promise<RecordOutput> {
  return requestApi<RecordOutput>(
    `/api/cloudflare/zones/${encodeURIComponent(zoneId)}/records/${encodeURIComponent(recordId)}`,
    { token, method: "PATCH", body: input },
  );
}

export function deleteDnsRecord(
  token: string,
  zoneId: string,
  recordId: string,
): Promise<DeleteRecordOutput> {
  return requestApi<DeleteRecordOutput>(
    `/api/cloudflare/zones/${encodeURIComponent(zoneId)}/records/${encodeURIComponent(recordId)}`,
    { token, method: "DELETE" },
  );
}
