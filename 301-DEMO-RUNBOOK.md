# Codex 301 — SSO presenter runbook

The audience-facing demo has three Codex moments:

1. parallel SSO work in the Codex app;
2. a durable `/goal` in the interactive Codex CLI;
3. one non-interactive `codex exec` handoff.

The repository setup is already done. Do not narrate Git fixture preparation,
branch switching, reset commands, or individual verification commands.

## Before the audience joins

Prepare the two independent repositories once:

```bash
# Run from the toolkit root
npm run demo -- 301 prepare
```

Use:

- `301-demo/` for the Codex app parallel-work demo;
- `301-demo-complete/` for the Codex CLI demo.

# Demo 1 — Codex app: parallel SSO work

Open this folder as the Codex project:

```text
./301-demo
```

Trust the project and its local SessionStart hook when prompted. The hook only
loads a concise reminder about the repository's SSO verification contract.

## 1. Ask Codex to partition the feature

Paste:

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

Pause on the resulting table. Highlight that Codex discovered separate admin,
authentication, session-lifecycle, and audit boundaries from the repository.

## 2. Let Codex create the worktrees

Paste into the same task:

```text
Create the recommended git worktrees from the plan.

Before running commands:
1. Show the git worktree commands you intend to run.
2. Explain what each worktree is for.
3. Ask for confirmation if any command writes outside the current repo.

Create them under .worktrees/ and use branch names that match the workstream names. Initialize dependencies in each worktree. Do not implement yet. Stop after listing the created worktrees and their purpose.
```

Approve Codex's proposed actions in the app. Do not manually reproduce those
commands in a terminal.

## 3. Show sub-agent fan-out

Open the generated admin-UI worktree in a new Codex task. Use its actual path
and branch name if Codex selected a slightly different name.

Paste:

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

Open the parallel sub-agent streams, then return to the parent task and show
how it synthesizes the three perspectives. Stop Demo 1 there; implementation is
not required to explain the parallel-work pattern.

# Demo 2 — Codex CLI: Goal mode and Codex exec

Open a terminal in the independent CLI workspace and launch Codex:

```bash
# From the toolkit root
cd ./301-demo-complete
codex
```

Everything in the first half of this demo happens inside the interactive Codex
CLI.

## 1. Start Goal mode

Enter:

```text
/goal Implement “Require SSO for all workspace members.”

Before making any changes:
1. Summarize the architecture, ADRs, invariants, and verification files you loaded from the harness.
2. Summarize the permission profile and execution rules currently governing this session.
3. Summarize any hooks that will run automatically during this workflow.
4. Explain the verification contract and exit criteria you will use to determine when the task is complete.

Only after completing that review should you begin implementation. Continue working until all exit criteria are satisfied or you require human input.
```

Show Codex:

- loading the repository harness;
- stating its permission and rule boundaries;
- turning the SSO request into explicit exit criteria;
- completing the first plan → edit → check loop.

After that first loop, enter:

```text
/goal pause
```

Then exit the interactive CLI:

```text
/exit
```

Explain that the durable objective could be resumed, but you are handing the
remaining work to a non-interactive execution.

## 2. Hand the remaining work to Codex exec

Back at the same terminal prompt, run one command:

```bash
codex exec --ephemeral --sandbox workspace-write "Continue ticket SSO-241 from the repository's current state. Read AGENTS.md and the routed architecture, ADR, invariants, governance, and verification contract. Inspect the existing diff, finish the remaining implementation without weakening the harness, run the required exit criteria, and return a concise summary of changes and verification evidence."
```

That command is the entire `codex exec` demonstration. Let its progress stream
in the terminal, then show the final implementation and verification summary.

# Trainer-only reset

Do not present this section. After preserving anything you need, remove the
worktrees created by Demo 1 and reset the pair from the toolkit:

```bash
# Run from the toolkit root
npm run demo -- 301 reset --yes
npm run demo -- 301 reset --recording --yes
```
