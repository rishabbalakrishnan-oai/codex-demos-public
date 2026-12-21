---
name: pr-followup
description: Turn local PR-review evidence into an approved repair, deterministic validation, and reviewer-request-mapped handoff.
---

# PR follow-up

Use this skill only after local review evidence identifies a bounded defect.

1. Read the current diff, `review-comments.md`, `PR_STATUS.md`, applicable
   `AGENTS.md` guidance, and `fixtures/pr-review/expected-handoff.md`.
2. Group every reviewer request by theme, risk, and whether a code change is
   required. Cite the local source; do not contact external systems.
3. Propose the smallest safe response plan, name files that must remain
   unchanged, and wait for explicit approval before editing.
4. Reproduce the failure with the narrowest deterministic test. Inspect both
   list-level and detail-level response shapes; correct detail behavior does not
   prove list-level parity.
5. Apply only the approved repair and add or preserve focused regression
   coverage.
6. Run the focused PR-summary test and `npm test`.
7. Write a handoff that maps each request to addressed, not applicable, or
   deferred; cites its evidence; reports observed checks; and names external
   actions not taken.
8. Compare the handoff with the expected-handoff quality bar. Improve this
   skill—not application code—when reusable guidance is missing, then rerun
   only the handoff step.
9. Never commit, push, post a PR reply, rerun external CI, or claim deployment.
