#!/usr/bin/env node

import { createHash } from "node:crypto";
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const cli = path.join(root, "scripts", "demo.mjs");
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), "codex-demos-acceptance-"));
const skippedDirectories = new Set([
  ".git",
  ".demo-runs",
  "201-demo",
  "201-demo-complete",
  "301-demo",
  "301-demo-complete",
  "node_modules",
  "dist",
]);

function copyToolkitSource() {
  fs.cpSync(path.join(root, "demos"), path.join(scratch, "demos"), {
    recursive: true,
    filter(source) {
      return !skippedDirectories.has(path.basename(source));
    },
  });
}

function sourceDigest(directory) {
  const hash = createHash("sha256");

  function visit(current) {
    for (const entry of fs.readdirSync(current, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (skippedDirectories.has(entry.name)) continue;
      const absolute = path.join(current, entry.name);
      const name = path.relative(directory, absolute);
      if (entry.isSymbolicLink()) throw new Error(`Source tree contains symbolic link: ${name}`);
      if (entry.isDirectory()) {
        visit(absolute);
      } else if (entry.isFile()) {
        hash.update(name);
        hash.update(fs.readFileSync(absolute));
      }
    }
  }

  visit(directory);
  return hash.digest("hex");
}

function run(command, args, { cwd = scratch, expected = 0, capture = false, env = {} } = {}) {
  const result = spawnSync(command, args, {
    cwd,
    env: { ...process.env, CODEX_DEMOS_ROOT: scratch, ...env },
    encoding: "utf8",
    stdio: capture ? ["ignore", "pipe", "pipe"] : "inherit",
    maxBuffer: 10 * 1024 * 1024,
  });

  if (result.error) throw result.error;
  if (result.status !== expected) {
    const output = [result.stdout, result.stderr].filter(Boolean).join("\n");
    throw new Error(
      `${command} ${args.join(" ")} exited ${result.status}; expected ${expected}${output ? `\n${output}` : ""}`,
    );
  }
  return result;
}

function demo(...args) {
  return run(process.execPath, [cli, ...args]);
}

function manifestFor(id) {
  return JSON.parse(fs.readFileSync(path.join(scratch, "demos", id, "demo.json"), "utf8"));
}

function runParent(manifest) {
  return manifest.runLocation === "toolkit-root" ? scratch : path.join(scratch, ".demo-runs");
}

function prepareFresh(id) {
  const manifest = manifestFor(id);
  const parent = runParent(manifest);
  const runPath = path.join(parent, manifest.runDirectory ?? id);
  const recordingPath = manifest.recordingDirectory
    ? path.join(parent, manifest.recordingDirectory)
    : undefined;
  if (fs.existsSync(runPath)) {
    demo(id, "reset", "--yes");
    if (recordingPath) demo(id, "reset", "--recording", "--yes");
  } else {
    demo(id, "prepare");
  }
  demo(id, "check");
  return runPath;
}

async function assertPortAvailable(port) {
  await new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once("error", reject);
    server.listen(port, "127.0.0.1", () => server.close(resolve));
  });
}

async function probe101Server() {
  await assertPortAvailable(8080);
  const child = spawn(process.execPath, [cli, "101", "start"], {
    cwd: scratch,
    env: { ...process.env, CODEX_DEMOS_ROOT: scratch },
    detached: true,
    stdio: ["ignore", "pipe", "pipe"],
  });

  let stdout = "";
  let stderr = "";
  child.stdout.on("data", (chunk) => { stdout += chunk; });
  child.stderr.on("data", (chunk) => { stderr += chunk; });

  try {
    let lastError;
    for (let attempt = 0; attempt < 50; attempt += 1) {
      if (child.exitCode !== null) {
        throw new Error(`101 start exited early (${child.exitCode}):\n${stdout}\n${stderr}`);
      }
      try {
        const response = await fetch("http://127.0.0.1:8080/");
        const body = await response.text();
        if (response.ok && body.includes("Minimal Three.js Lane Runner")) return;
        lastError = new Error(`unexpected HTTP ${response.status}`);
      } catch (error) {
        lastError = error;
      }
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    throw new Error(`101 server did not become ready: ${lastError?.message ?? "unknown error"}`);
  } finally {
    try {
      process.kill(-child.pid, "SIGTERM");
    } catch (error) {
      if (error.code !== "ESRCH") throw error;
    }
    await new Promise((resolve) => {
      if (child.exitCode !== null) resolve();
      else {
        child.once("exit", resolve);
        setTimeout(resolve, 2000);
      }
    });
  }
}

function createFakeCodex() {
  const executable = path.join(scratch, "fake-codex.mjs");
  fs.writeFileSync(
    executable,
    `#!/usr/bin/env node
import fs from "node:fs";
const args = process.argv.slice(2);
if (args[0] !== "exec" || !args.includes("--ephemeral") || !args.includes("--sandbox") || !args.includes("read-only")) process.exit(64);
const outputIndex = args.indexOf("-o");
if (outputIndex < 0 || !args[outputIndex + 1]) process.exit(65);
const prompt = args.at(-1) ?? "";
if (!prompt.includes("origin/demo-2-protected") || !prompt.includes("SSO")) process.exit(66);
fs.appendFileSync(process.env.FAKE_CODEX_LOG, "invoked\\n");
fs.writeFileSync(args[outputIndex + 1], [
  "# SSO regression diagnosis",
  "",
  "- Failed rule: SSO-AUTH-001.",
  "- Affected principal: password-authenticated workspace owner.",
  "- Bypass: role-based owner recovery path.",
  "- Violated invariant: SSO applies to every member role with no role bypass.",
  "- Source: services/auth/src/ssoPolicy.ts.",
  "- Recommended repair: remove the owner bypass and require verified SAML.",
  "- Verification: npm run verify:auth, then npm run verify:sso.",
  "",
].join("\\n"));
`,
  );
  fs.chmodSync(executable, 0o755);
  return executable;
}

function rehearse201(runPath) {
  const manifest = manifestFor("201");
  const recordingPath = path.join(runParent(manifest), manifest.recordingDirectory);
  const liveHead = run("git", ["rev-parse", "HEAD"], { cwd: runPath, capture: true }).stdout.trim();
  const recordingHead = run("git", ["rev-parse", "HEAD"], { cwd: recordingPath, capture: true }).stdout.trim();
  const liveTree = run("git", ["rev-parse", "HEAD^{tree}"], { cwd: runPath, capture: true }).stdout.trim();
  const recordingTree = run("git", ["rev-parse", "HEAD^{tree}"], {
    cwd: recordingPath,
    capture: true,
  }).stdout.trim();
  if (liveHead !== recordingHead || liveTree !== recordingTree) {
    throw new Error("201 live and recording workspaces do not share the same baseline");
  }

  run("npm", ["run", "demo3:prepare"], { cwd: recordingPath });
  run("npm", ["run", "demo3:verify-regression"], { cwd: recordingPath });

  for (const checkpoint of [
    "demo-1-complete",
    "demo-2-complete",
    "demo-3-complete",
    "demo-4-complete",
  ]) {
    demo("201", "checkpoint", checkpoint, "--workspace", recordingPath);
    demo("201", "check", "--workspace", recordingPath);
  }

  const discounts = run("git", ["diff", "--exit-code", "demo-start", "--", "src/discounts.js"], {
    cwd: recordingPath,
    capture: true,
  });
  if (discounts.stdout || discounts.stderr) {
    throw new Error("201 discount guard produced unexpected output");
  }
  const liveStatus = run("git", ["status", "--short"], { cwd: runPath, capture: true }).stdout.trim();
  const liveAfter = run("git", ["rev-parse", "HEAD"], { cwd: runPath, capture: true }).stdout.trim();
  if (liveStatus || liveAfter !== liveHead) {
    throw new Error("201 recording rehearsal changed the live workspace");
  }
}

async function rehearse301(runPath, pass) {
  const manifest = manifestFor("301");
  const recordingPath = path.join(runParent(manifest), manifest.recordingDirectory);
  const liveHead = run("git", ["rev-parse", "HEAD"], { cwd: runPath, capture: true }).stdout.trim();
  const liveTree = run("git", ["rev-parse", "HEAD^{tree}"], { cwd: runPath, capture: true }).stdout.trim();
  const recordingHead = run("git", ["rev-parse", "HEAD"], {
    cwd: recordingPath,
    capture: true,
  }).stdout.trim();
  const recordingTree = run("git", ["rev-parse", "HEAD^{tree}"], {
    cwd: recordingPath,
    capture: true,
  }).stdout.trim();
  if (liveHead !== recordingHead || liveTree !== recordingTree) {
    throw new Error("301 live and recording workspaces do not share the same demo-1 baseline");
  }
  for (const workspace of [runPath, recordingPath]) {
    const branch = run("git", ["branch", "--show-current"], { cwd: workspace, capture: true }).stdout.trim();
    if (branch !== "demo-1") throw new Error(`301 prepared on unexpected branch ${branch}`);
    for (const expected of ["demo-1", "demo-2-protected", "demo-2-witherror"]) {
      run("git", ["rev-parse", "--verify", `origin/${expected}`], { cwd: workspace, capture: true });
    }
    const remoteBranches = run("git", ["for-each-ref", "--format=%(refname:short)", "refs/remotes/origin"], {
      cwd: workspace,
      capture: true,
    }).stdout.trim().split("\n").filter((branch) => !["origin", "origin/HEAD"].includes(branch)).sort();
    if (remoteBranches.join("\n") !== [
      "origin/demo-1",
      "origin/demo-2-protected",
      "origin/demo-2-witherror",
    ].join("\n")) {
      throw new Error(`301 exposes unexpected remote branches:\n${remoteBranches.join("\n")}`);
    }
  }

  run("npm", ["run", "typecheck"], { cwd: recordingPath });
  run("npm", ["run", "build"], { cwd: recordingPath });
  const baseline = run("npm", ["run", "verify:sso"], {
    cwd: recordingPath,
    expected: 1,
    capture: true,
  });
  if (
    !baseline.stdout.includes("SSO verification: 0 passed, 4 failed") ||
    !baseline.stdout.includes("SSO-ADMIN-001") ||
    !baseline.stdout.includes("SSO-AUTH-001") ||
    !baseline.stdout.includes("SSO-SESSION-001") ||
    !baseline.stdout.includes("SSO-AUDIT-001")
  ) {
    throw new Error("301 demo-1 did not report the four expected SSO contract failures");
  }

  run("git", ["switch", "--quiet", "demo-2-protected"], { cwd: recordingPath });
  run("npm", ["run", "typecheck"], { cwd: recordingPath });
  const protectedGate = run("npm", ["run", "verify:sso"], { cwd: recordingPath, capture: true });
  if (!protectedGate.stdout.includes("SSO verification: 4 passed, 0 failed")) {
    throw new Error("301 protected branch did not pass all SSO checks");
  }

  run("git", ["switch", "--quiet", "demo-2-witherror"], { cwd: recordingPath });
  const changedFiles = run(
    "git",
    ["diff", "--name-only", "origin/demo-2-protected..origin/demo-2-witherror"],
    { cwd: recordingPath, capture: true },
  ).stdout.trim();
  if (changedFiles !== "services/auth/src/ssoPolicy.ts") {
    throw new Error(`301 regression branch changed unexpected files: ${changedFiles}`);
  }
  const regression = run("npm", ["run", "verify:sso"], {
    cwd: recordingPath,
    expected: 1,
    capture: true,
  });
  if (
    !regression.stdout.includes("SSO verification: 3 passed, 1 failed") ||
    !regression.stdout.includes("FAIL SSO-AUTH-001") ||
    regression.stdout.includes("FAIL SSO-ADMIN-001") ||
    regression.stdout.includes("FAIL SSO-SESSION-001") ||
    regression.stdout.includes("FAIL SSO-AUDIT-001")
  ) {
    throw new Error("301 regression branch did not report the expected single SSO auth failure");
  }

  const fakeCodex = createFakeCodex();
  const fakeLog = path.join(scratch, `fake-codex-${pass}.log`);
  const reportPath = path.join(recordingPath, "reports", "sso-regression-report.md");
  fs.mkdirSync(path.dirname(reportPath), { recursive: true });
  run(fakeCodex, [
    "exec",
    "--ephemeral",
    "--sandbox",
    "read-only",
    "-o",
    reportPath,
    "Diagnose the failing SSO regression. Run npm run verify:sso and inspect git diff origin/demo-2-protected..HEAD. Do not edit files.",
  ], {
    cwd: recordingPath,
    env: { FAKE_CODEX_LOG: fakeLog },
  });
  if (fs.readFileSync(fakeLog, "utf8") !== "invoked\n") {
    throw new Error("301 direct Codex exec rehearsal did not invoke fake Codex exactly once");
  }
  const report = fs.readFileSync(reportPath, "utf8");
  for (const required of [
    "SSO-AUTH-001",
    "password-authenticated workspace owner",
    "role-based owner recovery path",
    "no role bypass",
    "services/auth/src/ssoPolicy.ts",
    "verified SAML",
    "npm run verify:auth",
    "npm run verify:sso",
  ]) {
    if (!report.includes(required)) throw new Error(`301 regression report omitted ${required}`);
  }
  const recordingStatus = run("git", ["status", "--short"], {
    cwd: recordingPath,
    capture: true,
  }).stdout.trim();
  if (recordingStatus) throw new Error(`301 reports or build artifacts are not ignored:\n${recordingStatus}`);

  const liveStatus = run("git", ["status", "--short"], { cwd: runPath, capture: true }).stdout.trim();
  const liveAfter = run("git", ["rev-parse", "HEAD"], { cwd: runPath, capture: true }).stdout.trim();
  if (liveStatus || liveAfter !== liveHead) {
    throw new Error("301 recording rehearsal changed the live workspace");
  }
}

const sourceBefore = sourceDigest(root);

try {
  copyToolkitSource();

  for (let pass = 1; pass <= 2; pass += 1) {
    console.log(`\n=== Technical rehearsal pass ${pass}/2 ===`);

    const run101 = prepareFresh("101");
    await probe101Server();
    demo("101", "checkpoint", "pause-resume-complete");
    demo("101", "check");

    const run201 = prepareFresh("201");
    rehearse201(run201);

    const run301 = prepareFresh("301");
    await rehearse301(run301, pass);
  }

  const sourceAfter = sourceDigest(root);
  if (sourceAfter !== sourceBefore) {
    throw new Error("Acceptance changed toolkit source files");
  }

  console.log("\nAcceptance passed: two fresh technical runs of 101, 201, and 301, including the 301 SSO branch matrix and direct Codex exec contract.");
  console.log("Timed human facilitation rehearsals remain a trainer release gate.");
} finally {
  fs.rmSync(scratch, { recursive: true, force: true });
}
