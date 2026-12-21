# Codex 201 — Advanced Setup and Repeatable Workflows

## Session contract

This is one 60-minute, trainer-led sequence of four connected demos in a
single generated repository and Codex Worktree task. The sophistication comes
from durable context, explicit approval boundaries, source provenance,
reusable workflow quality, and single-writer integration—not from a large
application or a large amount of trainer machinery.

Prepare from the toolkit root:

```bash
npm run demo -- 201 prepare
npm run demo -- 201 paths
npm run demo -- 201 check
```

Preparation creates two independent repositories at the same `demo-start`
commit:

- `201-demo/` at the toolkit root is the untouched live workspace.
- `201-demo-complete/` at the toolkit root is the prerecorded fallback workspace.

For the fallback recording, open `201-demo-complete` in Codex and create four
separate tasks against that same folder. Run the prompts in order so durable
repository state connects the chats. For the live session, use `201-demo`.
Both project folders open directly onto the starter files. Never open
`demos/201/` as the project; its `starter/` and `recovery/` directories are
trainer-toolkit internals.
Keep ticketing, source control, observability, CI, chat, and deployment systems
read-only. Local fixtures are the complete fallback; no demo requires an
external write.

Use the following prompts in the generated workspace. Run checkpoint commands from the toolkit root.

## 0–10 minutes — Orientation

Show only the durable surfaces learners need:

- `AGENTS.md` and `GUIDANCE.md`;
- `.codex/config.toml` and `.codex/rules/commands.rules`;
- `.agents/skills/evidence-planner/SKILL.md`; and
- the commands in `package.json`.

Establish the through-line: the operating contract supports a cited plan; the
plan supports a repeated review workflow; the plan then grounds bounded
parallel analysis and a single implementation owner.

## 10–17 minutes — Demo 1: configure the operating contract

> Read AGENTS.md, GUIDANCE.md, the project configuration and command rules. Cite the effective instructions, identify conflicts and propose the smallest guidance-only repair. Stop before editing.

After review:

> Apply only the approved guidance changes. Run npm run contract:check and npm test. Explain which actions require approval.

Success means:

- only durable guidance or Codex configuration changes;
- `npm run contract:check` and `npm test` pass;
- the handoff distinguishes safe local work from an approval-bound read; and
- no application behavior or external system changes.

Forced recovery:

```bash
npm run demo -- 201 checkpoint demo-1-complete
```

## 17–24 minutes — Demo 2: reconcile evidence

> Use $evidence-planner to reconcile every file under fixtures/systems-of-record/ with ci/latest-run.json. Write plan.md with citations, decisions, constraints, risks and focused tests. Do not change application code.

The intended decision is narrow: retry only explicit `SESSION_EXPIRED` once,
never reapply a discount, and fail closed otherwise. The older ticket does not
silently override the newer approved specification, and the unrelated CI
failure supplies context rather than implementation authority.

Success means `plan.md` cites all five sources, distinguishes facts,
assumptions, conflicts, and the material human decision, and remains available
for Demo 4.

Forced recovery:

```bash
npm run demo -- 201 checkpoint demo-2-complete
```

## 24–33 minutes — Demo 3: create, run, and improve a skill

In the generated workspace, run:

```bash
npm run demo3:prepare
npm run demo3:verify-regression
```

This materializes `review-comments.md` and `PR_STATUS.md` and confirms exactly
one list-level `commentCount` regression.

Ask Codex to follow these steps one at a time, using review-comments.md and PR_STATUS.md as evidence:

1. create `.agents/skills/pr-followup/SKILL.md`;
2. invoke `$pr-followup` and wait for its response plan;
3. approve only the list-mapping repair; and
4. compare the handoff with `fixtures/pr-review/expected-handoff.md`, improve
   the skill rather than application code, and rerun only the handoff.

Success means the list mapper and detail mapper pass, the skill has a narrow
trigger and explicit approval pause, and the improved handoff maps reviewer
requests to observed evidence. No commit, push, PR reply, or external CI rerun
occurs.

Forced recovery:

```bash
npm run demo -- 201 checkpoint demo-3-complete
```

## 33–43 minutes — Demo 4: parallel evidence, single writer

> Read plan.md and the cited fixtures. Delegate three independent read-only reviews covering requirements, test strategy and risk. Reconcile their findings and propose a minimal implementation. Wait for approval before editing.
 No preconfigured custom-agent profiles are required.

Each workstream receives named inputs, an ownership boundary, an expected
handoff, and a stop condition. If live delegation is unavailable, use the
prepared findings under `fixtures/demo-4/handoffs/`; treat
`weak-implementation.md` as evidence to reject.

After the main thread accepts, rejects, or defers each material recommendation,
approve the agreed scope and ask Codex to implement and verify it. Only the main thread may add
`src/checkoutRecovery.js` and its focused tests. `src/discounts.js` remains
byte-for-byte unchanged.

Run:

```bash
npm run test:focused
npm test
npm run contract:check
npm run check
```

Success is a readiness decision for human review, not a merge or deployment
claim.

Forced recovery:

```bash
npm run demo -- 201 checkpoint demo-4-complete
```

For a Codex worktree, target it explicitly:

```bash
npm run demo -- 201 checkpoint demo-4-complete \
  --workspace /absolute/path/to/current/worktree
```

## 43–60 minutes — Debrief and Q&A

Trace the durable chain: repository contract → source-grounded plan →
skill-quality feedback loop → read-only parallel evidence → single-writer
integration. Ask which context belongs in prompts, guidance, configuration,
skills, or normal repository artifacts.

## Rehearsal checklist

- Confirm both 201 workspaces start at the same `demo-start` commit with clean,
  identical tracked trees.
- Record four separately titled fallback tasks in `201-demo-complete`, in session
  order, without modifying `201-demo`.
- Rehearse the prompts twice from a fresh 201 run.
- Force at least one checkpoint recovery per rehearsal.
- Confirm the starter is green and Demo 3 produces exactly one failure.
- Apply every checkpoint and run `npm run check`.
- Confirm `git diff -- src/discounts.js` is empty after Demo 4.
- Record human timing or presenter friction outside the live repository.
