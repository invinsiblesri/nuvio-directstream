# Security policy

## Reporting

Please use GitHub's **private vulnerability reporting** on this repository
(Security → Report a vulnerability). Do not open a public issue for a suspected vulnerability.

Never include real library tokens, header values, signed media URLs, or database credentials in a
report. Use redacted examples.

## Scope

In scope:

- token authentication, hashing, rotation, and 404 parity;
- SSRF bypasses (DNS rebinding, IPv4/IPv6 edge forms, redirects, metadata endpoints);
- header encryption, AAD binding, or leakage of stored header values;
- authorization gaps between libraries;
- proxy response-header injection or cookie leakage;
- XSS/CSRF in the config UI or API.

Out of scope:

- the legality of media a user chooses to add;
- DRM bypass, paywall circumvention, or access-control defeat (not implemented);
- hosting bandwidth/duration limits;
- vulnerabilities in Nuvio, Stremio, Postgres, Next.js, or dependencies that are already public and
  have an upstream fix.

## Design commitments

- The raw token is never stored or logged; only a SHA-256 hex digest is persisted.
- Token comparison is constant-time.
- Unknown, missing, and rotated tokens are indistinguishable from unknown routes.
- Header values are encrypted with AES-256-GCM and bound to the link ID as AAD.
- The SSRF guard resolves, validates, and pins DNS, re-validates every redirect, and blocks
  private/reserved ranges. The test allowlist is gated on `NODE_ENV === "test"`.
- Addon responses set `Referrer-Policy: no-referrer` and `Cache-Control: private, no-store`.

## Supported versions

Only the latest commit on `main` is supported. This is a self-hosted project; deploy the current
release and keep dependencies updated.
