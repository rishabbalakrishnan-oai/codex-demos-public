# Authentication architecture

Workspace access is decided in four stages:

1. `apps/admin` changes workspace security configuration.
2. `services/auth` evaluates each request against that configuration.
3. `services/session` decides whether an existing session can remain active.
4. `services/audit` records the configuration transition.

`packages/contracts` owns the data exchanged between those boundaries. The
services are intentionally pure functions so each workstream can be developed
and verified in its own Git worktree.

The auth service is authoritative for request-time access. UI state and session
state must not create role-based exceptions to the SSO policy.
