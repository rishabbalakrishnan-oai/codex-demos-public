import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const THIS_DIRECTORY = path.dirname(fileURLToPath(import.meta.url));
const CLI = path.resolve(THIS_DIRECTORY, '../../scripts/demo.mjs');

function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
}

function createToolkit(t, definitions = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'codex-demos-cli-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  for (const [id, options] of Object.entries(definitions)) {
    const demoRoot = path.join(root, 'demos', id);
    const starter = path.join(demoRoot, 'starter');
    fs.mkdirSync(starter, { recursive: true });
    fs.writeFileSync(path.join(starter, 'message.txt'), `${options.message ?? `starter-${id}`}\n`);
    fs.writeFileSync(path.join(starter, '.gitignore'), 'node_modules/\n');

    const scripts = {
      check: [
        process.execPath,
        '-e',
        options.checkProgram ?? "if (process.env.DEMO_CHECK_FAIL) process.exit(Number(process.env.DEMO_CHECK_FAIL))",
      ],
      ...(options.scripts ?? {}),
    };
    writeJson(path.join(demoRoot, 'demo.json'), {
      id,
      title: options.title ?? `Demo ${id}`,
      templateVersion: options.templateVersion ?? '1.0.0',
      ...(options.sourceSnapshotTree ? { sourceSnapshotTree: options.sourceSnapshotTree } : {}),
      ...(options.runLocation ? { runLocation: options.runLocation } : {}),
      ...(options.runDirectory ? { runDirectory: options.runDirectory } : {}),
      ...(options.recordingDirectory ? { recordingDirectory: options.recordingDirectory } : {}),
      ...(options.repositoryBranches ? { repositoryBranches: options.repositoryBranches } : {}),
      requiredTools: [],
      scripts,
      recoveryCheckpoints: options.recoveryCheckpoints ?? [],
    });
  }
  return root;
}

function cli(root, args, options = {}) {
  return spawnSync(process.execPath, [CLI, ...args], {
    cwd: root,
    encoding: 'utf8',
    input: options.input,
    env: { ...process.env, CODEX_DEMOS_ROOT: root, ...(options.env ?? {}) },
  });
}

function git(cwd, args) {
  const result = spawnSync('git', args, { cwd, encoding: 'utf8' });
  assert.equal(result.status, 0, `git ${args.join(' ')} failed:\n${result.stderr}`);
  return result.stdout.trim();
}

test('list and path expose deterministic toolkit metadata', (t) => {
  const root = createToolkit(t, {
    301: { title: 'Governed Codex System' },
    101: { title: 'Lane Runner' },
  });

  const listed = cli(root, ['list']);
  assert.equal(listed.status, 0, listed.stderr);
  assert.match(listed.stdout, /^101\tLane Runner\t1\.0\.0$/m);
  assert.match(listed.stdout, /^301\tGoverned Codex System\t1\.0\.0$/m);
  assert.ok(listed.stdout.indexOf('101') < listed.stdout.indexOf('301'));

  const result = cli(root, ['101', 'path']);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout.trim(), path.join(root, '.demo-runs', '101'));
});

test('prepare creates a standalone tagged repository and refuses every existing run', (t) => {
  const root = createToolkit(t, { 101: {} });
  const prepared = cli(root, ['101', 'prepare']);
  assert.equal(prepared.status, 0, prepared.stderr);

  const run = path.join(root, '.demo-runs', '101');
  assert.equal(fs.existsSync(path.join(root, 'demos', '101', 'starter', '.codex-demo.json')), false);
  assert.equal(fs.realpathSync(git(run, ['rev-parse', '--show-toplevel'])), fs.realpathSync(run));
  assert.equal(git(run, ['rev-parse', 'demo-start']), git(run, ['rev-parse', 'HEAD']));
  assert.equal(git(run, ['ls-files', '.codex-demo.json']), '.codex-demo.json');
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(run, '.codex-demo.json'), 'utf8')), {
    id: '101',
    templateVersion: '1.0.0',
  });

  fs.appendFileSync(path.join(run, 'message.txt'), 'dirty\n');
  const refused = cli(root, ['101', 'prepare']);
  assert.notEqual(refused.status, 0);
  assert.match(refused.stderr, /refusing to overwrite/i);
  assert.match(fs.readFileSync(path.join(run, 'message.txt'), 'utf8'), /dirty/);
});

test('paired workspaces share a baseline commit but remain independently mutable and resettable', (t) => {
  const checkpoints = [{ id: 'complete', path: 'complete' }];
  const root = createToolkit(t, {
    201: {
      runLocation: 'toolkit-root',
      runDirectory: '201-demo',
      recordingDirectory: '201-demo-complete',
      recoveryCheckpoints: checkpoints,
    },
  });
  const overlay = path.join(root, 'demos', '201', 'recovery', 'complete', 'overlay');
  fs.mkdirSync(overlay, { recursive: true });
  fs.writeFileSync(path.join(overlay, 'message.txt'), 'checkpoint-complete\n');

  const paths = cli(root, ['201', 'paths']);
  assert.equal(paths.status, 0, paths.stderr);
  assert.equal(
    paths.stdout,
    `live\t${path.join(root, '201-demo')}\n` +
      `recording\t${path.join(root, '201-demo-complete')}\n`,
  );
  assert.equal(cli(root, ['201', 'path']).stdout.trim(), path.join(root, '201-demo'));

  const prepared = cli(root, ['201', 'prepare']);
  assert.equal(prepared.status, 0, prepared.stderr);
  const live = path.join(root, '201-demo');
  const recording = path.join(root, '201-demo-complete');
  assert.ok(fs.lstatSync(path.join(live, '.git')).isDirectory());
  assert.ok(fs.lstatSync(path.join(recording, '.git')).isDirectory());
  assert.equal(git(recording, ['remote']), '');
  assert.equal(git(live, ['rev-parse', 'HEAD']), git(recording, ['rev-parse', 'HEAD']));
  assert.equal(git(live, ['rev-parse', 'HEAD^{tree}']), git(recording, ['rev-parse', 'HEAD^{tree}']));
  assert.equal(git(live, ['rev-parse', 'demo-start']), git(recording, ['rev-parse', 'demo-start']));

  fs.appendFileSync(path.join(recording, 'message.txt'), 'recorded change\n');
  assert.equal(fs.readFileSync(path.join(live, 'message.txt'), 'utf8'), 'starter-201\n');
  assert.equal(
    cli(root, ['201', 'check', '--workspace', recording]).status,
    0,
  );

  const resetRecording = cli(root, ['201', 'reset', '--recording', '--yes']);
  assert.equal(resetRecording.status, 0, resetRecording.stderr);
  assert.equal(fs.readFileSync(path.join(recording, 'message.txt'), 'utf8'), 'starter-201\n');
  assert.equal(git(live, ['rev-parse', 'demo-start']), git(recording, ['rev-parse', 'HEAD']));

  const recovered = cli(root, ['201', 'checkpoint', 'complete', '--workspace', recording]);
  assert.equal(recovered.status, 0, recovered.stderr);
  assert.equal(fs.readFileSync(path.join(recording, 'message.txt'), 'utf8'), 'checkpoint-complete\n');
  assert.equal(fs.readFileSync(path.join(live, 'message.txt'), 'utf8'), 'starter-201\n');

  const resetLive = cli(root, ['201', 'reset', '--yes']);
  assert.equal(resetLive.status, 0, resetLive.stderr);
  assert.equal(fs.readFileSync(path.join(live, 'message.txt'), 'utf8'), 'starter-201\n');
  assert.equal(fs.readFileSync(path.join(recording, 'message.txt'), 'utf8'), 'checkpoint-complete\n');

  const refused = cli(root, ['201', 'prepare']);
  assert.notEqual(refused.status, 0);
  assert.match(refused.stderr, /refusing to overwrite/i);
});

test('paired preparation removes both repositories when recording validation fails', (t) => {
  const root = createToolkit(t, {
    201: {
      runLocation: 'toolkit-root',
      runDirectory: '201-demo',
      recordingDirectory: '201-demo-complete',
      checkProgram: 'if (process.cwd().endsWith("complete")) process.exit(9)',
    },
  });

  const failed = cli(root, ['201', 'prepare']);
  assert.equal(failed.status, 9);
  assert.equal(fs.existsSync(path.join(root, '201-demo')), false);
  assert.equal(fs.existsSync(path.join(root, '201-demo-complete')), false);
});

test('branch-backed paired workspaces clone a local origin and reset independently', (t) => {
  const repositoryBranches = {
    default: 'demo-1',
    branches: [
      { name: 'demo-1', source: 'starter' },
      { name: 'demo-2-protected', base: 'demo-1', overlay: 'protected' },
      { name: 'demo-2-witherror', base: 'demo-2-protected', overlay: 'witherror' },
    ],
  };
  const root = createToolkit(t, {
    301: {
      runLocation: 'toolkit-root',
      runDirectory: '301-demo',
      recordingDirectory: '301-demo-complete',
      repositoryBranches,
    },
  });
  const branches = path.join(root, 'demos', '301', 'branches');
  fs.mkdirSync(path.join(branches, 'protected'), { recursive: true });
  fs.mkdirSync(path.join(branches, 'witherror'), { recursive: true });
  fs.writeFileSync(path.join(branches, 'protected', 'message.txt'), 'protected\n');
  fs.writeFileSync(path.join(branches, 'witherror', 'message.txt'), 'witherror\n');

  const prepared = cli(root, ['301', 'prepare']);
  assert.equal(prepared.status, 0, prepared.stderr);

  const live = path.join(root, '301-demo');
  const recording = path.join(root, '301-demo-complete');
  const origin = path.join(root, '.demo-runs', '.origins', '301.git');
  assert.ok(fs.lstatSync(origin).isDirectory());
  for (const workspace of [live, recording]) {
    assert.equal(git(workspace, ['branch', '--show-current']), 'demo-1');
    assert.equal(fs.readFileSync(path.join(workspace, 'message.txt'), 'utf8'), 'starter-301\n');
    assert.equal(git(workspace, ['remote', 'get-url', 'origin']), origin);
    assert.equal(git(workspace, ['rev-parse', 'HEAD']), git(workspace, ['rev-parse', 'origin/demo-1']));
    assert.ok(git(workspace, ['branch', '--remotes']).includes('origin/demo-2-protected'));
    assert.ok(git(workspace, ['branch', '--remotes']).includes('origin/demo-2-witherror'));
  }

  git(recording, ['switch', '--quiet', '-c', 'presenter-notes']);
  fs.appendFileSync(path.join(recording, 'message.txt'), 'recording-only\n');
  const liveHead = git(live, ['rev-parse', 'HEAD']);
  const resetRecording = cli(root, ['301', 'reset', '--recording', '--yes']);
  assert.equal(resetRecording.status, 0, resetRecording.stderr);
  assert.equal(git(recording, ['branch', '--show-current']), 'demo-1');
  assert.equal(git(live, ['rev-parse', 'HEAD']), liveHead);

  fs.appendFileSync(path.join(live, 'message.txt'), 'live-only\n');
  const recordingHead = git(recording, ['rev-parse', 'HEAD']);
  const resetLive = cli(root, ['301', 'reset', '--yes']);
  assert.equal(resetLive.status, 0, resetLive.stderr);
  assert.equal(git(live, ['branch', '--show-current']), 'demo-1');
  assert.equal(git(recording, ['rev-parse', 'HEAD']), recordingHead);
});

test('branch fixture validation rejects unsafe or forward-referenced definitions', (t) => {
  const root = createToolkit(t, {
    301: {
      repositoryBranches: {
        default: 'demo-1',
        branches: [
          { name: 'demo-1', source: 'starter' },
          { name: 'demo-2', base: 'missing', overlay: '../outside' },
        ],
      },
    },
  });

  const result = cli(root, ['301', 'path']);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /earlier base branch|traversal/i);
});

test('branch-backed reset preserves a workspace when its local origin is missing', (t) => {
  const root = createToolkit(t, {
    301: {
      repositoryBranches: {
        default: 'demo-1',
        branches: [{ name: 'demo-1', source: 'starter' }],
      },
    },
  });
  assert.equal(cli(root, ['301', 'prepare']).status, 0);
  const run = path.join(root, '.demo-runs', '301');
  const origin = path.join(root, '.demo-runs', '.origins', '301.git');
  fs.appendFileSync(path.join(run, 'message.txt'), 'must survive\n');
  fs.rmSync(origin, { recursive: true });

  const reset = cli(root, ['301', 'reset', '--yes']);
  assert.notEqual(reset.status, 0);
  assert.match(reset.stderr, /local origin is missing.*not changed/i);
  assert.match(fs.readFileSync(path.join(run, 'message.txt'), 'utf8'), /must survive/);
  assert.ok(fs.existsSync(path.join(run, '.git')));
});

test('branch-backed recording reset refuses linked worktrees without touching its sibling', (t) => {
  const root = createToolkit(t, {
    301: {
      runLocation: 'toolkit-root',
      runDirectory: '301-demo',
      recordingDirectory: '301-demo-complete',
      repositoryBranches: {
        default: 'demo-1',
        branches: [{ name: 'demo-1', source: 'starter' }],
      },
    },
  });
  assert.equal(cli(root, ['301', 'prepare']).status, 0);
  const live = path.join(root, '301-demo');
  const recording = path.join(root, '301-demo-complete');
  const linked = path.join(root, 'recording-workstream');
  git(recording, ['worktree', 'add', '--quiet', '-b', 'recording-workstream', linked, 'demo-start']);
  fs.appendFileSync(path.join(linked, 'message.txt'), 'dirty worktree\n');
  const liveHead = git(live, ['rev-parse', 'HEAD']);

  const reset = cli(root, ['301', 'reset', '--recording', '--yes']);
  assert.notEqual(reset.status, 0);
  assert.match(reset.stderr, /reset refused.*linked Git worktrees/is);
  assert.match(fs.readFileSync(path.join(linked, 'message.txt'), 'utf8'), /dirty worktree/);
  assert.equal(git(live, ['rev-parse', 'HEAD']), liveHead);
  assert.ok(fs.existsSync(path.join(recording, '.git')));
});

test('source-preserving prepare keeps the tracked tree exact and stores identity in Git config', (t) => {
  const root = createToolkit(t, {
    101: { sourceSnapshotTree: '0000000000000000000000000000000000000000' },
  });
  const prepared = cli(root, ['101', 'prepare']);
  assert.equal(prepared.status, 0, prepared.stderr);

  const run = path.join(root, '.demo-runs', '101');
  assert.equal(fs.existsSync(path.join(run, '.codex-demo.json')), false);
  assert.equal(git(run, ['ls-files']), '.gitignore\nmessage.txt');
  assert.equal(git(run, ['config', '--get', 'codex.demo-id']), '101');
  assert.equal(git(run, ['config', '--get', 'codex.template-version']), '1.0.0');
  assert.equal(cli(root, ['101', 'check']).status, 0);

  git(run, ['config', 'codex.demo-id', '201']);
  const mismatched = cli(root, ['101', 'check']);
  assert.notEqual(mismatched.status, 0);
  assert.match(mismatched.stderr, /Git identity mismatch/i);
});

test('check propagates the configured child exit code', (t) => {
  const root = createToolkit(t, { 101: {} });
  assert.equal(cli(root, ['101', 'prepare']).status, 0);

  const checked = cli(root, ['101', 'check'], { env: { DEMO_CHECK_FAIL: '7' } });
  assert.equal(checked.status, 7);
  assert.match(checked.stderr, /exit code 7/i);
});

test('prepare honors configured npm ci flags and removes only a failed partial run', (t) => {
  const root = createToolkit(t, {
    101: { scripts: { install: ['npm', 'ci', '--ignore-scripts'] } },
    201: {},
  });
  const starter101 = path.join(root, 'demos', '101', 'starter');
  writeJson(path.join(starter101, 'package.json'), {
    name: 'install-policy-fixture',
    version: '1.0.0',
    scripts: {
      preinstall: `${process.execPath} -e "require('node:fs').writeFileSync('install-hook.txt','ran')"`,
    },
  });
  writeJson(path.join(starter101, 'package-lock.json'), {
    name: 'install-policy-fixture',
    version: '1.0.0',
    lockfileVersion: 3,
    requires: true,
    packages: {
      '': { name: 'install-policy-fixture', version: '1.0.0', hasInstallScript: true },
    },
  });

  const installed = cli(root, ['101', 'prepare']);
  assert.equal(installed.status, 0, installed.stderr);
  assert.equal(fs.existsSync(path.join(root, '.demo-runs', '101', 'install-hook.txt')), false);

  const failed = cli(root, ['201', 'prepare'], { env: { DEMO_CHECK_FAIL: '9' } });
  assert.equal(failed.status, 9);
  assert.equal(fs.existsSync(path.join(root, '.demo-runs', '201')), false);
  const retried = cli(root, ['201', 'prepare']);
  assert.equal(retried.status, 0, retried.stderr);
});

test('marker validation rejects modified and untracked identities', (t) => {
  const root = createToolkit(t, { 101: {} });
  assert.equal(cli(root, ['101', 'prepare']).status, 0);
  const run = path.join(root, '.demo-runs', '101');

  writeJson(path.join(run, '.codex-demo.json'), { id: '201', templateVersion: '1.0.0' });
  const mismatch = cli(root, ['101', 'check']);
  assert.notEqual(mismatch.status, 0);
  assert.match(mismatch.stderr, /marker mismatch/i);

  writeJson(path.join(run, '.codex-demo.json'), { id: '101', templateVersion: '1.0.0' });
  git(run, ['rm', '--cached', '.codex-demo.json']);
  const untracked = cli(root, ['101', 'check']);
  assert.notEqual(untracked.status, 0);
  assert.match(untracked.stderr, /tracked marker validation/i);
});

test('reset dry-run is non-mutating and reset isolates other demos', (t) => {
  const root = createToolkit(t, { 101: {}, 201: {} });
  assert.equal(cli(root, ['101', 'prepare']).status, 0);
  assert.equal(cli(root, ['201', 'prepare']).status, 0);

  const run101 = path.join(root, '.demo-runs', '101');
  const run201 = path.join(root, '.demo-runs', '201');
  fs.appendFileSync(path.join(run101, 'message.txt'), 'changed-101\n');
  fs.appendFileSync(path.join(run201, 'message.txt'), 'changed-201\n');
  fs.writeFileSync(path.join(run101, 'untracked.txt'), 'keep until reset\n');

  const preview = cli(root, ['101', 'reset', '--dry-run']);
  assert.equal(preview.status, 0, preview.stderr);
  assert.match(preview.stdout, /Dry run only/);
  assert.match(fs.readFileSync(path.join(run101, 'message.txt'), 'utf8'), /changed-101/);
  assert.ok(fs.existsSync(path.join(run101, 'untracked.txt')));

  const cancelled = cli(root, ['101', 'reset'], { input: 'not confirmed\n' });
  assert.notEqual(cancelled.status, 0);
  assert.match(cancelled.stderr, /confirmation did not match/i);
  assert.match(fs.readFileSync(path.join(run101, 'message.txt'), 'utf8'), /changed-101/);

  const reset = cli(root, ['101', 'reset', '--yes']);
  assert.equal(reset.status, 0, reset.stderr);
  assert.equal(fs.readFileSync(path.join(run101, 'message.txt'), 'utf8'), 'starter-101\n');
  assert.equal(fs.existsSync(path.join(run101, 'untracked.txt')), false);
  assert.match(fs.readFileSync(path.join(run201, 'message.txt'), 'utf8'), /changed-201/);
});

test('checkpoint applies cumulative overlays and supports linked worktrees', (t) => {
  const checkpoints = [{ id: 'demo-2-complete', path: 'demo-2-complete' }];
  const root = createToolkit(t, { 201: { recoveryCheckpoints: checkpoints } });
  const overlay = path.join(root, 'demos', '201', 'recovery', 'demo-2-complete', 'overlay');
  fs.mkdirSync(overlay, { recursive: true });
  fs.writeFileSync(path.join(overlay, 'message.txt'), 'recovered\n');
  fs.writeFileSync(path.join(overlay, 'plan.md'), '# Cited recovery plan\n');

  assert.equal(cli(root, ['201', 'prepare']).status, 0);
  const base = path.join(root, '.demo-runs', '201');
  const applied = cli(root, ['201', 'checkpoint', 'demo-2-complete']);
  assert.equal(applied.status, 0, applied.stderr);
  assert.equal(fs.readFileSync(path.join(base, 'message.txt'), 'utf8'), 'recovered\n');
  assert.ok(fs.existsSync(path.join(base, 'plan.md')));
  assert.equal(fs.existsSync(path.join(base, 'recovery')), false);
  assert.match(git(base, ['log', '-1', '--pretty=%s']), /checkpoint: demo-2-complete/);

  const linked = path.join(root, 'linked-worktree');
  git(base, ['worktree', 'add', '--quiet', '-b', 'trainer-linked-test', linked, 'demo-start']);
  fs.appendFileSync(path.join(linked, 'message.txt'), 'live work\n');
  const linkedApplied = cli(root, [
    '201',
    'checkpoint',
    'demo-2-complete',
    '--workspace',
    linked,
  ]);
  assert.equal(linkedApplied.status, 0, linkedApplied.stderr);
  assert.equal(fs.readFileSync(path.join(linked, 'message.txt'), 'utf8'), 'recovered\n');
});

test('reset refuses to delete a base run that owns a dirty linked worktree', (t) => {
  const root = createToolkit(t, { 301: {} });
  assert.equal(cli(root, ['301', 'prepare']).status, 0);
  const base = path.join(root, '.demo-runs', '301');
  const linked = path.join(root, 'login-session-review');
  git(base, ['worktree', 'add', '--quiet', '-b', 'login-session-review-test', linked, 'demo-start']);
  fs.appendFileSync(path.join(linked, 'message.txt'), 'unsaved review work\n');
  fs.writeFileSync(path.join(linked, 'evidence.json'), '{"status":"draft"}\n');

  const refused = cli(root, ['301', 'reset', '--yes']);
  assert.notEqual(refused.status, 0);
  assert.match(refused.stderr, /reset refused.*linked Git worktrees/is);
  assert.match(refused.stderr, /login-session-review/);
  assert.ok(fs.existsSync(path.join(base, '.git')));
  assert.match(fs.readFileSync(path.join(linked, 'message.txt'), 'utf8'), /unsaved review work/);
  assert.equal(fs.readFileSync(path.join(linked, 'evidence.json'), 'utf8'), '{"status":"draft"}\n');
});

test('checkpoint applies a changes.patch without exposing recovery sources', (t) => {
  const checkpoints = [{ id: 'pause-complete', path: 'pause-complete' }];
  const root = createToolkit(t, { 101: { recoveryCheckpoints: checkpoints } });
  const recovery = path.join(root, 'demos', '101', 'recovery', 'pause-complete');
  fs.mkdirSync(recovery, { recursive: true });
  fs.writeFileSync(
    path.join(recovery, 'changes.patch'),
    [
      'diff --git a/message.txt b/message.txt',
      '--- a/message.txt',
      '+++ b/message.txt',
      '@@ -1 +1 @@',
      '-starter-101',
      '+pause-recovered',
      '',
    ].join('\n'),
  );

  assert.equal(cli(root, ['101', 'prepare']).status, 0);
  const result = cli(root, ['101', 'checkpoint', 'pause-complete']);
  assert.equal(result.status, 0, result.stderr);
  const run = path.join(root, '.demo-runs', '101');
  assert.equal(fs.readFileSync(path.join(run, 'message.txt'), 'utf8'), 'pause-recovered\n');
  assert.equal(fs.existsSync(path.join(run, 'changes.patch')), false);
});

test('checkpoint validates the full overlay before discarding live work', (t) => {
  const checkpoints = [{ id: 'complete', path: 'complete' }];
  const root = createToolkit(t, { 201: { recoveryCheckpoints: checkpoints } });
  const overlay = path.join(root, 'demos', '201', 'recovery', 'complete', 'overlay');
  fs.mkdirSync(overlay, { recursive: true });
  const outside = path.join(root, 'outside.txt');
  fs.writeFileSync(outside, 'outside\n');
  fs.symlinkSync(outside, path.join(overlay, 'unsafe-link.txt'));

  assert.equal(cli(root, ['201', 'prepare']).status, 0);
  const run = path.join(root, '.demo-runs', '201');
  fs.appendFileSync(path.join(run, 'message.txt'), 'live work survives\n');

  const result = cli(root, ['201', 'checkpoint', 'complete']);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /symbolic link/i);
  assert.match(fs.readFileSync(path.join(run, 'message.txt'), 'utf8'), /live work survives/);
});

test('arguments, traversal, workspace ownership, and checkpoint paths are rejected', (t) => {
  const checkpoints = [{ id: 'complete', path: 'complete' }];
  const root = createToolkit(t, { 101: { recoveryCheckpoints: checkpoints } });
  const overlay = path.join(root, 'demos', '101', 'recovery', 'complete', 'overlay');
  fs.mkdirSync(overlay, { recursive: true });
  fs.writeFileSync(path.join(overlay, 'done.txt'), 'done\n');
  assert.equal(cli(root, ['101', 'prepare']).status, 0);

  assert.notEqual(cli(root, ['../101', 'path']).status, 0);
  assert.notEqual(cli(root, ['101', 'path', '--extra']).status, 0);
  assert.notEqual(cli(root, ['101', 'checkpoint', '../complete']).status, 0);
  assert.notEqual(
    cli(root, ['101', 'checkpoint', 'complete', '--workspace', 'relative/worktree']).status,
    0,
  );

  const unrelated = path.join(root, 'unrelated');
  fs.cpSync(path.join(root, 'demos', '101', 'starter'), unrelated, { recursive: true });
  writeJson(path.join(unrelated, '.codex-demo.json'), { id: '101', templateVersion: '1.0.0' });
  git(unrelated, ['init', '--quiet']);
  git(unrelated, ['config', 'user.name', 'Test']);
  git(unrelated, ['config', 'user.email', 'test@localhost']);
  git(unrelated, ['add', '-A']);
  git(unrelated, ['commit', '--quiet', '-m', 'unrelated']);
  git(unrelated, ['tag', 'demo-start']);
  const wrongRepository = cli(root, [
    '101',
    'checkpoint',
    'complete',
    '--workspace',
    unrelated,
  ]);
  assert.notEqual(wrongRepository.status, 0);
  assert.match(wrongRepository.stderr, /not the 101 base run/i);

  const maliciousRoot = createToolkit(t, { 201: {} });
  const manifestPath = path.join(maliciousRoot, 'demos', '201', 'demo.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  manifest.recoveryCheckpoints = [{ id: 'escape', path: '../../outside' }];
  writeJson(manifestPath, manifest);
  const escaped = cli(maliciousRoot, ['201', 'path']);
  assert.notEqual(escaped.status, 0);
  assert.match(escaped.stderr, /traversal segments|escapes its allowed directory/i);
});

test('a symlinked runs root cannot redirect prepare outside the toolkit', (t) => {
  const root = createToolkit(t, { 101: {} });
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'codex-demos-outside-'));
  t.after(() => fs.rmSync(outside, { recursive: true, force: true }));
  fs.symlinkSync(outside, path.join(root, '.demo-runs'), 'dir');

  const result = cli(root, ['101', 'prepare']);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /real directory, not a symbolic link/i);
  assert.equal(fs.existsSync(path.join(outside, '101')), false);

  const danglingRoot = createToolkit(t, { 101: {} });
  fs.symlinkSync(path.join(outside, 'missing-target'), path.join(danglingRoot, '.demo-runs'), 'dir');
  const dangling = cli(danglingRoot, ['101', 'prepare']);
  assert.notEqual(dangling.status, 0);
  assert.match(dangling.stderr, /real directory, not a symbolic link/i);
});
