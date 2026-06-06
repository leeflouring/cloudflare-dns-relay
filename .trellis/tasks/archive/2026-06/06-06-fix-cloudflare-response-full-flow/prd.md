# Fix unsupported Cloudflare response and verify the full DNS flow

## Goal

Accept valid Cloudflare DNS responses that contain nullable optional fields,
then verify the local application end to end with the user-provided test token.

## Requirements

- Accept `null` for optional upstream DNS record fields that Cloudflare returns
  as nullable, while keeping the application's normalized output unchanged.
- Do not log, persist, commit, or expose the API token.
- Verify zone listing and DNS record listing through the local application.
- Verify create, update, and delete with one uniquely named temporary TXT
  record, then confirm that no test record remains.
- Do not modify or delete any pre-existing DNS record.
- Preserve the existing snapshot-before-write browser behavior.
- Keep record form input stable when React clears synthetic event targets.

## Acceptance Criteria

- [x] A Cloudflare record with `comment: null` maps to `comment: undefined`.
- [x] Existing string comments remain unchanged.
- [x] Local connection succeeds and lists the token's zones.
- [x] The selected zone's DNS records load successfully.
- [x] A temporary TXT record can be created, updated, and deleted.
- [x] A final read confirms that the temporary record no longer exists.
- [x] Switching record type and editing every form field does not crash.
- [x] Lint, typecheck, unit tests, coverage, and production build pass.
- [x] No credential appears in tracked files or logs.

## Definition of Done

- Regression tests cover nullable upstream fields.
- Full local browser/API workflow is completed.
- Relevant Cloudflare response compatibility knowledge is recorded in specs.
- Only task-related files are committed.

## Technical Approach

Normalize nullable optional Cloudflare fields at the upstream boundary. The
upstream Zod schema will accept Cloudflare's `null`, and `toRecord` will convert
it to the application's existing optional representation. Use a unique TXT
record for reversible mutation testing.

## Decision (ADR-lite)

**Context**: Cloudflare returns `comment: null` when a DNS record has no
comment, but the client accepted only a string or an omitted property.

**Decision**: Model Cloudflare's wire format accurately and normalize it before
validating the application-facing record.

**Consequences**: The UI contract remains stable, valid Cloudflare data no
longer fails as unsupported, and future nullable upstream fields must be
handled at the same boundary.

## Out of Scope

- Changing existing DNS records.
- Persisting the test token.
- Broadening the set of editable DNS record types.
- Deploying to production.

## Technical Notes

- Reproduction returned two zones.
- The first selected zone returned 38 records.
- All inspected records used `comment: null`.
- Full-flow testing exposed deferred reads of React `event.currentTarget` in
  record form state updaters; React 19 can clear the target before the updater
  runs.
- The in-app browser cannot receive downloads. Its failed snapshot download
  correctly prevented the UI mutation. CRUD was therefore verified through
  the same local API proxy with a temporary TXT record and a final absence
  check.
- Verification result: two zones, 38 records before and after cleanup; create
  returned 201, update returned 200, and delete returned 200.
- Relevant files:
  `worker/routes/cloudflare/lib/cloudflare-client.ts`,
  `worker/routes/cloudflare/lib/cloudflare-client.test.ts`.
