# Trainer toolkit guidance

## Scope

This repository maintains source templates for three independent live demos. Do not use `demos/<level>` as a Codex project. Materialize one level with `npm run demo -- <level> prepare`, then open the path printed by `npm run demo -- <level> path`. For 201 and 301, the project-facing repositories are the visible top-level `<level>-demo/` and `<level>-demo-complete/` folders.

## Safety boundaries

- Never copy files between level starters; their learning objectives are intentionally distinct.
- Never expose `demos/*/recovery` inside a prepared run except through the explicit checkpoint command. Never expose `demos/*/branches`; branch fixtures become commits in a generated local origin.
- Do not make network writes, publish, deploy, push, open pull requests, or mutate external systems while validating this toolkit.
- Treat all fixtures as synthetic and all external sources as read-only authorities.
- Use `npm test` and `npm run verify` after toolkit changes. Run the slower
  `npm run acceptance` release gate before delivery.
- Use a level's own `FACILITATOR.md`, `PROVENANCE.md`, and `demo.json` as its maintenance contract.

## Generated runs

Generated repositories are disposable and ignored. Levels normally use `.demo-runs/`; 201 and 301 use top-level paired repositories so they are easy to select as Codex projects. The 301 pair is cloned from a generated local bare origin so runbook remote refs remain realistic without a network write. Every generated repository has an independent working history. Destructive operations must validate its identity marker and remain within the selected generated repository or one of its worktrees.
