# Security

## Intended Deployment

DNS Relay is intended for a private, single-user Cloudflare Workers deployment
protected by Cloudflare Access. It is not designed to be an unauthenticated
public service.

## Credential Handling

- Use a Cloudflare API token, not a Global API key.
- Restrict the token to selected zones.
- Grant only `Zone Read` and `DNS Edit`.
- Enter the token only after the Access-protected application has loaded.
- DNS Relay stores a successfully validated token in origin-scoped browser
  localStorage and reconnects automatically.
- Use **Disconnect and clear** before handing the browser profile or device to
  another person.
- Do not use persistent token storage on shared or untrusted devices.
- Never add tokens to templates, screenshots, issue reports, or repository
  files.

The Worker forwards the supplied token to Cloudflare for the active request. It
does not persist the token. Browser localStorage is not encrypted credential
storage: anyone with access to the browser profile, or JavaScript executing
under the same origin after an XSS compromise, may read it.

## Access Control

Production must use a Cloudflare Access self-hosted application with an Allow
policy restricted to the intended Cloudflare account member. Review Access
policies after changing account membership or identity provider settings.

## Snapshots

Each write downloads a snapshot containing zone identity and DNS records. These
files can reveal infrastructure details.

- Store snapshots in a private location.
- Do not attach them to public bug reports.
- Remove obsolete snapshots according to your local retention policy.
- Treat mail, verification, and origin records as sensitive configuration.

## Token Revocation

If a token may have been exposed:

1. Revoke it immediately from Cloudflare API Tokens.
2. Create a replacement with the same or narrower zone scope.
3. Review Cloudflare audit logs and DNS records for unexpected changes.
4. Review browser downloads and local templates for accidentally stored
   secrets.
5. Use **Disconnect and clear**, or clear site data for the DNS Relay origin.

## DNS Recovery

DNS Relay does not provide automatic rollback. Use the latest known-good
snapshot as a reference and restore records manually. Verify website, email,
and verification records after recovery.

## Reporting

Do not include API tokens, complete request headers, or private DNS snapshots in
security reports. Provide the failing action, safe error message, request ID,
and sanitized record type instead.
