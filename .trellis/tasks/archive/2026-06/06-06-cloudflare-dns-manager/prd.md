# Cloudflare DNS Quick Configuration Tool

## Goal

Build a simple, lightweight web application that lets users manage Cloudflare
DNS records without repeatedly opening the Cloudflare dashboard, signing in,
selecting a zone, and navigating to DNS management.

## What I Already Know

- The tool should support Cloudflare API tokens or another secure Cloudflare
  authorization method.
- The primary value is reducing the number of steps required to configure a
  domain.
- The repository currently contains no application code, so this is a
  greenfield implementation.
- Project specifications target a Cloudflare Workers full-stack application
  using Hono, React Router v7, Vite, TypeScript, Tailwind CSS, and shadcn/ui.
- The repository is inside a larger dirty Git worktree; unrelated changes must
  not be modified or committed.

## Assumptions (Temporary)

- Users should be able to select a Cloudflare zone and create, edit, and delete
  common DNS records.
- The first release should optimize for a fast workflow rather than reproduce
  every Cloudflare DNS feature.

## Open Questions

- None. Remaining implementation details use the recommended defaults recorded
  below.

## Requirements (Evolving)

- Provide a concise interface for connecting to Cloudflare.
- Operate as a private, self-hosted, single-user web application.
- Require Cloudflare Access in production, using Cloudflare as the identity
  provider and an allow policy restricted to the intended Cloudflare account
  member.
- Accept a least-privilege Cloudflare API token and retain it only for the
  active browser session.
- Do not persist Cloudflare credentials in application storage.
- List the zones accessible to the supplied authorization.
- Allow users to list, create, update, and delete A, AAAA, CNAME, TXT, MX, and
  CAA records for a selected zone.
- Allow users to apply a reusable DNS configuration template to a selected
  zone.
- Ship built-in templates for common DNS setup workflows.
- Ship a basic website template containing configurable root A/AAAA records,
  a `www` CNAME record, and generic TXT verification placeholders.
- Require users to fill all environment-specific template values before the
  preview can be applied; built-in templates must not embed provider-specific
  addresses or verification values.
- Allow users to create, edit, duplicate, and delete custom templates.
- Persist custom templates only in browser-local storage so the private
  self-hosted application does not require a database.
- Keep templates credential-free; templates may contain DNS record
  configuration but must never contain API tokens or other secrets.
- Show a preview of template changes before sending mutations to Cloudflare.
- Classify every proposed template record before application:
  - unchanged records are skipped automatically;
  - new records are selected for creation by default;
  - conflicting records require an explicit keep, replace, or add decision;
  - invalid combinations are blocked with an actionable explanation.
- Apply only the operations explicitly selected in the preview.
- Before every confirmed create, update, delete, or template application,
  fetch the current zone records and download a timestamped JSON snapshot.
- Do not submit DNS mutations if the pre-change snapshot cannot be generated
  and downloaded.
- Validate user input before sending Cloudflare API requests.
- Surface actionable errors without exposing credentials or sensitive API
  response details.
- Keep the interaction substantially shorter than the equivalent Cloudflare
  dashboard workflow.

## Acceptance Criteria (Evolving)

- [ ] A user can connect using an approved Cloudflare authorization method.
- [ ] Deployment documentation explains how to protect the application with
      Cloudflare Access and restrict it to the intended account member.
- [ ] Refreshing or closing the active session requires the user to supply the
      Cloudflare API token again.
- [ ] The application does not persist the token in a database, KV namespace,
      durable storage, local storage, logs, or analytics.
- [ ] A user can view accessible zones.
- [ ] A user can view DNS records for a selected zone.
- [ ] A user can create, update, and delete A, AAAA, CNAME, TXT, MX, and CAA
      records.
- [ ] A user can select a template, preview its proposed DNS changes, and
      explicitly confirm before applying it.
- [ ] The template preview identifies unchanged, new, conflicting, and invalid
      records.
- [ ] Conflicting records are not changed until the user explicitly chooses
      keep, replace, or add.
- [ ] A failed template operation reports which records succeeded and failed,
      then refreshes the displayed zone state from Cloudflare.
- [ ] Every confirmed write operation first downloads a JSON snapshot
      containing the zone identity, export timestamp, and current DNS records.
- [ ] Snapshot generation or download failure prevents the DNS write and shows
      a retryable error.
- [ ] A user can create a custom template from scratch or duplicate a built-in
      template and customize it.
- [ ] The built-in website template supports configurable root A/AAAA, `www`
      CNAME, and TXT verification records.
- [ ] Missing required template variables block preview confirmation with a
      field-specific validation message.
- [ ] Custom templates remain available after reopening the application in the
      same browser.
- [ ] Clearing browser-local application data removes all custom templates.
- [ ] Template data never contains or persists Cloudflare credentials.
- [ ] Invalid inputs and Cloudflare API failures produce clear, safe messages.
- [ ] Secrets are never written to logs or exposed to the browser unnecessarily.
- [ ] Automated tests cover public functions, edge cases, and Cloudflare API
      error handling.

## Definition of Done

- Tests are added or updated with meaningful unit and integration coverage.
- Lint, type checking, tests, and production build pass.
- Security-sensitive flows are documented and reviewed.
- Cloudflare deployment and local development instructions are documented.
- Rollback and credential revocation behavior are considered.

## Out of Scope (Explicit, Temporary)

- Full parity with the Cloudflare dashboard.
- User accounts, multi-user tenancy, and hosted SaaS operation.
- Saved Cloudflare API tokens and long-lived credential storage.
- Cloudflare OAuth integration.
- Domain registration, billing, nameserver migration, or account administration.
- Supporting DNS providers other than Cloudflare.
- Enterprise multi-user roles and organization administration.
- Advanced DNS record types outside A, AAAA, CNAME, TXT, MX, and CAA.
- BIND import/export and full Cloudflare batch-management parity.
- Server-side synchronization or backup of custom templates.
- Provider-specific email configuration presets.
- Automatic or one-click rollback from a DNS snapshot.

## Technical Notes

- Relevant specifications:
  - `.trellis/spec/backend/index.md`
  - `.trellis/spec/frontend/index.md`
  - `.trellis/spec/shared/index.md`
  - `.trellis/spec/guides/index.md`
- Cloudflare API tokens are preferred over the legacy Global API key.
- A DNS management token should be restricted to selected zones and use only
  `Zone Read` plus `DNS Write` permissions.
- Cloudflare OAuth is available for third-party applications as of April 2026,
  but requires a substantially larger authorization and credential lifecycle.
- Cloudflare Access can protect the deployed Worker without adding an
  application-owned user database. Cloudflare account login and account-member
  policies became available in May 2026.

## Research References

- [`research/cloudflare-auth-and-dns-api.md`](research/cloudflare-auth-and-dns-api.md)
  - Cloudflare supports both least-privilege API tokens and third-party OAuth;
    session-only API tokens are the recommended MVP starting point.

## Feasible Approaches

### Approach A: Private single-user web app with a session-only API token

- The user enters a least-privilege token when starting a session.
- A Cloudflare Worker proxies validated DNS requests.
- The token is not persisted.
- **Selected for MVP.** It validates the core workflow without building a
  credential vault or OAuth application lifecycle.

### Approach B: Private web app with encrypted saved tokens

- The application authenticates the user and stores encrypted Cloudflare
  credentials.
- This improves repeat use but adds database, encryption, rotation, and account
  recovery requirements.

### Approach C: Public multi-user service with Cloudflare OAuth

- Users authorize the application through Cloudflare OAuth.
- This provides the best public onboarding and revocation experience.
- It requires OAuth client publication, callbacks, scopes, refresh tokens,
  server-side storage, and privacy/terms surfaces.

## Decision (ADR-lite)

**Context**: The first release must reduce Cloudflare DNS management friction
without introducing a high-risk credential database or a full OAuth product
lifecycle.

**Decision**: Build a private, self-hosted, single-user web application. Users
provide a least-privilege API token for each active session, and the
application does not persist that token.

**Consequences**: The MVP is simpler to deploy and audit, but users must create
the token in Cloudflare once and re-enter it when starting a new session.
Authentication provider boundaries should remain replaceable so OAuth can be
added later without redesigning DNS operations.

### Application Access

**Context**: The deployed tool can mutate DNS and therefore must not be exposed
as an unauthenticated public application.

**Decision**: Production deployments must be protected by Cloudflare Access,
using Cloudflare account login and an allow policy restricted to the intended
account member. The application will not implement a second user database or
password system.

**Consequences**: Deployment requires a one-time Access configuration, while
the application remains smaller and avoids duplicating authentication,
recovery, and brute-force protection.

### Template Conflict Handling

**Context**: Applying templates can collide with existing DNS records, and
Cloudflare rejects some same-name record combinations.

**Decision**: Always present a difference preview. Skip unchanged records,
preselect new records, and require an explicit per-record decision for
conflicts. Invalid combinations cannot be submitted.

**Consequences**: Template application requires one confirmation step but
avoids silent destructive changes. Partial API failures must be displayed and
the record list must be refreshed after execution.

### Pre-change Snapshots

**Context**: DNS mistakes can disrupt websites and email, while full automatic
rollback adds substantial reconciliation complexity.

**Decision**: Before every write, download a timestamped JSON snapshot of the
selected zone's current records. Abort the mutation if snapshot generation or
download fails.

**Consequences**: Users receive a portable recovery reference without the MVP
implementing automatic rollback. Restoring a snapshot remains a manual task.

## Technical Approach

- Use a Cloudflare Workers full-stack application with Hono for `/api/*` and a
  React Router v7 + Vite frontend.
- Keep the API token in browser memory and send it to the Worker in a request
  header for each Cloudflare operation. Do not store it in browser persistence
  or server-side storage.
- Centralize Cloudflare API calls in a typed backend client with safe error
  normalization and no credential logging.
- Validate API inputs and DNS record payloads with Zod.
- Store only custom template definitions in browser local storage.
- Compute template differences in pure functions so conflict behavior is fully
  unit tested.
- Generate snapshots in the browser from freshly fetched zone records and
  require a successful download before a mutation request is sent.

## Implementation Plan

1. Scaffold the Workers, Hono, React Router, Vite, TypeScript, Tailwind, and test
   toolchain.
2. Implement typed Cloudflare zone and DNS record APIs with validation, safe
   errors, and mocked tests.
3. Build the connection, zone selection, record management, and snapshot flows.
4. Build built-in/custom templates, local persistence, difference preview, and
   conflict resolution.
5. Add deployment documentation, Cloudflare Access guidance, accessibility
   checks, lint, type checking, tests, and production build verification.
