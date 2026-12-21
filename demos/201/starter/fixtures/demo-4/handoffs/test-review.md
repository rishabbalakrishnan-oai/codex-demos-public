# Fixture-only test-review handoff

Use only if the test reviewer cannot run. Cover the first `SESSION_EXPIRED`
attempt, a second expired attempt, `PAYMENT_DECLINED`, and preservation of
`reapplyDiscount: false`. These boundaries come from
`fixtures/systems-of-record/spec-checkout-recovery.md` and the acceptance criteria in
`plan.md`. Run the focused test and then the full suite defined by
`docs/checkout-contract.md`.
