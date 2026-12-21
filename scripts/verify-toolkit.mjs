#!/usr/bin/env node

import { spawnSync } from "node:child_process";
import { lstat, readFile, readdir } from "node:fs/promises";
import { dirname, extname, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const demoIds = ["101", "201", "301"];
const failures = [];

function fail(message) {
  failures.push(message);
}

function isSafeRelativePath(value) {
  return (
    typeof value === "string" &&
    value.length > 0 &&
    !value.startsWith("/") &&
    !value.split(/[\\/]/).some((segment) => !segment || segment === "." || segment === "..")
  );
}

function isWithin(parent, candidate) {
  const path = relative(parent, candidate);
  return path === "" || (!path.startsWith(`..${sep}`) && path !== ".." && !path.startsWith(sep));
}

async function readJson(path) {
  try {
    return JSON.parse(await readFile(path, "utf8"));
  } catch (error) {
    fail(`${relative(root, path)} is missing or invalid JSON: ${error.message}`);
    return null;
  }
}

async function lstatOrNull(path) {
  try {
    return await lstat(path);
  } catch (error) {
    if (error.code === "ENOENT") return null;
    fail(`cannot inspect ${relative(root, path)}: ${error.message}`);
    return null;
  }
}

async function validateTree(path, label, { skipBuildDirectories = false } = {}) {
  let entries;
  try {
    entries = await readdir(path, { withFileTypes: true });
  } catch (error) {
    fail(`${label} is unreadable: ${error.message}`);
    return;
  }

  for (const entry of entries) {
    if (skipBuildDirectories && ["node_modules", "dist"].includes(entry.name)) continue;
    const child = resolve(path, entry.name);
    if (entry.isSymbolicLink()) {
      fail(`${label} contains forbidden symbolic link: ${relative(root, child)}`);
    } else if (entry.isDirectory()) {
      await validateTree(child, label, { skipBuildDirectories });
    } else if (!entry.isFile()) {
      fail(`${label} contains a non-file entry: ${relative(root, child)}`);
    }
  }
}

async function walk(path) {
  const entries = await readdir(path, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    if (
      [
        ".git",
        ".demo-runs",
        "201-demo",
        "201-demo-complete",
        "301-demo",
        "301-demo-complete",
        "node_modules",
        "dist",
      ].includes(entry.name)
    ) continue;

    const child = resolve(path, entry.name);
    if (entry.isSymbolicLink()) {
      fail(`toolkit contains forbidden symbolic link: ${relative(root, child)}`);
    } else if (entry.isDirectory()) {
      files.push(...(await walk(child)));
    } else if (entry.isFile()) {
      files.push(child);
    } else {
      fail(`toolkit contains a non-file entry: ${relative(root, child)}`);
    }
  }

  return files;
}

async function validateSourceSnapshot(starter, id, treeId) {
  if (typeof treeId !== "string" || !/^[0-9a-f]{40}$/.test(treeId)) {
    fail(`demos/${id}/demo.json sourceSnapshotTree must be a full Git tree ID`);
    return;
  }

  const tree = spawnSync("git", ["ls-tree", "-r", treeId], {
    cwd: root,
    encoding: "utf8",
  });
  if (tree.status !== 0) {
    fail(`demos/${id} source snapshot tree ${treeId} is unavailable: ${tree.stderr.trim()}`);
    return;
  }

  const expected = tree.stdout
    .trim()
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const separator = line.indexOf("\t");
      const [mode] = line.slice(0, separator).split(" ");
      return { mode, path: line.slice(separator + 1) };
    })
    .sort((left, right) => left.path.localeCompare(right.path));
  const actual = (await walk(starter))
    .map((file) => relative(starter, file).split(sep).join("/"))
    .sort((left, right) => left.localeCompare(right));
  const expectedPaths = expected.map((entry) => entry.path);

  if (JSON.stringify(actual) !== JSON.stringify(expectedPaths)) {
    const missing = expectedPaths.filter((file) => !actual.includes(file));
    const extra = actual.filter((file) => !expectedPaths.includes(file));
    fail(
      `demos/${id}/starter is not the exact ${treeId} tree` +
        `${missing.length ? `; missing: ${missing.join(", ")}` : ""}` +
        `${extra.length ? `; extra: ${extra.join(", ")}` : ""}`,
    );
    return;
  }

  for (const entry of expected) {
    const source = spawnSync("git", ["show", `${treeId}:${entry.path}`], {
      cwd: root,
      encoding: null,
      maxBuffer: 20 * 1024 * 1024,
    });
    if (source.status !== 0) {
      fail(`cannot read ${entry.path} from source snapshot ${treeId}`);
      continue;
    }
    const localPath = resolve(starter, entry.path);
    const local = await readFile(localPath);
    if (!source.stdout.equals(local)) {
      fail(`demos/${id}/starter/${entry.path} differs from source snapshot ${treeId}`);
    }
    const stat = await lstat(localPath);
    const expectedExecutable = entry.mode === "100755";
    const actualExecutable = (stat.mode & 0o111) !== 0;
    if (expectedExecutable !== actualExecutable) {
      fail(`demos/${id}/starter/${entry.path} has a different executable mode than ${treeId}`);
    }
  }
}

for (const id of demoIds) {
  const demoRoot = resolve(root, "demos", id);
  const starter = resolve(demoRoot, "starter");
  const manifest = await readJson(resolve(demoRoot, "demo.json"));
  const markerPath = resolve(starter, ".codex-demo.json");
  const markerStat = await lstatOrNull(markerPath);
  const marker = markerStat?.isFile() ? await readJson(markerPath) : null;
  await validateTree(starter, `demos/${id}/starter`, { skipBuildDirectories: true });

  if (manifest) {
    if (manifest.id !== id) fail(`demos/${id}/demo.json has id ${manifest.id}`);
    if (!manifest.title || !manifest.templateVersion) {
      fail(`demos/${id}/demo.json must define title and templateVersion`);
    }
    for (const field of ["runDirectory", "recordingDirectory"]) {
      if (manifest[field] !== undefined && !/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(manifest[field])) {
        fail(`demos/${id}/demo.json has an unsafe ${field}`);
      }
    }
    if (manifest.runLocation !== undefined && manifest.runLocation !== "toolkit-root") {
      fail(`demos/${id}/demo.json has an invalid runLocation`);
    }
    if (
      manifest.recordingDirectory !== undefined &&
      manifest.recordingDirectory === (manifest.runDirectory ?? manifest.id)
    ) {
      fail(`demos/${id}/demo.json must use different live and recording directories`);
    }
    if (!Array.isArray(manifest.requiredTools) || manifest.requiredTools.length === 0) {
      fail(`demos/${id}/demo.json must list requiredTools`);
    }
    if (!manifest.scripts?.check) fail(`demos/${id}/demo.json must define scripts.check`);
    if (!Array.isArray(manifest.recoveryCheckpoints)) {
      fail(`demos/${id}/demo.json must define recoveryCheckpoints`);
    }
    if (manifest.sourceSnapshotTree) {
      await validateSourceSnapshot(starter, id, manifest.sourceSnapshotTree);
    } else if (!marker) {
      fail(`demos/${id}/starter/.codex-demo.json is missing or invalid`);
    }

    if (manifest.repositoryBranches !== undefined) {
      const config = manifest.repositoryBranches;
      const safeBranch = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
      if (!config || typeof config !== "object" || Array.isArray(config)) {
        fail(`demos/${id}/demo.json repositoryBranches must be an object`);
      } else if (manifest.sourceSnapshotTree) {
        fail(`demos/${id}/demo.json cannot combine repositoryBranches with sourceSnapshotTree`);
      } else if (!safeBranch.test(config.default ?? "")) {
        fail(`demos/${id}/demo.json repositoryBranches.default is invalid`);
      } else if (!Array.isArray(config.branches) || config.branches.length === 0) {
        fail(`demos/${id}/demo.json repositoryBranches.branches must be non-empty`);
      } else {
        const branchNames = new Set();
        for (const [index, branch] of config.branches.entries()) {
          if (!branch || typeof branch !== "object" || !safeBranch.test(branch.name ?? "")) {
            fail(`demos/${id}/demo.json contains an invalid repository branch`);
            continue;
          }
          if (branchNames.has(branch.name)) {
            fail(`demos/${id}/demo.json repeats repository branch ${branch.name}`);
            continue;
          }
          if (index === 0) {
            if (
              branch.name !== config.default ||
              branch.source !== "starter" ||
              branch.base !== undefined ||
              branch.overlay !== undefined
            ) {
              fail(`demos/${id}/demo.json must declare the default branch first from starter`);
            }
          } else if (typeof branch.base !== "string" || !branchNames.has(branch.base)) {
            fail(`demos/${id} branch ${branch.name} must name an earlier base branch`);
          } else if (branch.source !== undefined || !isSafeRelativePath(branch.overlay)) {
            fail(`demos/${id} branch ${branch.name} must define one safe overlay`);
          } else {
            const branchesRoot = resolve(demoRoot, "branches");
            const overlay = resolve(branchesRoot, branch.overlay);
            if (!isWithin(branchesRoot, overlay)) {
              fail(`demos/${id} branch ${branch.name} overlay escapes branches/`);
            } else {
              const overlayStat = await lstatOrNull(overlay);
              if (!overlayStat?.isDirectory() || overlayStat.isSymbolicLink()) {
                fail(`demos/${id} branch ${branch.name} overlay is missing or not a real directory`);
              } else {
                await validateTree(overlay, `demos/${id} branch ${branch.name}`);
              }
            }
          }
          branchNames.add(branch.name);
        }
      }
    }

    const checkpointIds = new Set();
    for (const checkpoint of manifest.recoveryCheckpoints ?? []) {
      if (!isSafeRelativePath(checkpoint.id) || !isSafeRelativePath(checkpoint.path)) {
        fail(`demos/${id}/demo.json contains an unsafe checkpoint path`);
        continue;
      }
      if (checkpointIds.has(checkpoint.id)) {
        fail(`demos/${id}/demo.json repeats checkpoint ${checkpoint.id}`);
      }
      checkpointIds.add(checkpoint.id);

      const recoveryRoot = resolve(demoRoot, "recovery");
      const checkpointRoot = resolve(recoveryRoot, checkpoint.path);
      if (!isWithin(recoveryRoot, checkpointRoot)) {
        fail(`demos/${id} checkpoint ${checkpoint.id} escapes recovery/`);
        continue;
      }

      const checkpointStat = await lstatOrNull(checkpointRoot);
      if (!checkpointStat?.isDirectory() || checkpointStat.isSymbolicLink()) {
        fail(`demos/${id} checkpoint ${checkpoint.id} is missing or not a real directory`);
        continue;
      }

      const overlay = resolve(checkpointRoot, "overlay");
      const patch = resolve(checkpointRoot, "changes.patch");
      const overlayStat = await lstatOrNull(overlay);
      const patchStat = await lstatOrNull(patch);
      const hasOverlay = overlayStat?.isDirectory() && !overlayStat.isSymbolicLink();
      const hasPatch = patchStat?.isFile() && !patchStat.isSymbolicLink();

      if (!hasOverlay && !hasPatch) {
        fail(`demos/${id} checkpoint ${checkpoint.id} needs overlay/ or changes.patch`);
      }
      if (overlayStat?.isSymbolicLink() || patchStat?.isSymbolicLink()) {
        fail(`demos/${id} checkpoint ${checkpoint.id} may not use symbolic links`);
      }
      if (hasOverlay) await validateTree(overlay, `demos/${id} checkpoint ${checkpoint.id}`);

      if (hasPatch) {
        const result = spawnSync("git", ["apply", "--check", patch], {
          cwd: starter,
          encoding: "utf8",
        });
        if (result.status !== 0) {
          fail(`demos/${id} checkpoint ${checkpoint.id} patch does not apply: ${result.stderr.trim()}`);
        }
      }
    }
  }

  if (manifest && marker) {
    if (marker.id !== id || marker.templateVersion !== manifest.templateVersion) {
      fail(`demos/${id}/starter/.codex-demo.json does not match its manifest`);
    }
  }

  const packagePath = resolve(starter, "package.json");
  const lockPath = resolve(starter, "package-lock.json");
  const packageJson = await readJson(packagePath);
  const lockStat = await lstatOrNull(lockPath);
  const lock = lockStat?.isFile() ? await readJson(lockPath) : null;
  if (packageJson && lock) {
    const lockedRoot = lock.packages?.[""];
    if (lock.lockfileVersion !== 3 || !lockedRoot) {
      fail(`demos/${id}/starter/package-lock.json must be a v3 lockfile with a root package`);
    } else {
      if (lockedRoot.name !== packageJson.name) {
        fail(`demos/${id} package and lockfile names do not match`);
      }
      if ((lockedRoot.version ?? null) !== (packageJson.version ?? null)) {
        fail(`demos/${id} package and lockfile versions do not match`);
      }
    }
  }
  if (packageJson && !lock) {
    const dependencyCount = Object.keys(packageJson.dependencies ?? {}).length +
      Object.keys(packageJson.devDependencies ?? {}).length +
      Object.keys(packageJson.optionalDependencies ?? {}).length;
    if (dependencyCount > 0) {
      fail(`demos/${id} declares dependencies but has no package-lock.json`);
    }
    const install = manifest?.scripts?.install;
    if (Array.isArray(install) && install[0] === "npm" && install[1] === "ci") {
      fail(`demos/${id} configures npm ci but has no package-lock.json`);
    }
  }

  const scriptsDirectory = resolve(starter, "scripts");
  const scriptsStat = await lstatOrNull(scriptsDirectory);
  if (scriptsStat?.isDirectory()) {
    for (const entry of await readdir(scriptsDirectory, { withFileTypes: true })) {
      if (!entry.isFile() || extname(entry.name)) continue;
      const script = resolve(scriptsDirectory, entry.name);
      const source = await readFile(script, "utf8");
      const stat = await lstat(script);
      if (source.startsWith("#!") && (stat.mode & 0o111) === 0) {
        fail(`${relative(root, script)} has a shebang but is not executable`);
      }
    }
  }

  for (const branch of manifest?.repositoryBranches?.branches?.slice(1) ?? []) {
    if (!isSafeRelativePath(branch.overlay)) continue;
    const scriptsDirectory = resolve(demoRoot, "branches", branch.overlay, "scripts");
    const scriptsStat = await lstatOrNull(scriptsDirectory);
    if (!scriptsStat?.isDirectory()) continue;
    for (const entry of await readdir(scriptsDirectory, { withFileTypes: true })) {
      if (!entry.isFile()) continue;
      const script = resolve(scriptsDirectory, entry.name);
      const source = await readFile(script, "utf8");
      const stat = await lstat(script);
      if (source.startsWith("#!") && (stat.mode & 0o111) === 0) {
        fail(`${relative(root, script)} has a shebang but is not executable`);
      }
    }
  }

  try {
    const provenance = await readFile(resolve(demoRoot, "PROVENANCE.md"), "utf8");
    if (!/original|pre-pause/i.test(provenance) || !/synthetic/i.test(provenance)) {
      fail(`demos/${id}/PROVENANCE.md must identify original/pre-pause and synthetic material`);
    }
    if (!/restricted/i.test(provenance)) {
      fail(`demos/${id}/PROVENANCE.md must state the restricted-material boundary`);
    }
  } catch (error) {
    fail(`demos/${id}/PROVENANCE.md is missing: ${error.message}`);
  }
}

const forbiddenNames = new Set([".env", ".env.local", "id_rsa", "id_ed25519"]);
const secretPatterns = [
  ["private key", new RegExp(["-----BEGIN ", "PRIVATE KEY-----"].join(""))],
  ["OpenAI API key", new RegExp(["sk-", "proj-[A-Za-z0-9_-]{20,}"].join(""))],
  ["GitHub token", new RegExp(["gh", "[ps]_[A-Za-z0-9]{30,}"].join(""))],
  ["AWS access key", new RegExp(["AK", "IA[0-9A-Z]{16}"].join(""))],
];

for (const path of await walk(root)) {
  const name = path.split(sep).at(-1);
  if (forbiddenNames.has(name)) fail(`forbidden secret-bearing filename: ${relative(root, path)}`);

  if (/\.(?:png|jpe?g|gif|webp|woff2?|zip|pptx|pdf)$/i.test(path)) continue;

  let content;
  try {
    content = await readFile(path, "utf8");
  } catch {
    continue;
  }

  for (const [label, pattern] of secretPatterns) {
    if (pattern.test(content)) fail(`${label} pattern found in ${relative(root, path)}`);
  }

  if (path.endsWith("package-lock.json")) {
    const lock = JSON.parse(content);
    for (const entry of Object.values(lock.packages ?? {})) {
      if (!entry?.resolved) continue;
      const host = new URL(entry.resolved).hostname;
      if (host !== "registry.npmjs.org") {
        fail(`non-public npm lockfile source ${host} in ${relative(root, path)}`);
      }
    }
  }
}

if (failures.length > 0) {
  console.error("Toolkit verification failed:\n");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log(
  "Toolkit verification passed: manifests, branch fixtures, exact source snapshots, runtime identities, locks, executables, recovery trees, provenance, public dependencies, and secret scan are clean.",
);
