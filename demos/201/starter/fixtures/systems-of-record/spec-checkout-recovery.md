# Checkout recovery specification

Date: 2026-03-05  
Authority: Approved checkout architecture specification  
Status: Current

The recovery helper receives `errorCode`, `retryCount`, and
`discountAlreadyApplied`.

- `SESSION_EXPIRED` with `retryCount === 0` returns a retry action and advances
  the count to one.
- Any other error returns a fail-closed action.
- A second attempt returns `max_retries_exhausted`.
- `reapplyDiscount` is always `false`; pricing state is preserved.

This specification intentionally narrows the older ticket's ambiguous
"transient" wording. A network timeout without `SESSION_EXPIRED` fails closed.
