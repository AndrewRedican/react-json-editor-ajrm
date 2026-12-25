// Runs the real pre-push hook in a repository of its own, with an npm in front of the real
// one that records how it was called and exits as it is told to.
//
//   npm run test:pre-push
const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { after, before, describe, it } = require('node:test');

const hook = path.join(__dirname, 'pre-push');
let folder;
let repository;
let called;

before(() => {
  folder = fs.mkdtempSync(path.join(os.tmpdir(), 'pre-push-'));
  repository = path.join(folder, 'repository');
  called = path.join(folder, 'called.json');
  fs.mkdirSync(path.join(repository, 'deep', 'inside'), { recursive: true });
  execFileSync('git', ['init', '-q', repository]);
  fs.mkdirSync(path.join(folder, 'bin'));
  fs.writeFileSync(
    path.join(folder, 'bin', 'npm'),
    [
      '#!/usr/bin/env node',
      "require('node:fs').writeFileSync(process.env.PRE_PUSH_TEST_CALL, JSON.stringify({ args: process.argv.slice(2), cwd: process.cwd() }));",
      'process.exit(Number(process.env.PRE_PUSH_TEST_EXIT));',
      '',
    ].join('\n'),
    { mode: 0o755 }
  );
});

after(() => {
  fs.rmSync(folder, { recursive: true, force: true });
});

function push(exit, cwd) {
  fs.rmSync(called, { force: true });
  const result = spawnSync('sh', [hook, 'origin', 'https://example.invalid/repository.git'], {
    cwd: cwd || repository,
    encoding: 'utf8',
    input: 'refs/heads/main 1111111111111111111111111111111111111111 refs/heads/main 0000000000000000000000000000000000000000\n',
    env: { ...process.env, PATH: path.join(folder, 'bin') + path.delimiter + process.env.PATH, PRE_PUSH_TEST_CALL: called, PRE_PUSH_TEST_EXIT: String(exit) },
  });
  return { status: result.status, output: result.stdout + result.stderr, call: JSON.parse(fs.readFileSync(called, 'utf8')) };
}

describe('the pre-push hook', { skip: process.platform === 'win32' }, () => {
  it('lets a push through when the audit gate passes', () => {
    const { status, output, call } = push(0);
    assert.equal(status, 0);
    assert.equal(output, '');
    assert.deepEqual(call.args, ['run', '--silent', 'audit-gate']);
  });

  it('refuses a push when the audit gate fails, and says what to do', () => {
    const { status, output } = push(1);
    assert.equal(status, 1);
    assert.match(output, /the security audit failed, so nothing was pushed/);
    assert.match(output, /audit-exceptions\.json/);
  });

  it('refuses a push when the audit could not be run', () => {
    assert.equal(push(2).status, 1);
  });

  it('runs the gate at the root of the repository, wherever the push was made from', () => {
    const { call } = push(0, path.join(repository, 'deep', 'inside'));
    assert.equal(fs.realpathSync(call.cwd), fs.realpathSync(repository));
  });

  it('is a file Git can run', { skip: process.platform === 'win32' }, () => {
    assert.notEqual(fs.statSync(hook).mode & 0o111, 0);
  });
});
