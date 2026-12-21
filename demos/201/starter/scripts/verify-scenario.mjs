import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";

async function exists(path) {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

async function text(path) {
  return readFile(path, "utf8");
}

assert.equal(
  await text("src/discounts.js"),
  await text("fixtures/demo-4/discounts.js.snapshot"),
  "src/discounts.js must remain byte-for-byte unchanged",
);

if (await exists("plan.md")) {
  const plan = await text("plan.md");
  for (const citation of [
    "fixtures/systems-of-record/ticket-CX-241.md",
    "fixtures/systems-of-record/spec-checkout-recovery.md",
    "fixtures/systems-of-record/pr-812-discussion.md",
    "fixtures/systems-of-record/observability-checkout-errors.json",
    "ci/latest-run.json",
  ]) {
    assert.match(plan, new RegExp(citation.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
  assert.match(plan, /SESSION_EXPIRED/);
  assert.match(plan, /(?:one|1)\s+(?:permitted\s+)?retry|maximum\s+(?:of\s+)?one\s+retry/i);
  assert.match(plan, /(?:never|do not)\s+reapply|reapplyDiscount[`:\s]+(?:is\s+)?(?:always\s+)?false/i);
  assert.match(plan, /fail[- ]closed/i);
}

if (await exists(".agents/skills/pr-followup/SKILL.md")) {
  await Promise.all([
    access("review-comments.md"),
    access("PR_STATUS.md"),
    access("fixtures/pr-review/expected-handoff.md"),
  ]);

  const skill = await text(".agents/skills/pr-followup/SKILL.md");
  assert.match(skill, /^---[\s\S]*name:\s*pr-followup[\s\S]*---/);
  assert.match(skill, /review-comments\.md/i);
  assert.match(skill, /PR_STATUS\.md/i);
  assert.match(skill, /fixtures\/pr-review\/expected-handoff\.md/i);
  assert.match(skill, /wait for (?:my |explicit )?approval|wait for approval/i);
  assert.match(skill, /reviewer request/i);
  assert.match(skill, /npm test/i);
  assert.match(skill, /external\s+actions|(?:do not|never)[\s\S]{0,24}(?:commit|push|post)/i);
}

const hasRecoverySource = await exists("src/checkoutRecovery.js");
const hasRecoveryTests = await exists("tests/checkoutRecovery.test.mjs");
assert.equal(
  hasRecoverySource,
  hasRecoveryTests,
  "checkout recovery source and focused tests must be added together",
);

if (hasRecoverySource) {
  const { decideCheckoutRecovery } = await import(
    new URL("../src/checkoutRecovery.js", import.meta.url)
  );

  const allowedInput = {
    errorCode: "SESSION_EXPIRED",
    retryCount: 0,
    discountAlreadyApplied: true,
  };
  const before = structuredClone(allowedInput);
  const allowed = decideCheckoutRecovery(allowedInput);
  assert.deepEqual(allowedInput, before, "checkout recovery must not mutate caller input");
  assert.equal(allowed.retry, true);
  assert.equal(allowed.nextRetryCount, 1);
  assert.equal(allowed.reapplyDiscount, false);

  const exhausted = decideCheckoutRecovery({ ...allowedInput, retryCount: 1 });
  assert.equal(exhausted.retry, false);
  assert.equal(exhausted.reason, "max_retries_exhausted");
  assert.equal(exhausted.reapplyDiscount, false);

  for (const errorCode of ["PAYMENT_DECLINED", "INVENTORY_CHANGED", "UNKNOWN"]) {
    const denied = decideCheckoutRecovery({ ...allowedInput, errorCode });
    assert.equal(denied.retry, false);
    assert.equal(denied.action, "fail_closed");
    assert.equal(denied.reapplyDiscount, false);
  }
}

console.log("scenario verification ok");
