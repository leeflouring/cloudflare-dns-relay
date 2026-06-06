# Cloudflare DNS Session Contract

## 1. Scope / Trigger

Use this contract whenever changing the Cloudflare DNS proxy, browser session
credential handling, record mutations, snapshots, or template application.
These behaviors cross the React UI, Hono API, Cloudflare REST API, and browser
download boundary.

## 2. Signatures

Frontend requests:

```text
GET    /api/cloudflare/zones
GET    /api/cloudflare/zones/:zoneId/records
POST   /api/cloudflare/zones/:zoneId/records
PATCH  /api/cloudflare/zones/:zoneId/records/:recordId
DELETE /api/cloudflare/zones/:zoneId/records/:recordId
```

Every request uses:

```text
X-Cloudflare-Api-Token: <browser-saved API token>
```

Supported mutation input:

```typescript
type DnsRecordInput = {
  type: "A" | "AAAA" | "CNAME" | "TXT" | "MX" | "CAA";
  name: string;
  content: string;
  ttl: 1 | number;
  proxied: boolean;
  priority?: number;
  comment?: string;
};
```

## 3. Contracts

- After a successful connection, the API token is stored under the versioned
  DNS Relay localStorage key and is restored once on page startup.
- The token must not enter Worker storage, databases, KV, logs, URLs, templates,
  analytics, snapshots, or repository files.
- Disconnect-and-clear removes both active React state and the localStorage
  value.
- Storage failures fall back to a memory-only connection without blocking DNS
  operations.
- `zoneId` and `recordId` are 32-character hexadecimal identifiers.
- TTL is `1` for automatic or an integer from `60` through `86400`.
- Only A, AAAA, and CNAME records may set `proxied: true`.
- MX records require an integer priority from `0` through `65535`.
- Before every confirmed write, the browser fetches current records and starts
  a JSON snapshot download. The mutation is not called if this step throws.
- Template conflicts require an explicit keep, replace, or add choice. Invalid
  CNAME/NS combinations are never converted into operations.
- Custom templates and the API token use separate versioned localStorage keys.
- Production access is provided by Cloudflare Access, not application-owned
  user accounts.

## 4. Validation & Error Matrix

| Condition | Required result |
| --- | --- |
| Missing, short, or oversized token | HTTP 401, safe token-required message |
| Invalid zone or record identifier | HTTP 400 |
| Invalid DNS payload | HTTP 400 with field-level validation details |
| Cloudflare 401 | HTTP 401, `INVALID_TOKEN` |
| Cloudflare 403 | HTTP 403, `INSUFFICIENT_PERMISSION` |
| Cloudflare 429 | HTTP 429, `RATE_LIMITED` |
| Network failure | HTTP 502, `UPSTREAM_UNREACHABLE` |
| Malformed upstream response | HTTP 502, no raw response body |
| Snapshot generation/download throws | Abort the DNS mutation |
| Unresolved template variable | Disable template confirmation |
| CNAME with a different same-name type | Mark invalid |
| Same-name, same-type single-value change | Mark conflict |

## 5. Good / Base / Bad Cases

- Good: a selected-zone token lists zones, downloads a fresh snapshot, and then
  creates one validated A record.
- Base: an unchanged template record is skipped and no mutation is generated.
- Bad: a CNAME proposed at a name already containing an A record is blocked as
  invalid.
- Bad: a rejected snapshot download still followed by a mutation violates this
  contract.
- Bad: persisting a token before Cloudflare validates it can overwrite a
  working saved credential with an invalid value.
- Bad: hiding the localStorage and same-origin script risks from the operator
  violates this contract.

## 6. Tests Required

- Unit test record-name normalization, variable resolution, every diff kind,
  and conflict operation preparation.
- Unit test snapshot schema, filename generation, click, cleanup, and absence
  of credentials.
- Unit test frontend API token header and safe error propagation.
- Mock Cloudflare fetch calls and assert Authorization headers, payload
  filtering, record mapping, and normalized failures.
- Exercise every Hono CRUD route, invalid identifiers, invalid record payloads,
  missing tokens, upstream permission failures, and JSON 404 responses.
- Browser-check token restoration after reload, disconnect-and-clear, dialog
  keyboard behavior, mobile horizontal overflow, and browser error logs.

## 7. Wrong vs Correct

### Wrong

```typescript
storeCloudflareToken(token);
await fetchZones(token);
```

This overwrites the saved credential before Cloudflare validates the new token.

### Correct

```typescript
const zones = await fetchZones(token);
await loadRecords(token, zones[0]);
storeCloudflareToken(token);
```

Persist only after the connection flow succeeds. Keep snapshot failure capable
of preventing each later DNS mutation.

## Persistent Browser Credential Risk

Browser localStorage is origin-scoped but not encrypted. Anyone with access to
the browser profile, and any JavaScript that executes under the DNS Relay
origin after an XSS compromise, can read the token. Deployed instances must use
Cloudflare Access, avoid third-party scripts, require least-privilege API
tokens, and expose an explicit disconnect-and-clear action.

## Cloudflare Workers Fetch Binding

Do not store the Workers global `fetch` function directly as a default instance
method and then invoke it through `this`.

```typescript
// Wrong: workerd sees an incorrect `this` reference.
constructor(private readonly fetcher: typeof fetch = fetch) {}
await this.fetcher(url, init);

// Correct: the closure invokes the Workers global with its native context.
const defaultFetcher: typeof fetch = (input, init) => fetch(input, init);
constructor(private readonly fetcher: typeof fetch = defaultFetcher) {}
await this.fetcher(url, init);
```

The wrong form throws `TypeError: Illegal invocation` in workerd. If a broad
network catch wraps that error, the UI can misleadingly report Cloudflare as
unreachable. Keep a regression test that constructs the client without a
custom fetcher and verifies the global fetch path.

## Nullable Cloudflare Response Fields

Cloudflare may return `null` for optional DNS record fields instead of omitting
them. For example, records without a comment currently use `comment: null`.
Model the upstream wire format accurately, then normalize nullable values to
the application's optional representation before validating the public API
output.

```typescript
const upstreamRecordSchema = z.object({
  comment: z.string().nullable().optional(),
});

return dnsRecordSchema.parse({
  comment: value.comment ?? undefined,
});
```

Do not loosen the application-facing schema to accept arbitrary nulls. Keep
the compatibility handling at the Cloudflare client boundary and cover each
known nullable field with a regression test.
