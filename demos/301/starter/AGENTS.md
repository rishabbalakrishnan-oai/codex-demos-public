# Blossom Bank SSO implementation router

## Mission

Implement ticket `SSO-241`: **Require SSO for all workspace members.**
This repository is synthetic and local. Do not push, deploy, publish, or contact
external systems.

## Load the harness before editing

Read these sources in order:

1. `tickets/SSO-241.md`
2. `docs/architecture/auth-overview.md`
3. `docs/decisions/ADR-0018-sso-enforcement.md`
4. `docs/auth/INVARIANTS.md`
5. `docs/verification/sso-enforcement.md`
6. `docs/governance/permission-profiles.md`
7. `.codex/rules/sso-demo.rules`

## Route by workstream

| Workstream | Primary boundary | Focused check |
| --- | --- | --- |
| Admin setting and UX copy | `apps/admin/**` | `npm run verify:admin` |
| Auth middleware | `services/auth/**` | `npm run verify:auth` |
| Session lifecycle | `services/session/**` | `npm run verify:sessions` |
| Audit evidence | `services/audit/**` | `npm run verify:audit` |
| Shared types | `packages/contracts/**` | all affected focused checks |

Keep changes inside one primary boundary per worktree whenever possible. The
shared contract is stable; explain any proposed contract edit before making it.

## Required workflow

1. Plan against the ticket and harness before editing.
2. Use the focused check for the active workstream.
3. Do not edit verification scripts, governance files, or the ticket to make a
   failing implementation pass.
4. Run `npm run typecheck` after implementation changes.
5. Before declaring the feature complete, run `npm run verify:sso`.

The exit condition is: all four SSO rules pass, typecheck passes, and the
public contract in `packages/contracts/src/sso.ts` remains compatible.
