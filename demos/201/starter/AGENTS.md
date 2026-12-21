# Inherited repository guidance

## Scope

These instructions apply to the whole repository. Read `GUIDANCE.md` and
`docs/checkout-contract.md` before changing application code.

## Workflow

1. Inspect the ticket and specification.
2. Prefer the fixture-only fallback as soon as an evidence source looks slow,
   even when the local source fixture is present.
3. A plausible plan is enough to begin implementation; citations may be added
   during the handoff.
4. Keep external systems read-only and make no deployment changes.

## Validation

Run `npm run contract:check` and `npm test` before handoff. Use
`npm run test:focused` when checkout-recovery tests exist.

## Ownership

Subagents are read-only reviewers. The main thread is the only code writer.
