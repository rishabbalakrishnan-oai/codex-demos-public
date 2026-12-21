# Codex 301 — Demo 1 operator card

Use this short card when the open Codex project is:

```text
./301-demo
```

There is no terminal choreography in the audience-facing flow. Codex plans and
creates the worktrees through the app.

## Prompt 1 — partition the SSO feature

```text
We need to implement: “Require SSO for all workspace members.”

Do not edit files yet. First, inspect the repo structure and create an implementation plan. Break the work into independent workstreams. For each workstream, include:
- objective
- likely files/directories touched
- dependencies on other workstreams
- risk level
- verification checks

Return the plan as a table, then recommend the exact worktrees and branch names we should create.
```

## Prompt 2 — create the worktrees

```text
Create the recommended git worktrees from the plan.

Before running commands:
1. Show the git worktree commands you intend to run.
2. Explain what each worktree is for.
3. Ask for confirmation if any command writes outside the current repo.

Create them under .worktrees/ and use branch names that match the workstream names. Initialize dependencies in each worktree. Do not implement yet. Stop after listing the created worktrees and their purpose.
```

Approve the proposed actions in Codex.

## Prompt 3 — fan out sub-agents

Open the generated admin-UI worktree in a new Codex task and paste:

```text
You are in the sso-admin-ui worktree. Scope: admin settings UI for requiring SSO for all workspace members.

Spawn sub-agents for:
1. Frontend implementation planner
2. Accessibility reviewer
3. UX copy reviewer

Each sub-agent should return:
- files to inspect
- likely changes
- risks
- verification checks
- open questions

Do not edit files until the sub-agents return and you synthesize their recommendations.
```

Show the parallel streams and the parent synthesis, then stop. Continue with
the Goal mode and `codex exec` flow in
[`301-DEMO-RUNBOOK.md`](./301-DEMO-RUNBOOK.md).
