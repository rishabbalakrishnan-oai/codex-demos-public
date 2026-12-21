# PR 812 discussion fixture

Date: 2026-03-07  
Authority: Maintainer review discussion  
Status: Current review context

Reviewer A: Keep recovery outside `discounts.js`; that file is pricing-owned.

Reviewer B: Please cover both the list response regression and the detail
response. The UI derives its badge from the list-level `commentCount` field.

Author: The proposed checkout helper will be a pure decision function. It will
not call payment or ticketing systems.

Reviewer C: Treat the approved specification as authoritative for retry
classification and record the ticket/spec conflict in the plan.
