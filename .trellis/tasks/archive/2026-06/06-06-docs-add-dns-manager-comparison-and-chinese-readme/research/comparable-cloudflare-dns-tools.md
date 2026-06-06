# Comparable Cloudflare DNS Tools

Research checked on June 6, 2026. Comparisons use features stated in each
project's public README or Docker Hub description.

## Dashflare

- Source: https://github.com/SukkaW/dashflare
- Unofficial React-based Cloudflare dashboard.
- Documents zone listing, DNS record listing/editing/deletion, broad record
  type support, and search/filter.
- Also covers SSL, cache purge, ETag, and per-hostname TLS.
- Public README does not document pre-write snapshots or reusable DNS
  configuration templates.

## CFMan-UI

- Source: https://github.com/morkid/cfmanui
- Simple Cloudflare DNS administration UI.
- Documents zone listing, DNS CRUD, cache purge, and A/AAAA/CNAME/TXT/MX.
- Token is supplied through `.env.local` or a Docker environment variable.
- Public README does not document pre-write snapshots or template diff
  previews.

## One-file Cloudflare DNS UI

- Source: https://gist.github.com/pabloko/2914470a8957c125e838bea1d330d2e8
- One-file Node.js Cloudflare DNS manager.
- Documents API-token authentication, zone enumeration, DNS record editing and
  creation, and cache purge.
- Uses a Node.js reverse proxy.
- Public documentation does not describe templates or snapshots.

## Cloudflare DDNS UI

- Source: https://hub.docker.com/r/martijnf/cloudflare-ddns-ui
- Self-hosted DDNS updater with a web dashboard.
- Documents token integration, automatic public-IP updates, and manual record
  creation/deletion/management.
- Deploys through Docker or Kubernetes and persists config/logs in volumes.
- Its primary focus is dynamic DNS rather than general-purpose safe manual DNS
  configuration.

## DockFlare

- Source: https://github.com/ChrispyBacon-dev/DockFlare
- Self-hosted Cloudflare Tunnel, DNS, Access, and ingress automation platform.
- Reconciles desired state from Docker labels, manual rules, and remote agents.
- Includes advanced DNS/DKIM and backup/restore within a significantly broader
  operational platform.
- Best fit for container and tunnel automation, not a minimal DNS-only console.

## Positioning

DNS Relay is intentionally narrower:

- common DNS CRUD rather than a full Cloudflare dashboard;
- session-only browser-memory API tokens;
- mandatory fresh JSON snapshot before every write;
- reusable local templates with variable resolution;
- per-record diff classification and explicit conflict decisions;
- native Cloudflare Workers deployment without a database or Docker runtime.
