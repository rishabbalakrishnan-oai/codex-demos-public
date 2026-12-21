import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";

assert.ok(Number.parseInt(process.versions.node, 10) >= 20, "Node.js 20 or newer is required");

// These are the durable surfaces named by the exercise prompts. Tests cover the
// application fixtures; this check keeps the operating contract and live-demo
// paths observable without prescribing the prose Codex must return.
const requiredFiles = [
  "AGENTS.md",
  "GUIDANCE.md",
  ".codex/config.toml",
  ".codex/rules/commands.rules",
  ".agents/skills/evidence-planner/SKILL.md",
  "docs/checkout-contract.md",
  "fixtures/systems-of-record/ticket-CX-241.md",
  "fixtures/systems-of-record/spec-checkout-recovery.md",
  "fixtures/systems-of-record/pr-812-discussion.md",
  "fixtures/systems-of-record/observability-checkout-errors.json",
  "ci/latest-run.json",
  "fixtures/pr-review/expected-handoff.md",
  "fixtures/demo-4/handoffs/requirements.md",
  "fixtures/demo-4/handoffs/test-review.md",
  "fixtures/demo-4/handoffs/weak-implementation.md",
];

await Promise.all(requiredFiles.map((path) => access(path)));

const packageJson = JSON.parse(await readFile("package.json", "utf8"));
for (const script of [
  "contract:check",
  "test",
  "test:focused",
  "demo3:prepare",
  "demo3:verify-regression",
  "check",
]) {
  assert.equal(typeof packageJson.scripts[script], "string", `missing npm script: ${script}`);
}

const config = await readFile(".codex/config.toml", "utf8");
assert.match(config, /project_doc_fallback_filenames\s*=\s*\["GUIDANCE\.md"\]/);

const rules = await readFile(".codex/rules/commands.rules", "utf8");
assert.match(rules, /npm.*contract:check/s);
assert.match(rules, /git.*push.*prompt/s);
assert.match(rules, /gh.*pr.*view.*prompt/s);
assert.match(rules, /demo3:verify-regression.*allow/s);
assert.match(rules, /npm.*run.*check.*allow/s);

const evidencePlanner = await readFile(".agents/skills/evidence-planner/SKILL.md", "utf8");
assert.match(evidencePlanner, /^---[\s\S]*name:\s*evidence-planner[\s\S]*---/);

console.log(`contract:check ok (${requiredFiles.length} required files)`);
