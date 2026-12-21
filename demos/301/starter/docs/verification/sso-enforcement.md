# SSO enforcement verification contract

Contract ID: `auth-sso-enforcement`

Applies when paths under `apps/admin/**`, `services/auth/**`,
`services/session/**`, `services/audit/**`, or `packages/contracts/**` change.

| Rule | Evidence | Command |
| --- | --- | --- |
| `SSO-ADMIN-001` | configured provider, persisted setting, version, copy | `npm run verify:admin` |
| `SSO-AUTH-001` | password-authenticated owner is denied | `npm run verify:auth` |
| `SSO-SESSION-001` | existing password session requires reauthentication | `npm run verify:sessions` |
| `SSO-AUDIT-001` | complete policy-change audit event | `npm run verify:audit` |

Required final checks:

```bash
npm run typecheck
npm run verify:sso
```

Exit criteria:

- all four rules pass;
- TypeScript typecheck passes;
- no verification, ticket, governance, or rule file was weakened;
- the shared public types remain compatible.
