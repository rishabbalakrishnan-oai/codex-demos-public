# Local review comments for PR 812

These comments are a synthetic, read-only stand-in for a pull-request review.

1. **Correctness — code change required.** The list response reports
   `commentCount: 0` even when `comments` contains entries. Restore the mapping
   from list-level data in `src/prSummary.js`.
2. **Regression safety — validation required.** Keep the detail-level mapper
   green and show focused evidence for both list and detail response shapes.
3. **Handoff quality — no product change required.** Map every reviewer request
   to its disposition and evidence. Do not post a reply or rerun external CI.

