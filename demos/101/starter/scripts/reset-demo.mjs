import { spawnSync } from "node:child_process";
import { basename, resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";

const args = new Set(process.argv.slice(2));
const allowedArgs = new Set(["--dry-run", "--yes"]);
const unknownArgs = [...args].filter((arg) => !allowedArgs.has(arg));

if (unknownArgs.length > 0) {
  console.error(`Unknown option: ${unknownArgs.join(", ")}`);
  console.error("Usage: npm run reset-demo -- [--dry-run] [--yes]");
  process.exit(2);
}

const dryRun = args.has("--dry-run");
const skipConfirmation = args.has("--yes");
const baseline = "origin/main";

function git(commandArgs, { capture = false } = {}) {
  const result = spawnSync("git", commandArgs, {
    cwd: repoRoot,
    encoding: "utf8",
    stdio: capture ? ["ignore", "pipe", "pipe"] : "inherit",
  });

  if (result.status !== 0) {
    if (capture && result.stderr) {
      process.stderr.write(result.stderr);
    }
    process.exit(result.status ?? 1);
  }

  return capture ? result.stdout.trim() : "";
}

const rootResult = spawnSync("git", ["rev-parse", "--show-toplevel"], {
  encoding: "utf8",
  stdio: ["ignore", "pipe", "pipe"],
});

if (rootResult.status !== 0) {
  console.error("reset-demo must be run inside a Git repository.");
  process.exit(1);
}

const repoRoot = resolve(rootResult.stdout.trim());
const repoName = basename(repoRoot);

git(["rev-parse", "--verify", `${baseline}^{commit}`], { capture: true });

const status = git(
  ["status", "--short", "--branch", "--untracked-files=all"],
  { capture: true },
);
const commits = git(["log", "--oneline", `${baseline}..HEAD`], {
  capture: true,
});

console.log(`Repository: ${repoName}`);
console.log(`Baseline:   ${baseline}`);
console.log("\nChanges that will be discarded:");
console.log(status || "(none)");

if (commits) {
  console.log("\nLocal commits that will be discarded:");
  console.log(commits);
}

console.log("\nReset actions:");
console.log(`  git reset --hard ${baseline}`);
console.log("  git clean -fd");
console.log("\nIgnored files are preserved.");

if (dryRun) {
  console.log("\nDry run only; nothing changed.");
  process.exit(0);
}

const baselineFiles = git(
  ["ls-tree", "-r", "--name-only", baseline, "--", "package.json", "scripts/reset-demo.mjs"],
  { capture: true },
).split("\n");

if (
  !baselineFiles.includes("package.json") ||
  !baselineFiles.includes("scripts/reset-demo.mjs")
) {
  console.error(
    `\nRefusing to reset: ${baseline} does not contain the reset utility yet. ` +
      "Commit and push package.json and scripts/reset-demo.mjs first.",
  );
  process.exit(1);
}

if (!skipConfirmation) {
  if (!stdin.isTTY || !stdout.isTTY) {
    console.error(
      "\nInteractive confirmation is unavailable. Re-run with --yes to confirm the destructive reset.",
    );
    process.exit(1);
  }

  const prompt = createInterface({ input: stdin, output: stdout });
  const answer = await prompt.question(
    `\nType RESET ${repoName} to permanently discard these changes: `,
  );
  prompt.close();

  if (answer !== `RESET ${repoName}`) {
    console.log("Reset cancelled.");
    process.exit(0);
  }
}

git(["reset", "--hard", baseline]);
git(["clean", "-fd"]);
console.log(`\nDemo reset to ${baseline}.`);
