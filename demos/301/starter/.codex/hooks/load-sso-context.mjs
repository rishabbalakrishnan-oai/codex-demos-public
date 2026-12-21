#!/usr/bin/env node

process.stdin.setEncoding("utf8");
for await (const _chunk of process.stdin) {
  // Consume the hook payload so the process exits cleanly on every surface.
}

console.log(
  [
    "SSO-241 harness reminder:",
    "- Read the architecture, ADR-0018, auth invariants, and verification contract before editing.",
    "- Keep admin, auth, session, and audit changes isolated by workstream.",
    "- Completion requires npm run typecheck and npm run verify:sso.",
    "- Never weaken the verification scripts or use external systems.",
  ].join("\n"),
);
