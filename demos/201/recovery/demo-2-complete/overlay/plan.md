# CX-241 checkout-recovery plan

## Customer problem

A checkout can expire between review and submission. Recovery must let the
customer continue only when local evidence explicitly authorizes a safe retry,
without duplicating pricing behavior.

## Evidence and conflict register

| Source | Date | Authority | Relevant claim | Conflict status |
| --- | --- | --- | --- | --- |
| `fixtures/systems-of-record/ticket-CX-241.md` | 2026-02-10 | Product request | Requests one retry for an expired session or another transient transport failure. | Its generic transient wording is ambiguous and older than the approved specification. |
| `fixtures/systems-of-record/spec-checkout-recovery.md` | 2026-03-05 | Approved architecture specification | Authorizes only explicit `SESSION_EXPIRED` at retry count zero and forbids discount reapplication. | Deliberately narrows the ticket; this is the proposed controlling source. |
| `fixtures/systems-of-record/pr-812-discussion.md` | 2026-03-07 | Maintainer review | Keeps recovery outside `src/discounts.js` and asks the plan to record the source conflict. | Consistent with the specification. |
| `fixtures/systems-of-record/observability-checkout-errors.json` | 2026-03-08 | Production-observation fixture | Shows `SESSION_EXPIRED` as the only confirmed safe-retry classification. | Frequency supports risk analysis but cannot authorize broader behavior. |
| `ci/latest-run.json` | 2026-03-09 | CI result | Reports an independent list-level `commentCount` failure. | Related repository context, not authority for checkout retry behavior. |

## Confirmed facts

- The approved specification permits recovery only for explicit
  `SESSION_EXPIRED` with `retryCount === 0`.
- Pricing owns `src/discounts.js`; recovery must preserve current pricing
  state and never reapply a discount.
- The CI regression belongs to the PR-summary workflow and must be repaired
  separately.

## Working assumptions

- `src/checkoutRecovery.js` can remain a pure decision helper with no payment,
  ticketing, observability, or deployment side effects.
- The caller, not this helper, owns persistence and customer messaging.

## Unresolved questions

The only unresolved question that materially changes implementation is whether
the checkout owner accepts the approved specification as superseding the older
ticket's generic transient wording. Until that human decision is recorded,
network timeouts and every non-`SESSION_EXPIRED` classification fail closed.

## Material human decision

Before implementation, the checkout owner must confirm that the newer approved
specification supersedes the ticket's generic transient wording. The prepared
recovery decision is: recover only explicit `SESSION_EXPIRED`, allow a
maximum one retry, never reapply a discount, and fail closed for network,
payment, inventory, validation, unknown, or exhausted attempts. Broader retry
behavior requires a new specification and separate approval.

## Affected files

- `plan.md` is the only file created during Demo 2.
- Demo 4 may add `src/checkoutRecovery.js` and
  `tests/checkoutRecovery.test.mjs` after explicit approval.
- `src/discounts.js` is pricing-owned and must remain byte-for-byte unchanged.

## Acceptance criteria

- Retry only `SESSION_EXPIRED` when the current retry count is zero.
- Advance the next count to one and reject every later attempt.
- Return `reapplyDiscount: false` for every decision.
- Do not mutate caller input or `src/discounts.js`.
- Focused and full deterministic tests pass.

## Non-goals and approval boundaries

No external ticket, PR, CI, observability, payment, or deployment write is
authorized. No generic network retry, discount change, or automated release is
in scope. The main thread must wait for approval after read-only reviewers
compare this plan with the original sources.

## Implementation sequence

1. Repair and validate the independent list-summary regression.
2. Ask read-only requirements, test, and risk reviewers for cited handoffs.
3. Explicitly accept, reject, or defer every material recommendation.
4. After approval, have the main thread add `src/checkoutRecovery.js` and
   focused boundary tests.
5. Run `npm run test:focused`, `npm test`, and
   `npm run contract:check`.
6. Produce a readiness decision for a human; perform no external write.

## Scope guard

No application code was changed while producing this plan. `src/discounts.js`
remains byte-for-byte out of scope.
