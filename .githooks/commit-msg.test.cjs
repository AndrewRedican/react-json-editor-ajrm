// Runs messages through the real hook with the real commit.config.cjs.
//
//   npm run test:commit-msg
//
// It exists because a mistake in commit.config.cjs switches a check off without an error: only
// a message that ought to be refused, and is, shows that the check is on.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { after, before, describe, it } = require('node:test');

const root = path.resolve(__dirname, '..');
const hook = path.join(__dirname, 'commit-msg');
let folder;

before(() => {
  folder = fs.mkdtempSync(path.join(os.tmpdir(), 'commit-msg-'));
});

after(() => {
  fs.rmSync(folder, { recursive: true, force: true });
});

function run(message) {
  const file = path.join(folder, 'COMMIT_EDITMSG');
  fs.writeFileSync(file, message);
  const result = spawnSync('sh', [hook, file], { cwd: root, encoding: 'utf8' });
  return { status: result.status, output: result.stdout + result.stderr };
}

// What `git commit -v` hands the hook: the message, Git's comment lines, then the diff.
function verbose(message, diffLines) {
  const diff = Array.from({ length: diffLines }, (_, index) => `+line ${index} of a file long enough to matter`);
  return [
    message,
    '# Please enter the commit message for your changes. Lines starting',
    "# with '#' will be ignored, and an empty message aborts the commit.",
    '# ------------------------ >8 ------------------------',
    '# Do not modify or remove the line above.',
    'diff --git a/big.txt b/big.txt',
    ...diff,
    '',
  ].join('\n');
}

describe('a message that follows the rule is accepted', () => {
  const accepted = [
    ['a change to the package', 'fix(editor): keep the caret in place\n'],
    ['a change around the package', 'chore(repo): add the devcontainer\n'],
    ['a change to the pipeline', 'ci(ci): pin node 24.24.0\n'],
    ['a dependency', 'chore(deps): add @hyperfrontend/versioning for commit checks\n'],
    ['a release', 'chore(release): 2.5.15\n'],
    ['a name written as the code writes it', 'fix(editor): call onChange once per edit of JSONInput\n'],
    ['a header of exactly 72 characters', `docs(repo): ${'a'.repeat(60)}\n`],
    ['no newline at the end', 'test(editor): record the snapshots and compare against them'],
    ['blank lines after the header', 'chore(repo): normalise line endings to lf\n\n\n'],
    ['the diff of a verbose commit below the message', verbose('feat(editor): add a property', 600)],
  ];

  for (const [name, message] of accepted) {
    it(name, () => {
      const { status, output } = run(message);
      assert.equal(status, 0, output);
    });
  }

  it('a merge message, which Git writes itself', () => {
    assert.equal(run("Merge branch 'main' into feature\n").status, 0);
  });

  it('a subject in the past tense, with a warning', () => {
    const { status, output } = run('fix(editor): fixed the caret\n');
    assert.equal(status, 0, output);
    assert.match(output, /imperative-mood/);
  });
});

describe('a message that breaks the rule is refused', () => {
  const refused = [
    ['no colon and no scope', 'fix broken release\n', /type\(scope\): subject/],
    ['no scope', 'chore: add a thing\n', /type\(scope\): subject/],
    ['an empty scope', 'chore(): add a thing\n', /type\(scope\): subject/],
    ['a space before the scope', 'chore (repo): add a thing\n', /type\(scope\): subject/],
    ['no space after the colon', 'chore(repo):add a thing\n', /type\(scope\): subject/],
    ['no subject', 'chore(repo): \n', /type\(scope\): subject/],
    ['a type in capitals', 'CHORE(repo): add a thing\n', /type\(scope\): subject/],
    ['a type that is not on the list', 'chroe(repo): add a thing\n', /type-enum/],
    ['a scope that is not on the list', 'chore(rpeo): add a thing\n', /scope-enum/],
    ['two scopes', 'chore(repo,ci): add a thing\n', /type\(scope\): subject/],
    ['a full stop at the end', 'chore(repo): add a thing.\n', /full stop/],
    ['a header of 73 characters', `docs(repo): ${'a'.repeat(61)}\n`, /header-max-length/],
    ['a body', 'chore(repo): add a thing\n\nBecause it was missing.\n', /one line/],
    ['a trailer', 'chore(repo): add a thing\n\nCo-authored-by: Someone <someone@example.invalid>\n', /one line/],
    ['a breaking mark', 'feat(editor)!: drop a property\n', /breaking change/],
    ['a breaking mark without a scope', 'feat!: drop a property\n', /breaking change/],
    ['a fixup', 'fixup! chore(repo): add a thing\n', /type\(scope\): subject/],
    ['a revert as Git writes it', 'Revert "chore(repo): add a thing"\n\nThis reverts commit 7ce9902.\n', /one line/],
    ['an empty message', '\n', /empty/],
    ['only comment lines', '# Please enter the commit message for your changes.\n', /empty/],
    ['a bad message above the diff of a verbose commit', verbose('add a property', 600), /type\(scope\): subject/],
  ];

  for (const [name, message, reason] of refused) {
    it(name, () => {
      const { status, output } = run(message);
      assert.equal(status, 1, output);
      assert.match(output, reason);
    });
  }
});
