# Permission profile

This repository activates an interactive development profile:

- sandbox: `workspace-write`
- approvals: `on-request`
- writable scope: the selected repository and its local `.worktrees/`
- hooks: enabled; the SessionStart hook injects a short SSO contract reminder
- command rules: local development is allowed; push, external network tools,
  publishing, and deployment commands are forbidden

The intended workflow stays local. Worktrees, branches, edits, typecheck, and
verification are permitted. External writes require a different, human-approved
release workflow that is intentionally absent from this demo.
