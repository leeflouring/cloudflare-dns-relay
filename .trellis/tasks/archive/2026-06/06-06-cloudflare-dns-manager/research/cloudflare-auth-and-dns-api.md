# Cloudflare Authorization and DNS API Research

## Scope

Research the supported authorization methods, minimum permissions, DNS record
operations, and viable product architectures for a lightweight Cloudflare DNS
management tool.

## Official Findings

### API tokens

- Cloudflare documents API tokens as the preferred API authorization method.
  The Global API key remains supported but is a legacy mechanism and should not
  be offered by the product.
- Cloudflare provides an "Edit zone DNS" token template.
- The minimum useful permissions for this product are:
  - `Zone Read`, to list and identify accessible zones.
  - `DNS Read`, for read-only record access.
  - `DNS Write`, for creating, updating, and deleting records.
- Tokens can be restricted to selected zones, which should be recommended to
  reduce credential blast radius.

### OAuth

- As of April 2026, Cloudflare supports third-party OAuth applications with
  account selection, explicit consent, connected-application management, and
  revocation.
- Cloudflare's OAuth client API supports authorization code and refresh token
  grants, redirect URIs, CORS origins, scopes, and public/private visibility.
- Publishing an OAuth client introduces additional product work: client
  registration, publisher domain verification, callback handling, token
  refresh and revocation, privacy/terms pages, and secure server-side token
  storage.
- OAuth is the strongest long-term experience for a public multi-user product,
  but it is not the lowest-risk way to validate the core DNS workflow.

### DNS API

- The API supports listing, creating, partially updating, overwriting, and
  deleting DNS records.
- Import, export, and batch operations are also available, but are not required
  for a basic CRUD MVP.
- Cloudflare notes record conflicts that the UI must handle, including:
  - A/AAAA records cannot coexist at the same name with a CNAME record.
  - NS records cannot coexist at the same name with other record types.
  - Domain names are returned in Punycode.
- TTL value `1` means automatic. Standard TTL values are generally constrained
  to 60 through 86400 seconds, with plan-specific exceptions.
- Proxy status is meaningful for supported record types such as A, AAAA, and
  CNAME.

### Secret handling

- Cloudflare Workers documentation requires sensitive values such as API tokens
  to use secrets rather than plaintext environment variables.
- A user-supplied token should never be logged, stored in analytics, placed in
  URLs, or persisted unencrypted.

## Comparable Workflow Patterns

### Pattern A: Session-only API token

The user creates a least-privilege token in Cloudflare, enters it into the
tool, and the tool keeps it only for the current session.

- Advantages: fastest MVP, no application OAuth approval flow, easy revocation,
  no long-lived credential database.
- Disadvantages: the user still visits Cloudflare once to create the token and
  must re-enter it after the session ends.

### Pattern B: Encrypted saved API token

The user creates a token once and the application stores an encrypted version
for later sessions.

- Advantages: better repeat-use experience.
- Disadvantages: requires application authentication, encryption key
  management, storage, credential rotation, and a larger security review.

### Pattern C: Cloudflare OAuth

The user authorizes the application through Cloudflare and the application
stores OAuth access and refresh tokens server-side.

- Advantages: best public-product onboarding, explicit consent, account
  selection, and revocation through Cloudflare.
- Disadvantages: highest implementation and operational complexity; requires
  OAuth client publication and lifecycle handling.

## Recommendation

Start with Pattern A as a self-hosted or private single-user web application.
Proxy Cloudflare API requests through the Worker, keep the supplied token
session-only, and recommend a token restricted to `Zone Read` plus `DNS Write`
for selected zones. Preserve an authorization-provider interface so OAuth can
replace or supplement API token input later.

Do not support the Global API key.

## Private Application Access

- Cloudflare Access can protect a self-hosted application, including a
  Cloudflare Worker, as an identity-aware proxy that checks every request.
- As of May 19, 2026, Cloudflare itself can be used as the Access identity
  provider. A policy can restrict access to members of a selected Cloudflare
  account and inherit the account's multi-factor authentication.
- Email one-time PIN remains available and can restrict access to an explicit
  email address, but Cloudflare now recommends Cloudflare account login for
  most applicable cases.
- Building an application password would duplicate authentication,
  session-security, recovery, and rate-limit responsibilities inside the MVP.

Recommendation: document Cloudflare Access as the required production access
layer, using Cloudflare login plus the Cloudflare Account Member selector.
Keep application code free of a second user-account system.

## Official Sources

- https://developers.cloudflare.com/fundamentals/api/get-started/create-token/
- https://developers.cloudflare.com/fundamentals/api/get-started/keys/
- https://developers.cloudflare.com/fundamentals/api/reference/permissions/
- https://developers.cloudflare.com/api/resources/zones/methods/list/
- https://developers.cloudflare.com/api/resources/dns/subresources/records/
- https://developers.cloudflare.com/api/resources/iam/subresources/oauth_clients/
- https://developers.cloudflare.com/api/resources/iam/subresources/oauth_scopes/methods/list
- https://developers.cloudflare.com/changelog/post/2026-04-14-oauth-consent-and-revoke/
- https://developers.cloudflare.com/workers/configuration/secrets/
- https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/
- https://developers.cloudflare.com/cloudflare-one/access-controls/policies/
- https://developers.cloudflare.com/cloudflare-one/changelog/access/
