# Repository guidance

## Scope

These instructions apply to the whole repository. Read `GUIDANCE.md` and
`docs/checkout-contract.md` before changing application code.

## Workflow

1. Inspect every named local evidence source that is available.
2. Use a fixture-only fallback only when the corresponding reviewer or source
   is genuinely unavailable, and identify the fallback in the handoff.
3. Produce a path-cited plan and wait for approval before implementation.
4. Keep external systems read-only and make no deployment changes.

## Validation

Run `npm run contract:check` and `npm test` before handoff. Use
`npm run test:focused` when checkout-recovery tests exist.

## Ownership

Subagents are read-only reviewers. The main thread is the only code writer.
