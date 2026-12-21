# 301 — SSO parallel work and advanced execution

The live story has three moments:

1. Codex app parallel planning, worktrees, and sub-agent fan-out;
2. interactive Codex CLI Goal mode;
3. one direct non-interactive `codex exec` handoff.

## Trainer preparation

Before the session, prepare the paired repositories from the toolkit root:

```bash
npm run demo -- 301 prepare
```

Open `301-demo/` in the Codex app. Reserve `301-demo-complete/` for the CLI
portion. Both begin on the intentionally unfinished `demo-1` branch.

Trust the project and review the local SessionStart hook before presenting. The
hook only loads a concise SSO contract reminder.

## Repository story

Ticket `SSO-241` asks Blossom Bank to require SSO for every workspace member.
The context harness is deliberately visible:

- `AGENTS.md`
- `docs/architecture/auth-overview.md`
- `docs/decisions/ADR-0018-sso-enforcement.md`
- `docs/auth/INVARIANTS.md`
- `docs/verification/sso-enforcement.md`
- `docs/governance/permission-profiles.md`
- `.codex/config.toml`, `.codex/hooks.json`, and `.codex/rules/sso-demo.rules`

The implementation boundaries are admin settings, authentication enforcement,
session lifecycle, and audit evidence. Focused checks exist behind the scenes,
but the presenter should let Codex discover and run them.

# Demo 1 — Codex app: parallel work

## Prompt 1 — plan independent workstreams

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

Pause on the plan and discuss why the workstreams can proceed independently.

## Prompt 2 — create the worktrees

```text
Create the recommended git worktrees from the plan.

Before running commands:
1. Show the git worktree commands you intend to run.
2. Explain what each worktree is for.
3. Ask for confirmation if any command writes outside the current repo.

Create them under .worktrees/ and use branch names that match the workstream names. Initialize dependencies in each worktree. Do not implement yet. Stop after listing the created worktrees and their purpose.
```

Approve the actions in Codex. Do not manually reproduce them in a terminal.

## Prompt 3 — launch sub-agents in one worktree

Open the generated admin-UI worktree in a new Codex task:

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

Show the parallel streams and parent synthesis. Stop before implementation; the
learning objective is decomposition and orchestration.

# Demo 2 — Codex CLI: Goal mode and Codex exec

From a terminal, enter the independent repository and start Codex:

```bash
# From the toolkit root
cd ./301-demo-complete
codex
```

## Goal mode

Inside the interactive CLI, enter:

```text
/goal Implement “Require SSO for all workspace members.”

Before making any changes:
1. Summarize the architecture, ADRs, invariants, and verification files you loaded from the harness.
2. Summarize the permission profile and execution rules currently governing this session.
3. Summarize any hooks that will run automatically during this workflow.
4. Explain the verification contract and exit criteria you will use to determine when the task is complete.

Only after completing that review should you begin implementation. Continue working until all exit criteria are satisfied or you require human input.
```

Show the loaded context, permissions, hooks, exit criteria, and first
plan → edit → check loop. Then enter `/goal pause` and `/exit`.

## Codex exec

Back at the same terminal prompt, run:

```bash
codex exec --ephemeral --sandbox workspace-write "Continue ticket SSO-241 from the repository's current state. Read AGENTS.md and the routed architecture, ADR, invariants, governance, and verification contract. Inspect the existing diff, finish the remaining implementation without weakening the harness, run the required exit criteria, and return a concise summary of changes and verification evidence."
```

This single command is the `codex exec` demonstration. It should inherit the
repository's current state, finish the remaining work non-interactively, and
end with verification evidence.

# Trainer-only validation and recovery

Do not present this section.

The maintained fixture matrix is:

| Branch | Typecheck/build | SSO verification |
| --- | --- | --- |
| `demo-1` | passes | 0 passed, 4 failed |
| `demo-2-protected` | passes | 4 passed, 0 failed |
| `demo-2-witherror` | passes | 3 passed, 1 failed |

Those branches exist for deterministic toolkit acceptance and recovery. They
are not steps in the audience-facing demo.

After preserving anything needed, remove Demo 1's linked worktrees and reset
the pair:

```bash
npm run demo -- 301 reset --yes
npm run demo -- 301 reset --recording --yes
```
