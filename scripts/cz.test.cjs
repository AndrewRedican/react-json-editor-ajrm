/*
 * The guided commit prompt: the scopes it offers are the ones the hook accepts, the scope it
 * opens on follows the staged files, and with nothing staged it stops before asking anything.
 */
'use strict'

const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { execFileSync, spawnSync } = require('node:child_process')
const { after, describe, test } = require('node:test')

const { guess, scopesOf } = require('./cz.cjs')
const config = require('../commit.config.cjs')

const work = fs.mkdtempSync(path.join(os.tmpdir(), 'cz-test-'))
after(() => fs.rmSync(work, { recursive: true, force: true }))

describe('the scopes the prompt offers', () => {
  test('are the ones commit.config.cjs lists for the hook', () => {
    assert.deepEqual(scopesOf(config), ['editor', 'repo', 'ci', 'deps', 'release'])
  })

  test('a configuration with no list is an error, not an empty prompt', () => {
    assert.throws(() => scopesOf({ validateRuleset: {} }), /lists no scopes/)
  })
})

describe('the scope the prompt opens on', () => {
  const cases = [
    ['sources', ['src/index.tsx', 'src/types.ts'], 'editor'],
    ['sources with their tests', ['src/err.ts', 'test/err.js', 'e2e/contract/tests/paths.test.cjs'], 'editor'],
    ['workflows', ['.github/workflows/ci.yml'], 'ci'],
    ['lockfiles', ['package-lock.json', 'e2e/browser/package-lock.json'], 'deps'],
    ['the changelog', ['CHANGELOG.md'], 'release'],
    ['a manifest with its lockfile', ['package.json', 'package-lock.json'], 'repo'],
    ['sources with a workflow', ['src/index.tsx', '.github/workflows/ci.yml'], 'repo'],
    ['anything else', ['scripts/cz.cjs'], 'repo'],
  ]
  for (const [name, files, scope] of cases) test(name, () => assert.equal(guess(files), scope))

  test('is always a scope the hook accepts', () => {
    for (const [, files] of cases) assert.ok(scopesOf(config).includes(guess(files)))
  })
})

describe('the prompt itself', () => {
  test('with nothing staged, stops with a message and commits nothing', () => {
    const repository = path.join(work, 'repository')
    execFileSync('git', ['init', '-q', repository])
    fs.copyFileSync(path.join(__dirname, '..', 'commit.config.cjs'), path.join(repository, 'commit.config.cjs'))
    fs.symlinkSync(path.join(__dirname, '..', 'node_modules'), path.join(repository, 'node_modules'))
    const result = spawnSync(process.execPath, [path.join(__dirname, 'cz.cjs')], { cwd: repository, encoding: 'utf8', input: '' })
    assert.equal(result.status, 1, result.stdout + result.stderr)
    assert.match(result.stderr, /staged/i)
  })
})
