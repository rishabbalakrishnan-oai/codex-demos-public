# ADR-0018 — Enforce SSO at the workspace boundary

Status: accepted

When `requireSso` is enabled, every member must present a verified SAML session
before the auth service permits workspace access.

## Decision

- Enforce centrally in `services/auth`, not only in the admin UI.
- Treat admins and owners exactly like members for this decision.
- Invalidate existing password sessions through `services/session`.
- Reject enablement when no SSO provider is configured.
- Emit an immutable audit event for every actual policy transition.

This is deliberately fail-closed. A missing, password, or unverified SAML
session cannot access an SSO-required workspace.
