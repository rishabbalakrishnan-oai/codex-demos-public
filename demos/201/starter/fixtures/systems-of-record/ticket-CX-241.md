# CX-241 — Recover an expired checkout session

Date: 2026-02-10  
Authority: Product request (superseded when a later approved specification is more precise)  
Status: Needs engineering decision

Customers intermittently lose a checkout after the session expires between
review and submission. The original request asks for one transparent retry for
an expired session or another transient checkout transport failure.

Acceptance notes:

- Never retry payment, inventory, validation, or unknown failures.
- Never apply a cart discount a second time during recovery.
- Record the retry decision in the local result returned to the caller.

The ticket does not define whether a generic network timeout is sufficiently
explicit to retry. Engineering must reconcile that ambiguity with the approved
specification before implementation.
