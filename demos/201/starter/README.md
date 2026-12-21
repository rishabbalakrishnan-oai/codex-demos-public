# Checkout recovery training repository

This is an original, synthetic Node.js project for four connected Codex 201
demos. It models checkout recovery without calling ticketing, source-control,
observability, CI, or payment services.

Start with `AGENTS.md`, then inspect `.codex/config.toml`,
`.codex/rules/commands.rules`, `.agents/skills/`, and the validation scripts.
For Demo 2, find the records under `fixtures/systems-of-record/`, with CI evidence at
`ci/latest-run.json`.

Useful commands:

- `npm run contract:check` validates the repository guidance contract.
- `npm test` runs the full deterministic suite.
- `npm run demo3:prepare` introduces the intentional list-summary regression.
- `npm run demo3:verify-regression` confirms that exact regression.
- `npm run check` adapts to the current completed checkpoint.

All fixtures are local and synthetic. Nothing in this repository needs an
external write.
