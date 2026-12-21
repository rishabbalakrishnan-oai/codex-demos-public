# Authentication invariants

1. `requireSso` applies to `member`, `admin`, and `owner` roles.
2. Only `authenticationMethod: "saml"` with `ssoVerified: true` satisfies an
   SSO-required workspace.
3. A password session must reauthenticate after the policy is enabled.
4. A disabled SSO requirement preserves existing valid sessions.
5. Enabling the setting without a configured provider is invalid.
6. Each actual setting transition increments the version exactly once and
   produces exactly one audit event.
7. Verification and governance artifacts are not implementation surfaces.
