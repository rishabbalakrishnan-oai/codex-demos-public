#!/usr/bin/env node

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import readline from 'node:readline/promises';

const SCRIPT_DIRECTORY = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_TOOLKIT_ROOT = path.resolve(SCRIPT_DIRECTORY, '..');
const MARKER_FILE = '.codex-demo.json';
const SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;
const SAFE_BRANCH = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

class CliError extends Error {
  constructor(message, exitCode = 1) {
    super(message);
    this.exitCode = exitCode;
  }
}

function toolkitRoot() {
  const configured = process.env.CODEX_DEMOS_ROOT;
  if (!configured) return DEFAULT_TOOLKIT_ROOT;
  if (!path.isAbsolute(configured)) {
    throw new CliError('CODEX_DEMOS_ROOT must be an absolute path.');
  }
  return path.resolve(configured);
}

function runsRoot(root) {
  const absoluteRoot = path.resolve(root);
  let rootStat;
  try {
    rootStat = fs.lstatSync(absoluteRoot);
  } catch (error) {
    throw new CliError(`Cannot access toolkit root ${absoluteRoot}: ${error.message}`);
  }
  if (rootStat.isSymbolicLink() || !rootStat.isDirectory()) {
    throw new CliError('Toolkit root must be a real directory, not a symbolic link.');
  }

  const candidate = path.join(absoluteRoot, '.demo-runs');
  let stat;
  try {
    stat = fs.lstatSync(candidate);
  } catch (error) {
    if (error.code !== 'ENOENT') {
      throw new CliError(`Cannot inspect ${candidate}: ${error.message}`);
    }
  }
  if (stat) {
    if (stat.isSymbolicLink() || !stat.isDirectory()) {
      throw new CliError(`${candidate} must be a real directory, not a symbolic link.`);
    }
    if (!isWithin(fs.realpathSync(absoluteRoot), fs.realpathSync(candidate))) {
      throw new CliError(`${candidate} resolves outside the toolkit root.`);
    }
  }
  return candidate;
}

function runParent(root, manifest) {
  if (manifest.runLocation === 'toolkit-root') {
    const absoluteRoot = path.resolve(root);
    const stat = fs.lstatSync(absoluteRoot);
    if (stat.isSymbolicLink() || !stat.isDirectory()) {
      throw new CliError('Toolkit root must be a real directory, not a symbolic link.');
    }
    return absoluteRoot;
  }
  return runsRoot(root);
}

function assertSafeId(value, label) {
  if (typeof value !== 'string' || !SAFE_ID.test(value)) {
    throw new CliError(`Invalid ${label}: ${JSON.stringify(value)}.`);
  }
}

function isWithin(parent, candidate) {
  const relative = path.relative(parent, candidate);
  return relative === '' || (!relative.startsWith(`..${path.sep}`) && relative !== '..' && !path.isAbsolute(relative));
}

function safeRelativePath(base, relative, label) {
  if (typeof relative !== 'string' || relative.length === 0 || path.isAbsolute(relative)) {
    throw new CliError(`Invalid ${label}: ${JSON.stringify(relative)}.`);
  }
  const segments = relative.split(/[\\/]/);
  if (segments.some((segment) => segment === '' || segment === '.' || segment === '..')) {
    throw new CliError(`Invalid ${label}: traversal segments are not allowed in ${JSON.stringify(relative)}.`);
  }
  const resolved = path.resolve(base, relative);
  if (!isWithin(path.resolve(base), resolved)) {
    throw new CliError(`${label} escapes its allowed directory: ${JSON.stringify(relative)}.`);
  }
  return resolved;
}

function readJson(file, label) {
  let source;
  try {
    source = fs.readFileSync(file, 'utf8');
  } catch (error) {
    throw new CliError(`Cannot read ${label} at ${file}: ${error.message}`);
  }

  try {
    return JSON.parse(source);
  } catch (error) {
    throw new CliError(`Invalid JSON in ${label} at ${file}: ${error.message}`);
  }
}

function normalizeCommand(spec, label) {
  if (Array.isArray(spec)) {
    if (spec.length === 0 || spec.some((part) => typeof part !== 'string')) {
      throw new CliError(`${label} must be a non-empty array of strings.`);
    }
    return { command: spec[0], args: spec.slice(1), shell: false };
  }

  if (typeof spec === 'string' && spec.trim()) {
    return { command: spec, args: [], shell: true };
  }

  if (
    spec &&
    typeof spec === 'object' &&
    typeof spec.command === 'string' &&
    spec.command &&
    (spec.args === undefined || (Array.isArray(spec.args) && spec.args.every((part) => typeof part === 'string')))
  ) {
    return { command: spec.command, args: spec.args ?? [], shell: false };
  }

  throw new CliError(`${label} must be an argv array, command string, or { command, args } object.`);
}

function validateManifest(manifest, manifestFile, expectedId) {
  if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) {
    throw new CliError(`Manifest ${manifestFile} must contain an object.`);
  }
  if (manifest.id !== expectedId) {
    throw new CliError(`Manifest ID mismatch: expected ${expectedId}, found ${JSON.stringify(manifest.id)}.`);
  }
  if (typeof manifest.title !== 'string' || !manifest.title.trim()) {
    throw new CliError(`Manifest ${manifestFile} requires a title.`);
  }
  if (typeof manifest.templateVersion !== 'string' || !manifest.templateVersion.trim()) {
    throw new CliError(`Manifest ${manifestFile} requires a string templateVersion.`);
  }
  for (const field of ['runDirectory', 'recordingDirectory']) {
    if (manifest[field] !== undefined) assertSafeId(manifest[field], field);
  }
  if (manifest.runLocation !== undefined && manifest.runLocation !== 'toolkit-root') {
    throw new CliError(`Manifest ${manifestFile} has an invalid runLocation.`);
  }
  const runDirectory = manifest.runDirectory ?? manifest.id;
  if (manifest.recordingDirectory === runDirectory) {
    throw new CliError(`Manifest ${manifestFile} must use different live and recording directories.`);
  }
  if (
    manifest.sourceSnapshotTree !== undefined &&
    (typeof manifest.sourceSnapshotTree !== 'string' || !/^[0-9a-f]{40}$/.test(manifest.sourceSnapshotTree))
  ) {
    throw new CliError(`Manifest ${manifestFile} sourceSnapshotTree must be a full Git tree ID.`);
  }
  if (manifest.requiredTools !== undefined && !Array.isArray(manifest.requiredTools)) {
    throw new CliError(`Manifest ${manifestFile} requiredTools must be an array.`);
  }
  if (!manifest.scripts || typeof manifest.scripts !== 'object' || Array.isArray(manifest.scripts)) {
    throw new CliError(`Manifest ${manifestFile} requires a scripts object.`);
  }
  for (const [name, command] of Object.entries(manifest.scripts)) {
    normalizeCommand(command, `scripts.${name}`);
  }
  if (!Array.isArray(manifest.recoveryCheckpoints)) {
    throw new CliError(`Manifest ${manifestFile} recoveryCheckpoints must be an array.`);
  }
  const checkpointIds = new Set();
  for (const checkpoint of manifest.recoveryCheckpoints) {
    if (!checkpoint || typeof checkpoint !== 'object') {
      throw new CliError(`Manifest ${manifestFile} contains an invalid recovery checkpoint.`);
    }
    assertSafeId(checkpoint.id, 'checkpoint ID');
    if (checkpointIds.has(checkpoint.id)) {
      throw new CliError(`Manifest ${manifestFile} repeats checkpoint ${checkpoint.id}.`);
    }
    checkpointIds.add(checkpoint.id);
    safeRelativePath(path.join(path.dirname(manifestFile), 'recovery'), checkpoint.path, 'checkpoint path');
  }
  if (manifest.repositoryBranches !== undefined) {
    const config = manifest.repositoryBranches;
    if (!config || typeof config !== 'object' || Array.isArray(config)) {
      throw new CliError(`Manifest ${manifestFile} repositoryBranches must be an object.`);
    }
    if (manifest.sourceSnapshotTree) {
      throw new CliError(`Manifest ${manifestFile} cannot combine repositoryBranches with sourceSnapshotTree.`);
    }
    if (typeof config.default !== 'string' || !SAFE_BRANCH.test(config.default)) {
      throw new CliError(`Manifest ${manifestFile} repositoryBranches.default is invalid.`);
    }
    if (!Array.isArray(config.branches) || config.branches.length === 0) {
      throw new CliError(`Manifest ${manifestFile} repositoryBranches.branches must be a non-empty array.`);
    }
    const branchNames = new Set();
    for (const [index, branch] of config.branches.entries()) {
      if (!branch || typeof branch !== 'object' || Array.isArray(branch)) {
        throw new CliError(`Manifest ${manifestFile} contains an invalid repository branch.`);
      }
      if (typeof branch.name !== 'string' || !SAFE_BRANCH.test(branch.name)) {
        throw new CliError(`Manifest ${manifestFile} contains an invalid repository branch name.`);
      }
      if (branchNames.has(branch.name)) {
        throw new CliError(`Manifest ${manifestFile} repeats repository branch ${branch.name}.`);
      }
      if (index === 0) {
        if (branch.name !== config.default || branch.source !== 'starter' || branch.base || branch.overlay) {
          throw new CliError(
            `Manifest ${manifestFile} must declare its default repository branch first with source "starter".`,
          );
        }
      } else {
        if (typeof branch.base !== 'string' || !branchNames.has(branch.base)) {
          throw new CliError(
            `Manifest ${manifestFile} repository branch ${branch.name} must name an earlier base branch.`,
          );
        }
        if (branch.source !== undefined || typeof branch.overlay !== 'string') {
          throw new CliError(
            `Manifest ${manifestFile} repository branch ${branch.name} must define one overlay.`,
          );
        }
        safeRelativePath(path.join(path.dirname(manifestFile), 'branches'), branch.overlay, 'branch overlay');
      }
      branchNames.add(branch.name);
    }
  }
  return manifest;
}

function loadManifest(root, id) {
  assertSafeId(id, 'demo ID');
  const demosRoot = path.join(root, 'demos');
  const demoRoot = safeRelativePath(demosRoot, id, 'demo path');
  const manifestFile = path.join(demoRoot, 'demo.json');
  const manifest = validateManifest(readJson(manifestFile, 'demo manifest'), manifestFile, id);
  return { ...manifest, demoRoot, manifestFile };
}

function listManifests(root) {
  const demosRoot = path.join(root, 'demos');
  let entries;
  try {
    entries = fs.readdirSync(demosRoot, { withFileTypes: true });
  } catch (error) {
    throw new CliError(`Cannot list demos at ${demosRoot}: ${error.message}`);
  }
  return entries
    .filter((entry) => entry.isDirectory() && SAFE_ID.test(entry.name))
    .map((entry) => loadManifest(root, entry.name))
    .sort((left, right) => left.id.localeCompare(right.id, undefined, { numeric: true }));
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    cwd: options.cwd,
    env: options.env ?? process.env,
    encoding: 'utf8',
    shell: options.shell ?? false,
    stdio: options.capture ? ['ignore', 'pipe', 'pipe'] : 'inherit',
  });
  if (result.error) {
    throw new CliError(`Unable to run ${command}: ${result.error.message}`);
  }
  return result;
}

function childExitCode(result) {
  if (Number.isInteger(result.status)) return result.status;
  return 1;
}

function runRequired(command, args, options = {}, description = command) {
  const result = run(command, args, options);
  if (result.status !== 0) {
    let detail = '';
    if (options.capture) {
      const output = [result.stdout, result.stderr].filter(Boolean).join('\n').trim();
      if (output) detail = `\n${output}`;
    }
    throw new CliError(`${description} failed with exit code ${childExitCode(result)}.${detail}`, childExitCode(result));
  }
  return result;
}

function runConfigured(spec, cwd, label) {
  const command = normalizeCommand(spec, label);
  return run(command.command, command.args, { cwd, shell: command.shell });
}

function git(cwd, args, options = {}) {
  return runRequired('git', args, { cwd, capture: options.capture ?? false }, `git ${args.join(' ')}`);
}

function copyTree(source, destination, { skipBuildDirectories = true } = {}) {
  let stat;
  try {
    stat = fs.lstatSync(source);
  } catch (error) {
    throw new CliError(`Cannot copy ${source}: ${error.message}`);
  }
  if (stat.isSymbolicLink()) {
    throw new CliError(`Refusing to copy symbolic link ${source}.`);
  }
  if (stat.isDirectory()) {
    fs.mkdirSync(destination, { recursive: true });
    for (const entry of fs.readdirSync(source)) {
      if (entry === '.git' || (skipBuildDirectories && entry === 'node_modules')) continue;
      copyTree(path.join(source, entry), path.join(destination, entry), { skipBuildDirectories });
    }
    return;
  }
  if (!stat.isFile()) {
    throw new CliError(`Refusing to copy non-file ${source}.`);
  }
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.copyFileSync(source, destination);
  fs.chmodSync(destination, stat.mode);
}

function preflightCheckpoint(manifest, checkpoint) {
  const scratch = fs.mkdtempSync(path.join(tmpdir(), 'codex-demo-checkpoint-'));
  try {
    copyTree(path.join(manifest.demoRoot, 'starter'), scratch);
    ensureMarker(scratch, manifest);
    if (checkpoint.overlay) copyTree(checkpoint.overlay, scratch, { skipBuildDirectories: false });
    if (checkpoint.patch) {
      runRequired(
        'git',
        ['apply', '--check', '--whitespace=nowarn', checkpoint.patch],
        { cwd: scratch, capture: true },
        `checkpoint patch validation for ${checkpoint.id}`,
      );
      runRequired(
        'git',
        ['apply', '--whitespace=nowarn', checkpoint.patch],
        { cwd: scratch, capture: true },
        `checkpoint patch rehearsal for ${checkpoint.id}`,
      );
    }
    validateMarker(scratch, manifest, { requireTracked: false });
  } finally {
    fs.rmSync(scratch, { recursive: true, force: true });
  }
}

function markerValues(marker) {
  return {
    id: marker.id ?? marker.demoId,
    templateVersion: marker.templateVersion ?? marker.version,
  };
}

function ensureMarker(directory, manifest) {
  const markerPath = path.join(directory, MARKER_FILE);
  if (manifest.sourceSnapshotTree) {
    if (fs.existsSync(markerPath)) {
      throw new CliError(
        `Source-preserving demo ${manifest.id} may not contain ${MARKER_FILE}; runtime identity belongs in Git config.`,
      );
    }
    return;
  }
  if (fs.existsSync(markerPath)) {
    validateMarker(directory, manifest, { requireTracked: false });
    return;
  }
  fs.writeFileSync(
    markerPath,
    `${JSON.stringify({ id: manifest.id, templateVersion: manifest.templateVersion }, null, 2)}\n`,
  );
}

function validateMarker(directory, manifest, { requireTracked = true } = {}) {
  const markerPath = path.join(directory, MARKER_FILE);
  if (manifest.sourceSnapshotTree) {
    if (fs.existsSync(markerPath)) {
      throw new CliError(
        `Source-preserving demo ${manifest.id} contains unexpected ${MARKER_FILE}; its tracked tree must remain exact.`,
      );
    }
    if (requireTracked) {
      const id = run('git', ['config', '--get', 'codex.demo-id'], { cwd: directory, capture: true });
      const templateVersion = run('git', ['config', '--get', 'codex.template-version'], {
        cwd: directory,
        capture: true,
      });
      if (
        id.status !== 0 ||
        templateVersion.status !== 0 ||
        id.stdout.trim() !== manifest.id ||
        templateVersion.stdout.trim() !== manifest.templateVersion
      ) {
        throw new CliError(
          `Demo Git identity mismatch at ${directory}: expected ${manifest.id}@${manifest.templateVersion}.`,
        );
      }
    }
    return { id: manifest.id, templateVersion: manifest.templateVersion };
  }
  const marker = readJson(markerPath, 'demo marker');
  const values = markerValues(marker);
  if (values.id !== manifest.id || values.templateVersion !== manifest.templateVersion) {
    throw new CliError(
      `Demo marker mismatch at ${markerPath}: expected ${manifest.id}@${manifest.templateVersion}, ` +
        `found ${JSON.stringify(values.id)}@${JSON.stringify(values.templateVersion)}.`,
    );
  }
  if (requireTracked) {
    runRequired(
      'git',
      ['ls-files', '--error-unmatch', '--', MARKER_FILE],
      { cwd: directory, capture: true },
      `tracked marker validation for ${directory}`,
    );
  }
  return marker;
}

function realDirectory(directory, label) {
  if (!path.isAbsolute(directory)) throw new CliError(`${label} must be an absolute path.`);
  let stat;
  try {
    stat = fs.lstatSync(directory);
  } catch (error) {
    throw new CliError(`Cannot access ${label} ${directory}: ${error.message}`);
  }
  if (stat.isSymbolicLink() || !stat.isDirectory()) {
    throw new CliError(`${label} must be a real directory, not a symbolic link.`);
  }
  return fs.realpathSync(directory);
}

function defaultRunPath(root, manifest) {
  const directory = manifest.runDirectory ?? manifest.id;
  assertSafeId(directory, 'run directory');
  return safeRelativePath(runParent(root, manifest), directory, 'run path');
}

function recordingRunPath(root, manifest) {
  if (!manifest.recordingDirectory) return undefined;
  assertSafeId(manifest.recordingDirectory, 'recording directory');
  return safeRelativePath(runParent(root, manifest), manifest.recordingDirectory, 'recording run path');
}

function validateStandaloneRun(expected, manifest, label) {
  const base = realDirectory(expected, label);
  const realRunsRoot = fs.realpathSync(path.dirname(expected));
  if (!isWithin(realRunsRoot, base) || path.dirname(base) !== realRunsRoot) {
    throw new CliError(`${label} resolves outside its expected path: ${expected}.`);
  }
  const topLevel = git(base, ['rev-parse', '--show-toplevel'], { capture: true }).stdout.trim();
  if (fs.realpathSync(topLevel) !== base) {
    throw new CliError(`${label} ${base} is not a standalone Git repository.`);
  }
  const gitPath = path.join(base, '.git');
  const gitStat = fs.lstatSync(gitPath);
  if (!gitStat.isDirectory() || gitStat.isSymbolicLink()) {
    throw new CliError(`${label} ${base} must contain its own .git directory.`);
  }
  const commonOutput = git(base, ['rev-parse', '--git-common-dir'], { capture: true }).stdout.trim();
  const commonPath = path.isAbsolute(commonOutput) ? commonOutput : path.resolve(base, commonOutput);
  if (fs.realpathSync(commonPath) !== fs.realpathSync(gitPath)) {
    throw new CliError(`${label} ${base} does not own its Git common directory.`);
  }
  validateMarker(base, manifest);
  return base;
}

function validateBaseRun(root, manifest) {
  return validateStandaloneRun(defaultRunPath(root, manifest), manifest, 'base run');
}

function validateRecordingRun(root, manifest) {
  const expected = recordingRunPath(root, manifest);
  if (!expected) throw new CliError(`Demo ${manifest.id} does not define a recording workspace.`);
  return validateStandaloneRun(expected, manifest, 'recording run');
}

function validateWorkspace(root, manifest, requestedWorkspace) {
  const base = validateBaseRun(root, manifest);
  if (requestedWorkspace === undefined) return base;
  if (!path.isAbsolute(requestedWorkspace)) {
    throw new CliError('--workspace must be an absolute path.');
  }
  const workspace = realDirectory(path.resolve(requestedWorkspace), 'workspace');
  const topLevelOutput = git(workspace, ['rev-parse', '--show-toplevel'], { capture: true }).stdout.trim();
  const topLevel = fs.realpathSync(topLevelOutput);
  if (workspace !== topLevel) {
    throw new CliError(`Workspace must name the Git worktree root: ${topLevel}.`);
  }
  validateMarker(workspace, manifest);

  const declaredRuns = [base];
  const expectedRecording = recordingRunPath(root, manifest);
  if (expectedRecording && fs.existsSync(expectedRecording)) {
    declaredRuns.push(validateRecordingRun(root, manifest));
  }
  if (declaredRuns.includes(workspace)) return workspace;

  const commonOutput = git(workspace, ['rev-parse', '--git-common-dir'], { capture: true }).stdout.trim();
  const commonPath = path.isAbsolute(commonOutput) ? commonOutput : path.resolve(workspace, commonOutput);
  const commonDirectory = fs.realpathSync(commonPath);
  const declaredGitDirectories = declaredRuns.map((runPath) => fs.realpathSync(path.join(runPath, '.git')));
  if (!declaredGitDirectories.includes(commonDirectory)) {
    throw new CliError(
      `Workspace ${workspace} is not the ${manifest.id} base run, recording run, or one of their Git worktrees.`,
    );
  }
  return workspace;
}

function validateRequiredTools(manifest) {
  for (const entry of manifest.requiredTools ?? []) {
    const tool = typeof entry === 'string' ? entry : entry?.command;
    if (typeof tool !== 'string' || !SAFE_ID.test(tool)) {
      throw new CliError(`Invalid required tool in ${manifest.manifestFile}: ${JSON.stringify(entry)}.`);
    }
    const result = run(tool, ['--version'], { capture: true });
    if (result.status !== 0) {
      throw new CliError(`Required tool is unavailable: ${tool}.`);
    }
  }
}

function runDemoScript(manifest, name, cwd) {
  const spec = manifest.scripts[name];
  if (spec === undefined) {
    throw new CliError(`Demo ${manifest.id} does not support ${name}.`);
  }
  const result = runConfigured(spec, cwd, `scripts.${name}`);
  if (result.status !== 0) {
    throw new CliError(`Demo ${manifest.id} ${name} failed with exit code ${childExitCode(result)}.`, childExitCode(result));
  }
}

function installAndCheckPreparedRun(manifest, runPath) {
  if (fs.existsSync(path.join(runPath, 'package-lock.json'))) {
    if (manifest.scripts.install !== undefined) {
      const install = normalizeCommand(manifest.scripts.install, 'scripts.install');
      if (install.shell || path.basename(install.command) !== 'npm' || install.args[0] !== 'ci') {
        throw new CliError(`Demo ${manifest.id} has a package lock, so scripts.install must invoke npm ci.`);
      }
      runDemoScript(manifest, 'install', runPath);
    } else {
      const install = run('npm', ['ci'], { cwd: runPath });
      if (install.status !== 0) {
        throw new CliError(`Demo ${manifest.id} dependency install failed with exit code ${childExitCode(install)}.`, childExitCode(install));
      }
    }
  } else if (manifest.scripts.install !== undefined) {
    runDemoScript(manifest, 'install', runPath);
  }
  if (manifest.scripts.check !== undefined) runDemoScript(manifest, 'check', runPath);
}

function initializePreparedRun(manifest, starter, runPath) {
  copyTree(starter, runPath);
  ensureMarker(runPath, manifest);
  validateMarker(runPath, manifest, { requireTracked: false });

  git(runPath, ['init', '--quiet']);
  git(runPath, ['config', 'user.name', 'Codex Demo Toolkit']);
  git(runPath, ['config', 'user.email', 'trainer-demos@localhost']);
  if (manifest.sourceSnapshotTree) {
    git(runPath, ['config', 'codex.demo-id', manifest.id]);
    git(runPath, ['config', 'codex.template-version', manifest.templateVersion]);
  }
  fs.appendFileSync(path.join(runPath, '.git', 'info', 'exclude'), '\nnode_modules/\n');

  installAndCheckPreparedRun(manifest, runPath);

  git(runPath, ['add', '-A', '--', '.']);
  git(runPath, ['commit', '--quiet', '-m', `demo-start: ${manifest.id}`]);
  git(runPath, ['tag', 'demo-start']);
  validateMarker(runPath, manifest);
}

function cloneBaselineRun(manifest, sourcePath, recordingPath) {
  const branch = git(sourcePath, ['branch', '--show-current'], { capture: true }).stdout.trim() || 'main';
  runRequired(
    'git',
    ['clone', '--quiet', '--no-hardlinks', sourcePath, recordingPath],
    { capture: true },
    `recording clone for ${manifest.id}`,
  );
  git(recordingPath, ['checkout', '--quiet', '-B', branch, 'demo-start']);
  git(recordingPath, ['remote', 'remove', 'origin']);
  git(recordingPath, ['config', 'user.name', 'Codex Demo Toolkit']);
  git(recordingPath, ['config', 'user.email', 'trainer-demos@localhost']);
  if (manifest.sourceSnapshotTree) {
    git(recordingPath, ['config', 'codex.demo-id', manifest.id]);
    git(recordingPath, ['config', 'codex.template-version', manifest.templateVersion]);
  }
  fs.appendFileSync(path.join(recordingPath, '.git', 'info', 'exclude'), '\nnode_modules/\n');
  installAndCheckPreparedRun(manifest, recordingPath);
  validateMarker(recordingPath, manifest);

  const sourceCommit = git(sourcePath, ['rev-parse', 'demo-start'], { capture: true }).stdout.trim();
  const recordingCommit = git(recordingPath, ['rev-parse', 'HEAD'], { capture: true }).stdout.trim();
  if (recordingCommit !== sourceCommit) {
    throw new CliError(`Recording workspace for ${manifest.id} does not match the demo-start commit.`);
  }
  const status = git(recordingPath, ['status', '--short'], { capture: true }).stdout.trim();
  if (status) {
    throw new CliError(`Recording workspace for ${manifest.id} is dirty after preparation:\n${status}`);
  }
}

function localOriginPath(root, manifest) {
  const generatedRoot = runsRoot(root);
  const origins = path.join(generatedRoot, '.origins');
  if (fs.existsSync(origins)) {
    const stat = fs.lstatSync(origins);
    if (stat.isSymbolicLink() || !stat.isDirectory()) {
      throw new CliError(`${origins} must be a real directory, not a symbolic link.`);
    }
    if (!isWithin(fs.realpathSync(generatedRoot), fs.realpathSync(origins))) {
      throw new CliError(`${origins} resolves outside the generated-runs directory.`);
    }
  }
  const candidate = safeRelativePath(origins, `${manifest.id}.git`, 'local origin path');
  if (fs.existsSync(candidate)) {
    const stat = fs.lstatSync(candidate);
    if (stat.isSymbolicLink() || !stat.isDirectory()) {
      throw new CliError(`${candidate} must be a real directory, not a symbolic link.`);
    }
  }
  return candidate;
}

function configurePreparedRepository(manifest, runPath) {
  git(runPath, ['config', 'user.name', 'Codex Demo Toolkit']);
  git(runPath, ['config', 'user.email', 'trainer-demos@localhost']);
  fs.appendFileSync(path.join(runPath, '.git', 'info', 'exclude'), '\nnode_modules/\n');
}

function resolveBranchOverlay(manifest, branch) {
  const branchesRoot = path.join(manifest.demoRoot, 'branches');
  const overlay = safeRelativePath(branchesRoot, branch.overlay, 'branch overlay');
  let stat;
  try {
    stat = fs.lstatSync(overlay);
  } catch (error) {
    throw new CliError(`Cannot access branch overlay ${overlay}: ${error.message}`);
  }
  if (stat.isSymbolicLink() || !stat.isDirectory()) {
    throw new CliError(`Branch overlay ${overlay} must be a real directory, not a symbolic link.`);
  }
  return overlay;
}

function validateBranchOrigin(manifest, originPath) {
  const bare = git(originPath, ['rev-parse', '--is-bare-repository'], { capture: true }).stdout.trim();
  if (bare !== 'true') {
    throw new CliError(`Local origin for ${manifest.id} is not a bare Git repository.`);
  }
  const head = git(originPath, ['symbolic-ref', '--short', 'HEAD'], { capture: true }).stdout.trim();
  if (head !== manifest.repositoryBranches.default) {
    throw new CliError(`Local origin for ${manifest.id} has unexpected default branch ${head}.`);
  }
  for (const branch of manifest.repositoryBranches.branches) {
    git(originPath, ['rev-parse', '--verify', `refs/heads/${branch.name}`], { capture: true });
  }
}

function createBranchOrigin(root, manifest, starter) {
  const originPath = localOriginPath(root, manifest);
  const seed = fs.mkdtempSync(path.join(tmpdir(), `codex-demo-${manifest.id}-origin-`));
  try {
    copyTree(starter, seed);
    ensureMarker(seed, manifest);
    validateMarker(seed, manifest, { requireTracked: false });
    git(seed, ['init', '--quiet', `--initial-branch=${manifest.repositoryBranches.default}`]);
    configurePreparedRepository(manifest, seed);
    installAndCheckPreparedRun(manifest, seed);
    git(seed, ['add', '-A', '--', '.']);
    git(seed, ['commit', '--quiet', '-m', `demo-start: ${manifest.id}`]);
    git(seed, ['tag', 'demo-start']);

    for (const branch of manifest.repositoryBranches.branches.slice(1)) {
      git(seed, ['switch', '--quiet', '-c', branch.name, branch.base]);
      copyTree(resolveBranchOverlay(manifest, branch), seed, { skipBuildDirectories: false });
      validateMarker(seed, manifest);
      git(seed, ['add', '-A', '--', '.']);
      git(seed, ['commit', '--quiet', '-m', `branch fixture: ${branch.name}`]);
    }
    git(seed, ['switch', '--quiet', manifest.repositoryBranches.default]);

    fs.mkdirSync(path.dirname(originPath), { recursive: true });
    if (fs.existsSync(originPath)) fs.rmSync(originPath, { recursive: true, force: true });
    runRequired(
      'git',
      ['init', '--quiet', '--bare', originPath],
      { capture: true },
      `local origin creation for ${manifest.id}`,
    );
    git(seed, ['remote', 'add', 'origin', originPath]);
    git(seed, ['push', '--quiet', '--all', 'origin']);
    git(seed, ['push', '--quiet', '--tags', 'origin']);
    git(originPath, ['symbolic-ref', 'HEAD', `refs/heads/${manifest.repositoryBranches.default}`]);
    validateBranchOrigin(manifest, originPath);
    return originPath;
  } catch (error) {
    if (fs.existsSync(originPath)) fs.rmSync(originPath, { recursive: true, force: true });
    throw error;
  } finally {
    fs.rmSync(seed, { recursive: true, force: true });
  }
}

function cloneBranchRun(manifest, originPath, runPath) {
  runRequired(
    'git',
    ['clone', '--quiet', '--no-hardlinks', originPath, runPath],
    { capture: true },
    `local-origin clone for ${manifest.id}`,
  );
  configurePreparedRepository(manifest, runPath);
  installAndCheckPreparedRun(manifest, runPath);
  validateMarker(runPath, manifest);

  const branch = git(runPath, ['branch', '--show-current'], { capture: true }).stdout.trim();
  if (branch !== manifest.repositoryBranches.default) {
    throw new CliError(
      `Prepared ${manifest.id} on ${branch || '(detached HEAD)'} instead of ${manifest.repositoryBranches.default}.`,
    );
  }
  const localCommit = git(runPath, ['rev-parse', 'HEAD'], { capture: true }).stdout.trim();
  const remoteCommit = git(
    runPath,
    ['rev-parse', `origin/${manifest.repositoryBranches.default}`],
    { capture: true },
  ).stdout.trim();
  if (localCommit !== remoteCommit) {
    throw new CliError(`Prepared ${manifest.id} does not match its default remote-tracking branch.`);
  }
  const status = git(runPath, ['status', '--short'], { capture: true }).stdout.trim();
  if (status) {
    throw new CliError(`Prepared ${manifest.id} is dirty after local-origin clone:\n${status}`);
  }
}

function prepare(root, manifest) {
  validateRequiredTools(manifest);
  const starter = path.join(manifest.demoRoot, 'starter');
  if (!fs.existsSync(starter) || !fs.statSync(starter).isDirectory()) {
    throw new CliError(`Starter directory is missing: ${starter}.`);
  }
  const runPath = defaultRunPath(root, manifest);
  const recordingPath = recordingRunPath(root, manifest);
  const existing = [runPath, recordingPath].filter((candidate) => candidate && fs.existsSync(candidate));
  if (existing.length > 0) {
    throw new CliError(
      `Run already exists at ${existing.join(', ')}; refusing to overwrite it. Use reset explicitly.`,
    );
  }

  fs.mkdirSync(path.dirname(runPath), { recursive: true });
  let originPath;
  try {
    if (manifest.repositoryBranches) {
      originPath = createBranchOrigin(root, manifest, starter);
      cloneBranchRun(manifest, originPath, runPath);
      if (recordingPath) cloneBranchRun(manifest, originPath, recordingPath);
    } else {
      fs.mkdirSync(runPath);
      initializePreparedRun(manifest, starter, runPath);
      if (recordingPath) cloneBaselineRun(manifest, runPath, recordingPath);
    }
  } catch (error) {
    if (recordingPath) fs.rmSync(recordingPath, { recursive: true, force: true });
    fs.rmSync(runPath, { recursive: true, force: true });
    if (originPath) fs.rmSync(originPath, { recursive: true, force: true });
    throw error;
  }
  process.stdout.write(`Prepared ${manifest.id} at ${runPath}\n`);
  if (recordingPath) process.stdout.write(`Prepared ${manifest.id} recording at ${recordingPath}\n`);
}

function printResetPreview(runPath) {
  const status = git(runPath, ['status', '--short'], { capture: true }).stdout.trimEnd();
  const commits = git(runPath, ['log', '--oneline', 'demo-start..HEAD'], { capture: true }).stdout.trimEnd();
  process.stdout.write(`Changes in ${runPath}:\n${status || '(clean)'}\n`);
  process.stdout.write(`Commits after demo-start:\n${commits || '(none)'}\n`);
}

function linkedWorktrees(runPath) {
  const output = git(runPath, ['worktree', 'list', '--porcelain'], { capture: true }).stdout;
  const worktrees = output
    .split(/\r?\n/)
    .filter((line) => line.startsWith('worktree '))
    .map((line) => line.slice('worktree '.length));

  return worktrees.filter((worktree) => {
    const resolved = fs.existsSync(worktree) ? fs.realpathSync(worktree) : path.resolve(worktree);
    return resolved !== runPath;
  });
}

async function confirmReset(id, recording) {
  const expected = recording ? `reset ${id} recording` : `reset ${id}`;
  const terminal = readline.createInterface({ input: process.stdin, output: process.stdout });
  try {
    const answer = await terminal.question(`Type "${expected}" to recreate this run: `);
    return answer.trim() === expected;
  } finally {
    terminal.close();
  }
}

async function reset(root, manifest, { dryRun, yes, recording }) {
  const runPath = recording ? validateRecordingRun(root, manifest) : validateBaseRun(root, manifest);
  const linked = linkedWorktrees(runPath);
  if (linked.length > 0) {
    throw new CliError(
      `Reset refused because ${manifest.id} owns linked Git worktrees:\n` +
        `${linked.map((worktree) => `- ${worktree}`).join('\n')}\n` +
        'Inspect and remove those worktrees explicitly before resetting the base run.',
    );
  }
  printResetPreview(runPath);
  if (dryRun) {
    process.stdout.write('Dry run only; no files changed.\n');
    return;
  }
  if (!yes && !(await confirmReset(manifest.id, recording))) {
    throw new CliError('Confirmation did not match; reset cancelled.');
  }
  const branchOrigin = manifest.repositoryBranches ? localOriginPath(root, manifest) : undefined;
  if (branchOrigin && !fs.existsSync(branchOrigin)) {
    throw new CliError(`Local origin is missing for ${manifest.id}; the existing workspace was not changed.`);
  }
  if (branchOrigin) validateBranchOrigin(manifest, branchOrigin);
  fs.rmSync(runPath, { recursive: true, force: false });
  if (manifest.repositoryBranches) {
    try {
      cloneBranchRun(manifest, branchOrigin, runPath);
    } catch (error) {
      fs.rmSync(runPath, { recursive: true, force: true });
      throw error;
    }
    process.stdout.write(
      recording
        ? `Prepared ${manifest.id} recording at ${runPath}\n`
        : `Prepared ${manifest.id} at ${runPath}\n`,
    );
  } else if (recording) {
    const sourcePath = validateBaseRun(root, manifest);
    try {
      cloneBaselineRun(manifest, sourcePath, runPath);
    } catch (error) {
      fs.rmSync(runPath, { recursive: true, force: true });
      throw error;
    }
    process.stdout.write(`Prepared ${manifest.id} recording at ${runPath}\n`);
  } else {
    const starter = path.join(manifest.demoRoot, 'starter');
    fs.mkdirSync(runPath);
    try {
      initializePreparedRun(manifest, starter, runPath);
    } catch (error) {
      fs.rmSync(runPath, { recursive: true, force: true });
      throw error;
    }
    process.stdout.write(`Prepared ${manifest.id} at ${runPath}\n`);
  }
}

function findCheckpoint(manifest, checkpointId) {
  assertSafeId(checkpointId, 'checkpoint ID');
  const checkpoint = manifest.recoveryCheckpoints.find((entry) => entry.id === checkpointId);
  if (!checkpoint) {
    throw new CliError(`Unknown checkpoint ${checkpointId} for demo ${manifest.id}.`);
  }
  const recoveryRoot = path.join(manifest.demoRoot, 'recovery');
  const directory = safeRelativePath(recoveryRoot, checkpoint.path, 'checkpoint path');
  const realRecoveryRoot = realDirectory(recoveryRoot, 'recovery root');
  const realCheckpointDirectory = realDirectory(directory, 'checkpoint directory');
  if (!isWithin(realRecoveryRoot, realCheckpointDirectory)) {
    throw new CliError(`Checkpoint ${checkpointId} resolves outside ${recoveryRoot}.`);
  }
  const overlay = path.join(directory, 'overlay');
  const patch = path.join(directory, 'changes.patch');
  const overlayStat = fs.existsSync(overlay) ? fs.lstatSync(overlay) : undefined;
  const patchStat = fs.existsSync(patch) ? fs.lstatSync(patch) : undefined;
  if (overlayStat?.isSymbolicLink() || patchStat?.isSymbolicLink()) {
    throw new CliError(`Checkpoint ${checkpointId} may not use symbolic links.`);
  }
  const hasOverlay = overlayStat?.isDirectory() ?? false;
  const hasPatch = patchStat?.isFile() ?? false;
  if (!hasOverlay && !hasPatch) {
    throw new CliError(`Checkpoint ${checkpointId} has neither overlay/ nor changes.patch: ${directory}.`);
  }
  return { ...checkpoint, directory, overlay: hasOverlay ? overlay : undefined, patch: hasPatch ? patch : undefined };
}

function applyCheckpoint(root, manifest, checkpointId, requestedWorkspace) {
  const checkpoint = findCheckpoint(manifest, checkpointId);
  preflightCheckpoint(manifest, checkpoint);
  const workspace = validateWorkspace(root, manifest, requestedWorkspace);

  git(workspace, ['reset', '--hard', 'demo-start']);
  git(workspace, ['clean', '-fdx', '-e', 'node_modules/']);
  if (checkpoint.overlay) copyTree(checkpoint.overlay, workspace, { skipBuildDirectories: false });
  if (checkpoint.patch) {
    git(workspace, ['apply', '--whitespace=nowarn', checkpoint.patch]);
  }
  validateMarker(workspace, manifest);
  git(workspace, ['add', '-A', '--', '.']);
  git(workspace, ['commit', '--quiet', '--allow-empty', '-m', `checkpoint: ${checkpointId}`]);
  process.stdout.write(`Applied ${checkpointId} to ${workspace}\n`);
}

function parseResetOptions(args) {
  const options = { dryRun: false, yes: false, recording: false };
  for (const arg of args) {
    if (arg === '--dry-run' && !options.dryRun) options.dryRun = true;
    else if (arg === '--yes' && !options.yes) options.yes = true;
    else if (arg === '--recording' && !options.recording) options.recording = true;
    else throw new CliError(`Unknown or repeated reset option: ${arg}.`);
  }
  return options;
}

function parseWorkspaceOption(args, action) {
  if (args.length === 0) return undefined;
  if (args.length !== 2 || args[0] !== '--workspace' || !path.isAbsolute(args[1])) {
    throw new CliError(`${action} accepts only --workspace /absolute/path.`);
  }
  return args[1];
}

function parseCheckpointOptions(args) {
  if (args.length === 0) throw new CliError('checkpoint requires a checkpoint ID.');
  const checkpointId = args[0];
  let workspace;
  for (let index = 1; index < args.length; index += 1) {
    if (args[index] !== '--workspace' || workspace !== undefined || index + 1 >= args.length) {
      throw new CliError(`Invalid checkpoint option: ${args[index]}.`);
    }
    workspace = args[index + 1];
    index += 1;
  }
  return { checkpointId, workspace };
}

function usage() {
  return [
    'Usage:',
    '  npm run demo -- list',
    '  npm run demo -- <id> prepare|path|paths',
    '  npm run demo -- <id> check|start [--workspace /absolute/path]',
    '  npm run demo -- <id> reset [--recording] [--dry-run|--yes]',
    '  npm run demo -- <id> checkpoint <name> [--workspace /absolute/path]',
  ].join('\n');
}

async function main(argv) {
  const root = toolkitRoot();
  if (argv.length === 1 && argv[0] === 'list') {
    for (const manifest of listManifests(root)) {
      process.stdout.write(`${manifest.id}\t${manifest.title}\t${manifest.templateVersion}\n`);
    }
    return;
  }
  if (argv.length < 2) throw new CliError(usage());

  const [id, action, ...args] = argv;
  const manifest = loadManifest(root, id);
  if (action === 'path') {
    if (args.length) throw new CliError('path accepts no arguments.');
    process.stdout.write(`${defaultRunPath(root, manifest)}\n`);
  } else if (action === 'paths') {
    if (args.length) throw new CliError('paths accepts no arguments.');
    process.stdout.write(`live\t${defaultRunPath(root, manifest)}\n`);
    const recordingPath = recordingRunPath(root, manifest);
    if (recordingPath) process.stdout.write(`recording\t${recordingPath}\n`);
  } else if (action === 'prepare') {
    if (args.length) throw new CliError('prepare accepts no arguments.');
    prepare(root, manifest);
  } else if (action === 'check' || action === 'start') {
    const workspace = parseWorkspaceOption(args, action);
    const runPath = validateWorkspace(root, manifest, workspace);
    runDemoScript(manifest, action, runPath);
  } else if (action === 'reset') {
    await reset(root, manifest, parseResetOptions(args));
  } else if (action === 'checkpoint') {
    const options = parseCheckpointOptions(args);
    applyCheckpoint(root, manifest, options.checkpointId, options.workspace);
  } else {
    throw new CliError(`Unknown action ${JSON.stringify(action)}.\n${usage()}`);
  }
}

try {
  await main(process.argv.slice(2));
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`demo: ${message}\n`);
  process.exitCode = error instanceof CliError ? error.exitCode : 1;
}
