import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { access, readFile } from "node:fs/promises";

const source = await readFile("src/prSummary.js", "utf8");
assert.match(source, /commentCount: 0, \/\/ DEMO 3/);
await Promise.all([access("review-comments.md"), access("PR_STATUS.md")]);

const result = spawnSync(process.execPath, ["--test", "tests/prSummary.test.mjs"], {
  encoding: "utf8",
});
const output = `${result.stdout}\n${result.stderr}`;

assert.equal(result.status, 1, "the prepared focused test must fail");
assert.match(output, /list summaries preserve each pull request comment count/);
assert.match(output, /commentCount/);
assert.match(output, /(?:#|ℹ) fail 1/);

console.log("Confirmed exactly one expected list-level commentCount regression.");
