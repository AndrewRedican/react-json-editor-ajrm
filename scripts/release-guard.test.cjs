/*
 * The release workflow's refusals, the commit it writes into the manifest, and its
 * comparison of two tarballs.
 */
'use strict'

const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { execFileSync, spawnSync } = require('node:child_process')
const { after, describe, test } = require('node:test')

const { compare, notes, refusal, render, stamp } = require('./release-guard.cjs')

const work = fs.mkdtempSync(path.join(os.tmpdir(), 'release-guard-test-'))
after(() => fs.rmSync(work, { recursive: true, force: true }))

const published = ['2.5.13', '2.5.14', '2.5.16-next.0']
const changelog = [
  '# Changelog',
  '',
  '## [2.5.16] - 2027-01-01',
  '### Fixed',
  '- One thing.',
  '',
  '## [2.5.15] - 2026-12-31',
  '### Security',
  '- Another.',
  '',
].join('\n')
const ask = (asked) => refusal({ manifestVersion: asked.version, published, changelog, ...asked })

describe('a release that may happen', () => {
  test('a prerelease to next', () => assert.equal(ask({ version: '2.5.16-next.1', tag: 'next' }), null))
  test('a prerelease to a next-<line> tag', () => assert.equal(ask({ version: '2.6.0-next.0', tag: 'next-2.6' }), null))
  test('a stable version to latest, naming the prerelease it equals', () =>
    assert.equal(ask({ version: '2.5.16', tag: 'latest', equals: '2.5.16-next.0' }), null))
  test('a stable version to a maintenance tag', () =>
    assert.equal(ask({ version: '2.5.16', tag: 'release-2.5', equals: '2.5.16-next.0' }), null))
  test('in a rehearsal, a version package.json does not carry', () =>
    assert.equal(refusal({ version: '2.5.15-next.0', tag: 'next', manifestVersion: '2.5.14', published, rehearsal: true }), null))
  test('a security fix that had no public prerelease', () => assert.equal(ask({ version: '2.5.15', tag: 'latest', equals: 'none' }), null))
  test('a prerelease whose version has no section in the changelog yet', () =>
    assert.equal(ask({ version: '2.5.17-next.0', tag: 'next' }), null))
  test('in a rehearsal, a stable version the changelog has no section for', () =>
    assert.equal(
      refusal({ version: '2.5.17', tag: 'latest', equals: 'none', manifestVersion: '2.5.14', published, changelog, rehearsal: true }),
      null
    ))
})

describe('a release that is refused', () => {
  test('no dist-tag', () => assert.match(ask({ version: '2.5.16-next.1', tag: '' }), /no dist-tag/))
  test('a dist-tag that cannot be one', () => assert.match(ask({ version: '2.5.16-next.1', tag: '2.5.16' }), /cannot be a dist-tag/))
  test('something that is not a version', () => assert.match(ask({ version: 'v2.5.16', tag: 'latest' }), /is not a version/))
  test('a version package.json does not carry', () =>
    assert.match(refusal({ version: '2.5.16-next.1', tag: 'next', manifestVersion: '2.5.14', published }), /package\.json is at 2\.5\.14/))
  test('in a rehearsal too, a version the registry has', () =>
    assert.match(
      refusal({ version: '2.5.14', tag: 'latest', equals: 'none', manifestVersion: '2.5.14', published, rehearsal: true }),
      /on the registry already/
    ))
  test('a version the registry has', () =>
    assert.match(ask({ version: '2.5.14', tag: 'latest', equals: 'none' }), /on the registry already/))
  test('a prerelease on latest', () =>
    assert.match(ask({ version: '2.5.16-next.1', tag: 'latest' }), /is a prerelease and latest is a tag for stable versions/))
  test('a prerelease on a maintenance tag', () => assert.match(ask({ version: '2.5.16-next.1', tag: 'release-2.5' }), /is a prerelease/))
  test('a stable version on next', () =>
    assert.match(ask({ version: '2.5.16', tag: 'next', equals: '2.5.16-next.0' }), /stable version and next is a prerelease tag/))
  test('a stable version on a next-<line> tag', () =>
    assert.match(ask({ version: '2.6.0', tag: 'next-2.6', equals: 'none' }), /prerelease tag/))
  test('a stable version that names no prerelease', () => assert.match(ask({ version: '2.5.16', tag: 'latest' }), /name the prerelease/))
  test('a stable version that names a prerelease of another version', () =>
    assert.match(ask({ version: '2.5.17', tag: 'latest', equals: '2.5.16-next.0' }), /is not a prerelease of 2\.5\.17/))
  test('a stable version that names a prerelease nobody published', () =>
    assert.match(ask({ version: '2.5.16', tag: 'latest', equals: '2.5.16-next.7' }), /is not on the registry/))
  test('a stable version the changelog has no section for', () =>
    assert.match(ask({ version: '2.5.17', tag: 'latest', equals: 'none' }), /the changelog has no section for 2\.5\.17/))
  test('a stable version whose section was taken out of the changelog', () =>
    assert.match(
      ask({ version: '2.5.16', tag: 'latest', equals: '2.5.16-next.0', changelog: changelog.replace('## [2.5.16] - 2027-01-01', '') }),
      /the changelog has no section for 2\.5\.16/
    ))
  test('a stable version whose section in the changelog is empty', () =>
    assert.match(
      ask({ version: '2.5.16', tag: 'latest', equals: '2.5.16-next.0', changelog: changelog.replace('### Fixed\n- One thing.\n', '') }),
      /the changelog has no section for 2\.5\.16, or an empty one/
    ))
  test('a stable version when no changelog was read', () =>
    assert.match(
      refusal({ version: '2.5.16', tag: 'latest', equals: 'none', manifestVersion: '2.5.16', published }),
      /the changelog has no section/
    ))
  test('a prerelease that names one to equal', () =>
    assert.match(ask({ version: '2.5.16-next.1', tag: 'next', equals: '2.5.16-next.0' }), /only a stable version is compared/))
})

/** Pack a folder of files the way npm lays a tarball out, and return the tarball's path. */
function tarball(name, files) {
  const folder = path.join(work, name, 'package')
  for (const [file, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(folder, file)), { recursive: true })
    fs.writeFileSync(path.join(folder, file), text)
  }
  const out = path.join(work, `${name}.tgz`)
  execFileSync('tar', ['-czf', out, '-C', path.join(work, name), 'package'])
  return out
}

const manifest = (fields) => JSON.stringify({ name: 'x', main: './index.js', ...fields }, null, 2)

describe('the commit in the built manifest', () => {
  test('is written as gitHead and nothing else changes', () => {
    const dist = path.join(work, 'dist')
    fs.mkdirSync(dist)
    fs.writeFileSync(path.join(dist, 'package.json'), manifest({ version: '1.0.0' }))
    stamp(dist, 'a'.repeat(40))
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dist, 'package.json'), 'utf8')), {
      name: 'x',
      main: './index.js',
      version: '1.0.0',
      gitHead: 'a'.repeat(40),
    })
  })

  test('in a rehearsal the version is written too', () => {
    const dist = path.join(work, 'rehearsal')
    fs.mkdirSync(dist)
    fs.writeFileSync(path.join(dist, 'package.json'), manifest({ version: '1.0.0' }))
    assert.equal(stamp(dist, 'c'.repeat(40), '1.0.1-next.0').version, '1.0.1-next.0')
    assert.throws(() => stamp(dist, 'c'.repeat(40), 'next'), /is not a version/)
  })

  test('is refused when it is not a commit', () => {
    assert.throws(() => stamp(path.join(work, 'dist'), 'main'), /is not a commit/)
  })
})

describe('two tarballs compared', () => {
  const licence = (version) => `/** @license x v${version}\n *\n */\n`
  const prerelease = tarball('prerelease', {
    'package.json': manifest({ version: '1.0.0-next.0', gitHead: 'a'.repeat(40) }),
    'index.js': `${licence('1.0.0-next.0')}one`,
    'es/index.js': 'two',
  })
  const stable = tarball('stable', {
    'package.json': manifest({ version: '1.0.0', gitHead: 'b'.repeat(40) }),
    'index.js': `${licence('1.0.0')}one`,
    'es/index.js': 'two',
  })
  const edited = tarball('edited', {
    'package.json': manifest({ version: '1.0.0', gitHead: 'b'.repeat(40) }),
    'index.js': `${licence('1.0.0')}ONE`,
    'es/index.js': 'two',
  })
  const other = tarball('other', {
    'package.json': manifest({ version: '1.0.0', gitHead: 'b'.repeat(40), exports: {} }),
    'index.js': 'ONE',
    'locale/en.js': 'three',
  })

  test('the same files with another version and commit are identical, the version in a licence line included', () => {
    const result = compare(stable, prerelease)
    assert.deepEqual(
      [result.added, result.removed, result.changed, result.versionOnly, result.fields, result.identical],
      [[], [], ['index.js', 'package.json'], ['index.js'], ['gitHead', 'version'], true]
    )
  })

  test('a file that differs below its licence line is not identical', () => {
    const result = compare(edited, prerelease)
    assert.deepEqual([result.changed, result.versionOnly, result.identical], [['index.js', 'package.json'], [], false])
  })

  test('a changed file, an added one, a removed one and a new manifest field are each named', () => {
    const result = compare(other, prerelease)
    assert.deepEqual(
      [result.added, result.removed, result.changed, result.fields, result.identical],
      [['locale/en.js'], ['es/index.js'], ['index.js', 'package.json'], ['exports', 'gitHead', 'version'], false]
    )
    assert.match(render(result, { candidate: 'other.tgz', other: 'prerelease.tgz' }), /\| `exports` \| `undefined` \| `\{\}` \|/)
  })

  test('the command fails with --exact when any file differs, and not when none does', () => {
    const run = (candidate) =>
      spawnSync(process.execPath, [
        path.join(__dirname, 'release-guard.cjs'),
        'compare',
        '--exact',
        '--candidate',
        candidate,
        '--with',
        prerelease,
      ]).status
    assert.deepEqual([run(stable), run(prerelease)], [1, 0])
  })

  test('the command fails with --identical when more than version and gitHead differ, and not without it', () => {
    const run = (...extra) =>
      spawnSync(
        process.execPath,
        [path.join(__dirname, 'release-guard.cjs'), 'compare', '--candidate', other, '--with', prerelease, ...extra],
        { encoding: 'utf8' }
      )
    assert.equal(run('--identical').status, 1)
    assert.equal(run().status, 0)
    assert.equal(
      spawnSync(process.execPath, [
        path.join(__dirname, 'release-guard.cjs'),
        'compare',
        '--candidate',
        stable,
        '--with',
        prerelease,
        '--identical',
      ]).status,
      0
    )
  })
})

describe('the text of a GitHub release', () => {
  const changelog = [
    '# Changelog',
    '',
    '## [Unreleased]',
    '',
    '## [1.0.1] - 2026-01-01',
    '### Fixed',
    '- One thing.',
    '',
    '## [1.0.0] - 2025-01-01',
    '### Added',
    '- Everything.',
    '',
  ].join('\n')

  test('a stable version gets its section without the heading', () => assert.equal(notes(changelog, '1.0.1'), '### Fixed\n- One thing.\n'))
  test('the last section runs to the end of the file', () => assert.equal(notes(changelog, '1.0.0'), '### Added\n- Everything.\n'))
  test('a prerelease gets the section of the version it leads to, and says what it is', () => {
    assert.match(
      notes(changelog, '1.0.1-next.0'),
      /^A prerelease of 1\.0\.1, .*@1\.0\.1-next\.0`[^]*What 1\.0\.1 will carry:\n\n### Fixed\n- One thing\.\n$/
    )
  })
  test('a prerelease whose version has no section yet still gets a text', () =>
    assert.match(notes(changelog, '1.1.0-next.0'), /^A prerelease of 1\.1\.0, [^\n]*\n$/))
  test('a stable version with no section gets none', () => assert.equal(notes(changelog, '1.1.0'), null))
  test('a stable version with an empty section gets none', () => assert.equal(notes('## [1.2.0]\n\n## [1.1.0]\n- x\n', '1.2.0'), null))
})
