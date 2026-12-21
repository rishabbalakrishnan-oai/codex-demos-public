# Codex Demos — Trainer Toolkit

Run three independent Codex workshops. Each level creates its own Git repository so you can practice without changing the templates.

## Quick start

Prerequisites: macOS, Node 20+, npm, Git, Python 3, `jq`, and an authenticated Codex CLI.

```bash
npm ci
npm run demo -- list
npm run demo -- 101 prepare
npm run demo -- 101 path
npm run demo -- 101 check
npm run demo -- 101 start
```

Open the path printed by `path` as the workspace for the live Codex task. It has its own `.git`, initial commit, and `demo-start` tag, so commits, branches, goals, and Codex worktrees are isolated from this toolkit.

For 201 and 301, the only folders to open as Codex projects are the visible
top-level pairs: `201-demo/` / `201-demo-complete/` and
`301-demo/` / `301-demo-complete/`. Do not open `demos/<level>/`: that is
trainer-toolkit source containing starters, recovery material, or branch
fixtures.

## Command interface

```bash
npm run demo -- list
npm run demo -- <101|201|301> prepare
npm run demo -- <101|201|301> path
npm run demo -- <101|201|301> paths
npm run demo -- <101|201|301> check [--workspace /absolute/path]
npm run demo -- <101|201|301> start
npm run demo -- <101|201|301> reset [--recording] [--dry-run|--yes]

npm run demo -- 201 checkpoint demo-2-complete \
  --workspace /absolute/path/to/current/worktree
```

- `prepare` materializes only the selected starter, initializes local Git history, installs its lockfile, and runs its deterministic baseline check.
- For 201 and 301, `prepare` atomically creates identical independent repositories at
  `<level>-demo/` and `<level>-demo-complete/` at the toolkit root. Each folder opens
  directly onto the starter organization—there is no nested `starter/` or
  fixture folder. The first is the live workspace; the second is reserved for
  presenter-created pre-runs. The 301 pair begins identically messy on
  `demo-1`; “complete” is a usage label, not generated completed work.
- 301 preparation builds a local bare origin with only `demo-1`,
  `demo-2-protected`, and `demo-2-witherror`, then clones both workspaces from
  it. No remote repository or network write is involved.
- `path` prints the live workspace. `paths` prints every declared live and
  recording workspace with labels.
- `check` runs that demo's named preflight. The 301 preflight requires a clean
  typecheck and build while leaving four intentional SSO contract failures for
  `npm run verify:sso`.
- `start` runs the 101 lane runner. The 301 scenario is exercised through its
  focused verification commands rather than a web server.
- `checkpoint` resets the explicitly selected run or worktree to its base and applies one cumulative recovery checkpoint stored outside the live repository.
- `reset` previews and recreates only the selected live run. For paired levels,
  `reset --recording` independently recreates the `-complete` workspace.
  301 resets each clone from its generated local origin. Use `--dry-run` to prove the boundary first.
  Reset refuses while the selected repository owns linked Git worktrees.

The CLI rejects unknown levels, path traversal, unmarked directories, mismatched template versions, and workspaces that do not belong to the selected generated repository.

## Recording the 201 fallback chats

After `npm run demo -- 201 prepare`, open
`201-demo-complete/` in Codex. Create four tasks against that same
workspace and run the [201 facilitator prompts](demos/201/FACILITATOR.md) in order:

1. `201 Demo 1 — Operating Contract`
2. `201 Demo 2 — Evidence Plan`
3. `201 Demo 3 — PR Follow-up Skill`
4. `201 Demo 4 — Parallel Delivery`

The chats are separate, but the repository state is cumulative: each task
discovers the durable files produced by the previous task. Keep
`201-demo/` untouched for the live presentation. A checkpoint may
target either repository explicitly with `--workspace`.

## Sessions

| Level | Scenario | Core workflow |
| --- | --- | --- |
| 101 | Three.js Lane Runner | Inspect → test → plan → pause/resume → review |
| 201 | Checkout discounts and PR review | Guidance audit → evidence-backed plan → reusable PR follow-up skill → read-only parallel review and single-writer integration |
| 301 | Blossom Bank SSO enforcement | App worktree fan-out → sub-agents → interactive CLI Goal mode → direct `codex exec` completion |

Each level has its own facilitator and provenance contract: [101](./demos/101/FACILITATOR.md), [201](./demos/201/FACILITATOR.md), and [301](./demos/301/FACILITATOR.md). Use the matching level's files, not another session's content.

## Toolkit layout

```text
demos/
  101|201|301/
    demo.json          # version, required tools, commands, checkpoints
    FACILITATOR.md     # 60-minute run of show and recovery cues
    PROVENANCE.md      # origin and data/dependency boundary
    starter/           # the only content copied into a fresh run
    recovery/          # optional cumulative checkpoint overlays
    branches/          # optional branch-state overlays committed only to a local origin
scripts/
  demo.mjs             # safe dispatcher and run lifecycle
  verify-toolkit.mjs   # provenance, manifest, and secret checks
  acceptance.mjs       # two-pass real-template technical rehearsal
tests/toolkit/         # dispatcher boundary tests
201-demo/              # ignored, generated clean 201 live repository
201-demo-complete/     # ignored, generated clean 201 recording repository
301-demo/              # ignored, generated messy 301 live repository
301-demo-complete/     # ignored, generated messy 301 pre-run repository
.demo-runs/            # ignored generated repositories for other levels
```

## Maintenance and rehearsal

Edit templates and recovery overlays in `demos/`, never in a generated repository. Increment a demo's `templateVersion` whenever a prepared baseline changes; `prepare` records the matching runtime identity. New templates use a tracked marker, while source-preserving 101 stores its identity only in local Git configuration so its tracked tree remains exact. The 101 starter is verified against its recorded Git tree.

```bash
npm test
npm run verify
npm run acceptance
```

`npm run acceptance` copies the real templates to a temporary toolkit and
performs two fresh technical passes. It probes the 101 web app, exercises the
201 regression and checkpoints, validates the complete 301 SSO branch matrix,
and rehearses the direct `codex exec` argument/report contract with a fake
executable so no live model is invoked.

Before delivery, also rehearse each complete facilitation with a human trainer;
the automated gate does not validate timing or narration. Validate recovered
101 and 201 runs with `check`. For 301, confirm the app can create its isolated
worktrees, Goal mode completes one visible plan/edit/check loop, and direct
`codex exec` can continue the same SSO objective to the repository exit
criteria.

All implementation code and fixtures here are original and synthetic; no restricted repository material is copied.
