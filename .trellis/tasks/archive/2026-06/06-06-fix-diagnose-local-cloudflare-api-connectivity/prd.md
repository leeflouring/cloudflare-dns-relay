# Fix Local Cloudflare API Connectivity

## Goal

Diagnose and fix local development requests that report Cloudflare as
unreachable even though the host machine can reach the Cloudflare API.

## Requirements

- Never reuse or log the exposed user token.
- Reproduce the failure with a synthetic token.
- Identify whether inherited proxy environment variables cause the failure.
- Make local startup work without changing global Windows proxy settings.
- Keep deployed Worker behavior unchanged.
- Preserve safe error messages without exposing credentials.

## Acceptance Criteria

- [ ] Host connectivity to the Cloudflare API is verified without credentials.
- [ ] Local Worker connectivity is tested using a fake token.
- [ ] A local request reaches Cloudflare and returns an authentication response
      rather than `UPSTREAM_UNREACHABLE`.
- [ ] Tests, lint, type checking, and build pass.
- [ ] Documentation explains the local proxy behavior if configuration is
      required.

## Definition of Done

- Root cause is documented.
- The local development command uses a repeatable project-scoped solution.
- No sensitive token is written to files, commands, logs, or tests.

## Root Cause

The failure was not caused by the proxy. The client stored the Workers global
`fetch` directly as a constructor default and later invoked it as
`this.fetcher(...)`. Workerd rejected the changed invocation context with
`TypeError: Illegal invocation`. The broad network catch converted that
programming error into `UPSTREAM_UNREACHABLE`.

The fix wraps global fetch in a closure so workerd retains the required native
calling context.

## Out of Scope

- Validating or recovering the exposed token.
- Modifying system-wide proxy settings.
- Deploying to Cloudflare.
