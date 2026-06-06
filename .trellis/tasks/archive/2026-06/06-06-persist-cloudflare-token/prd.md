# Persist Cloudflare token for automatic reconnect

## Goal

Persist the user's Cloudflare API token in the current browser so reopening or
refreshing DNS Relay automatically reconnects without requiring token entry.

## Requirements

- Save the token to origin-scoped browser `localStorage` only after a successful
  connection.
- Automatically reconnect with the saved token after page startup.
- Keep the token out of Worker storage, databases, KV, logs, URLs, templates,
  snapshots, and repository files.
- Replace the existing disconnect action with an explicit disconnect-and-clear
  action that removes the saved token.
- Explain in the UI that browser storage is persistent and readable by anyone
  with access to the browser profile or by compromised same-origin scripts.
- Keep the current request header and snapshot-before-write behavior.
- Update English and Chinese documentation and the security contract.

## Acceptance Criteria

- [x] A successful connection stores the token under a versioned storage key.
- [x] Refreshing the page automatically reconnects and loads zones and records.
- [x] Failed manual connections do not replace a previously valid saved token.
- [x] Disconnect-and-clear removes both active state and persisted credentials.
- [x] Storage failures degrade to the existing manual connection flow.
- [x] UI and documentation accurately describe persistent browser storage.
- [x] Tests, coverage, lint, typecheck, and build pass.

## Definition of Done

- Storage helpers have unit coverage for read, write, clear, malformed, and
  unavailable storage cases.
- Browser verification covers save, refresh restore, and explicit clearing.
- Security documentation explains the localStorage/XSS/browser-profile risk.
- Only task-related files are committed.

## Technical Approach

Create a small token-storage module with safe localStorage access. The DNS hook
will restore once after mount, use the existing `connect` flow for validation,
persist only after success, and expose whether automatic restore is in progress.
The disconnect action will clear storage before resetting active DNS state.

## Decision (ADR-lite)

**Context**: The previous session-only model required the user to paste the
same token after every refresh.

**Decision**: Prefer convenience for this private single-user application by
persisting the token in browser localStorage with an explicit risk warning and
clear action.

**Consequences**: Reopening the app is frictionless, but browser-profile access
or same-origin script compromise can expose the token. Cloudflare Access and a
least-privilege token remain mandatory for deployed use.

## Out of Scope

- Server-side token storage.
- Encryption that depends on a user password or operating-system keychain.
- Multiple saved Cloudflare accounts or tokens.
- OAuth.

## Technical Notes

- React StrictMode can run mount effects twice; automatic restore must be
  guarded.
- Existing storage hook is intended for ordinary JSON application data. Token
  storage uses a dedicated module so credential behavior is explicit and
  independently testable.
- Browser verification used the test token to confirm initial persistence,
  automatic reconnect after reload, explicit disconnect-and-clear, and a final
  reconnect that leaves the browser ready for the next visit.
- Final browser state loaded two zones and 38 records with no local application
  console errors.
