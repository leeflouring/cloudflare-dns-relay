# DNS Relay

[English](./README.md) | [简体中文](./README.zh-CN.md)

DNS Relay is a private, lightweight Cloudflare DNS control surface. It removes
the repeated dashboard navigation required for common DNS changes while keeping
credentials local to the operator's browser.

## Features

- Connect with a least-privilege Cloudflare API token.
- Save the token in the current browser and reconnect automatically on reopen.
- Clear the saved token explicitly with **Disconnect and clear**.
- List accessible zones and manage A, AAAA, CNAME, TXT, MX, and CAA records.
- Search and filter records.
- Download a fresh timestamped JSON snapshot before every write.
- Preview reusable template changes before applying them.
- Classify template records as unchanged, new, conflicting, or invalid.
- Create, edit, duplicate, and delete browser-local custom templates.
- Run as one Cloudflare Worker with static assets and a Hono API proxy.

## Comparison with Similar Projects

The following comparison focuses on DNS management. It reflects capabilities
stated in each project's public documentation as checked on June 6, 2026.
"Not documented" means the upstream README or product description does not
state the capability; it does not prove that the capability is impossible.

| Project | DNS management focus | Documented record management | Credential model | Deployment | Templates and change preview | Pre-write snapshot |
| --- | --- | --- | --- | --- | --- | --- |
| **DNS Relay** | Fast, safety-oriented manual DNS management | Zones; search/filter; CRUD for A, AAAA, CNAME, TXT, MX, CAA | Token persists in origin-scoped browser localStorage until explicitly cleared | Cloudflare Worker; no database or Docker required | Reusable local templates, variables, four-state diff, explicit conflict decisions | Required before every write |
| [Dashflare](https://github.com/SukkaW/dashflare) | Broad unofficial Cloudflare dashboard | Zones; search/filter; DNS CRUD with broad record-type support | Cloudflare API-backed dashboard; session storage behavior is not documented in its README | Web application build | Not documented | Not documented |
| [CFMan-UI](https://github.com/morkid/cfmanui) | Simple Cloudflare DNS administration | Zones; CRUD for A, AAAA, CNAME, TXT, MX; cache purge | Token configured in `.env.local` or a Docker environment variable | Yarn or Docker | Not documented | Not documented |
| [One-file Cloudflare DNS UI](https://gist.github.com/pabloko/2914470a8957c125e838bea1d330d2e8) | Minimal single-file DNS UI and API proxy | Zone enumeration; record create/edit; cache purge | API token used by a local Node.js reverse proxy | Single Node.js file | Not documented | Not documented |
| [Cloudflare DDNS UI](https://hub.docker.com/r/martijnf/cloudflare-ddns-ui) | Dynamic DNS and public-IP synchronization | Automatic updates plus manual record creation, deletion, and management | Token-based configuration persisted with application config | Docker or Kubernetes with config/log volumes | Not documented | Not documented |
| [DockFlare](https://github.com/ChrispyBacon-dev/DockFlare) | Docker, Tunnel, Access, ingress, and DNS automation | Desired-state DNS automation, manual rules, advanced DNS/DKIM | Persisted and encrypted platform configuration | Docker Compose with multiple supporting services | Reconciliation and broader backup/restore workflows | Not the same per-write browser snapshot model |

### Why DNS Relay Exists

Existing projects cover several adjacent needs well:

- **Dashflare** is a better fit when you want a broader replacement for parts of
  the Cloudflare dashboard and more DNS record types.
- **CFMan-UI** and the **one-file UI** are useful when minimal self-hosting is
  more important than browser-local credentials, templates, or write safeguards.
- **Cloudflare DDNS UI** is designed primarily for automatically tracking a
  changing public IP.
- **DockFlare** is substantially more capable for Docker and Cloudflare Tunnel
  orchestration, but also operates as a larger control plane.

DNS Relay deliberately stays narrower: common DNS CRUD, browser-local credentials,
mandatory recovery snapshots, and previewed template application in a single
Cloudflare Worker.

## Security Model

This application is designed for private, single-user deployment.

- The Cloudflare API token is sent from the browser to the same-origin Worker in
  the `X-Cloudflare-Api-Token` header.
- After a successful connection, the token is stored in origin-scoped
  localStorage so the browser can reconnect automatically.
- The token is not written to Worker storage, a database, KV, logs, URLs,
  analytics, templates, or snapshots.
- Browser-profile access or compromised same-origin JavaScript can read the
  saved token. Use a trusted device, Cloudflare Access, and a least-privilege
  token.
- Custom DNS templates are stored in localStorage and must not contain secrets.
- Production deployments must be protected by Cloudflare Access.
- The application intentionally does not implement its own accounts, passwords,
  saved credentials, or automatic rollback.

See [SECURITY.md](./SECURITY.md) for operational guidance.

## API Token

Create a token from the
[Cloudflare API Tokens page](https://dash.cloudflare.com/profile/api-tokens).
Use only the zones that this tool needs to manage.

Recommended zone permissions:

- `Zone / Zone / Read`
- `Zone / DNS / Edit`

Cloudflare documents API tokens as the preferred API authorization method.
Do not use a Global API key.

References:

- [Create an API token](https://developers.cloudflare.com/fundamentals/api/get-started/create-token/)
- [API token permissions](https://developers.cloudflare.com/fundamentals/api/reference/permissions/)
- [DNS records API](https://developers.cloudflare.com/api/resources/dns/subresources/records/)

## Local Development

Requirements:

- Node.js 22 or later
- pnpm 10

```bash
pnpm install
pnpm dev
```

Open the local URL shown by Vite. API calls are handled by the Worker through
the Cloudflare Vite plugin.

## Quality Checks

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm test:coverage
pnpm build
```

Coverage thresholds apply to the Cloudflare API proxy, snapshot generation,
frontend API client, and template rules.

## Deploy

Authenticate Wrangler and deploy:

```bash
pnpm exec wrangler login
pnpm deploy
```

No Cloudflare API token is configured as a Worker secret because the user
supplies a browser-local token at runtime.

The Cloudflare Vite plugin builds the React assets and Worker together. Static
assets are configured as a single-page application, while `/api/*` requests run
through Hono.

Reference:

- [Cloudflare Workers Vite static assets](https://developers.cloudflare.com/workers/vite-plugin/reference/static-assets/)

## Protect the Deployment with Cloudflare Access

Do not leave the deployed Worker publicly reachable.

1. In Cloudflare Zero Trust, add Cloudflare as an identity provider.
2. Enable the option that restricts authentication to members of the intended
   Cloudflare account.
3. Create a self-hosted Access application for the Worker or its custom domain.
4. Add an Allow policy using the `Cloudflare Account Member` selector.
5. Select only the intended account and avoid broad bypass policies.
6. Verify the application in a private browser window before using a DNS token.

References:

- [Cloudflare as an identity provider](https://developers.cloudflare.com/cloudflare-one/integrations/identity-providers/cloudflare/)
- [Access applications](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/)
- [Access policies](https://developers.cloudflare.com/cloudflare-one/access-controls/policies/)

## Snapshot and Recovery

Before every create, update, delete, or template application, DNS Relay:

1. Fetches the latest records from Cloudflare.
2. Generates a versioned JSON snapshot.
3. Starts a browser download.
4. Sends the DNS mutation only after snapshot generation succeeds.

The snapshot is a recovery reference, not an automatic rollback artifact.
Restore records manually through DNS Relay, the Cloudflare dashboard, or the
Cloudflare API.

## Architecture

```text
Browser
  ├─ React UI
  ├─ API token in localStorage and memory
  ├─ custom templates in localStorage
  └─ pre-change JSON downloads
        │ same-origin /api/*
        ▼
Cloudflare Worker
  ├─ Hono routing
  ├─ Zod validation
  ├─ safe structured errors
  └─ Cloudflare REST API proxy
```

## Supported Scope

The MVP does not include OAuth, server-side credential storage, multiple saved
accounts, other DNS providers, BIND import/export, advanced record types, or
one-click rollback.
