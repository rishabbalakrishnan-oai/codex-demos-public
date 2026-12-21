import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";

const sourcePath = "src/prSummary.js";
const expected = "commentCount: pullRequest.comments.length,";
const regression = "commentCount: 0, // DEMO 3: intentional list-level regression";
const source = await readFile(sourcePath, "utf8");

await Promise.all([
  copyFile("fixtures/pr-review/review-comments.md", "review-comments.md"),
  copyFile("fixtures/pr-review/PR_STATUS.md", "PR_STATUS.md"),
]);

if (source.includes(regression)) {
  console.log("Demo 3 regression is already prepared.");
  process.exit(0);
}

if (!source.includes(expected)) {
  throw new Error("Refusing to prepare Demo 3: prSummary.js is not at the expected baseline.");
}

await writeFile(sourcePath, source.replace(expected, regression));
await mkdir(".demo-state", { recursive: true });
await writeFile(
  ".demo-state/demo3-regression.json",
  `${JSON.stringify({ id: "demo-3-comment-count", expected: 3, actual: 0 }, null, 2)}\n`,
);

console.log("Prepared the local PR review state and intentional list-level commentCount regression.");
console.log("Run: npm run demo3:verify-regression");
