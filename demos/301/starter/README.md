# Blossom Bank workspace security

This synthetic TypeScript monorepo models the unfinished feature:
**Require SSO for all workspace members.**

The `demo-1` branch intentionally starts with four contract failures while
still typechecking and building. The boundaries are realistic enough to split
into parallel workstreams:

- `apps/admin/` — workspace security setting and administrator copy;
- `services/auth/` — request-time SSO enforcement;
- `services/session/` — existing-session invalidation;
- `services/audit/` — compliance evidence;
- `packages/contracts/` — shared types.

Start with `AGENTS.md`, then read the routed architecture, ADR, invariants, and
verification contract before proposing changes.

Useful commands:

```bash
npm run typecheck
npm run verify:admin
npm run verify:auth
npm run verify:sessions
npm run verify:audit
npm run verify:sso
```
