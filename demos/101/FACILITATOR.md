# Codex 101 — Lane Runner

## Outcome

In 60 minutes, learners see one bounded change travel through the full Codex loop: inspect, validate, plan, implement, verify, and review.

## Before the room

```bash
npm run demo -- 101 prepare
npm run demo -- 101 check
npm run demo -- 101 start
```

Open `http://localhost:8080`. The prepared run is an independent Git repository at the path printed by `npm run demo -- 101 path`.

The nested starter intentionally preserves the original repository's historical
`npm run reset-demo` command byte-for-byte. Do not use it in a generated run;
it targets the old `origin/main` workflow. The supported trainer reset is always
`npm run demo -- 101 reset` from the toolkit root.

## Live sequence

1. **Inspect (10 min).** Ask Codex to orient itself before editing: describe the project, entry points, controls, and executable checks.
2. **Test (8 min).** Run the score tests and explain why establishing a green baseline matters.
3. **Plan (12 min).** Enter Plan mode and design one vertical slice: pause and resume by keyboard and an accessible button. Keep score, movement, and obstacle spawning frozen while paused; do not permit pausing after game over.
4. **Implement and resume (18 min).** Approve the plan, implement it, and demonstrate pausing and resuming in the browser. If the live implementation stalls, recover with `npm run demo -- 101 checkpoint pause-resume-complete`.
5. **Review (8 min).** Run the same tests, inspect the diff, then invoke `/review`. Separate correctness findings from optional polish.
6. **Reset (4 min).** Show the run's status, then use `npm run demo -- 101 reset --yes` only when you are ready to discard it.

## Prompts

Start with:

```text
Inspect this repository before making changes. Explain the application, identify its executable checks, and run the smallest deterministic baseline test.
```

Plan with:

```text
Plan one bounded vertical slice that adds pause/resume with the P key and an accessible HUD button. Gameplay and scoring must freeze while paused. Do not implement yet.
```

## Recovery

The recovery checkpoint is outside the generated repository, so normal Codex inspection cannot see the solution. Applying it resets only the selected 101 run to `demo-start`, overlays the completed slice, and records a recovery commit.

Never reset the toolkit repository to recover a live session.
