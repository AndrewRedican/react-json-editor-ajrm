/*
 * The audit gate: which advisories fail it, which a dated exception excuses, and when an
 * exception itself fails. The script is run as it is, from a copy in a temporary repository,
 * with an npm in front of the real one that answers with a report written here.
 */
'use strict'

const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const { after, describe, test } = require('node:test')

const script = path.join(__dirname, 'audit.mjs')
const committed = path.join(__dirname, '..', 'audit-exceptions.json')

const work = fs.mkdtempSync(path.join(os.tmpdir(), 'audit-test-'))
after(() => fs.rmSync(work, { recursive: true, force: true }))

// An npm that prints what it is told to and records how it was called.
const bin = path.join(work, 'bin')
fs.mkdirSync(bin)
fs.writeFileSync(
  path.join(bin, 'npm'),
  [
    '#!/usr/bin/env node',
    "const fs = require('node:fs')",
    'fs.writeFileSync(process.env.AUDIT_TEST_CALL, JSON.stringify({ args: process.argv.slice(2), cwd: process.cwd() }))',
    "process.stdout.write(fs.readFileSync(process.env.AUDIT_TEST_REPORT, 'utf8'))",
    'process.exit(Number(process.env.AUDIT_TEST_EXIT))',
    '',
  ].join('\n'),
  { mode: 0o755 }
)

const advisory = (id, name, severity) => ({
  source: 1,
  name,
  dependency: name,
  title: `${name} does something it should not`,
  url: `https://github.com/advisories/${id}`,
  severity,
  range: '<9.9.9',
})

/** A report as `npm audit --json` writes it: a package per advisory, and one per package that depends on a vulnerable one. */
const reportOf = (vulnerabilities) => JSON.stringify({ auditReportVersion: 2, vulnerabilities, metadata: {} })

const QS = advisory('GHSA-aaaa-bbbb-cccc', 'qs', 'high')
const TAR = advisory('GHSA-dddd-eeee-ffff', 'tar', 'moderate')
const clean = reportOf({})
const high = reportOf({ qs: { name: 'qs', severity: 'high', via: [QS] }, express: { name: 'express', severity: 'high', via: ['qs'] } })
const moderate = reportOf({ tar: { name: 'tar', severity: 'moderate', via: [TAR] } })

const exception = (changes) => ({
  advisory: 'GHSA-aaaa-bbbb-cccc',
  package: 'qs',
  recorded: '2026-12-25',
  until: '2999-12-31',
  reason: 'No patched release exists.',
  resolve: 'upgrade qs once one does, then delete this entry.',
  ...changes,
})

let count = 0

/** Run the gate in a repository of its own that holds the given exceptions, against the given report. */
const gate = ({ report = clean, exceptions, args = [], roots = [], exit = 0 }) => {
  const repository = path.join(work, `repository-${++count}`)
  fs.mkdirSync(path.join(repository, 'scripts'), { recursive: true })
  for (const root of roots) fs.mkdirSync(path.join(repository, root), { recursive: true })
  fs.copyFileSync(script, path.join(repository, 'scripts', 'audit.mjs'))
  if (exceptions !== undefined) {
    fs.writeFileSync(
      path.join(repository, 'audit-exceptions.json'),
      typeof exceptions === 'string' ? exceptions : JSON.stringify({ exceptions })
    )
  }
  const reportFile = path.join(repository, 'report.json')
  const callFile = path.join(repository, 'call.json')
  fs.writeFileSync(reportFile, report)
  const result = spawnSync(process.execPath, [path.join(repository, 'scripts', 'audit.mjs'), ...args], {
    cwd: os.tmpdir(),
    encoding: 'utf8',
    env: {
      ...process.env,
      PATH: `${bin}${path.delimiter}${process.env.PATH}`,
      AUDIT_TEST_REPORT: reportFile,
      AUDIT_TEST_CALL: callFile,
      AUDIT_TEST_EXIT: String(exit),
    },
  })
  const call = fs.existsSync(callFile) ? JSON.parse(fs.readFileSync(callFile, 'utf8')) : null
  return { status: result.status, out: result.stdout, err: result.stderr, call, repository }
}

describe('a lockfile that passes', { skip: process.platform === 'win32' }, () => {
  test('no advisory', () => {
    const { status, out } = gate({})
    assert.equal(status, 0)
    assert.match(out, /audit of \. at moderate\n {2}nothing at or above moderate outside the recorded exceptions\n$/)
  })

  test('an advisory below the level', () => {
    const { status } = gate({ report: moderate, args: ['--level', 'high'], exit: 1 })
    assert.equal(status, 0)
  })

  test('an advisory with an exception that has not ended, which is printed with its reason and its last day', () => {
    const { status, out } = gate({ report: high, exceptions: [exception()], exit: 1 })
    assert.equal(status, 0)
    assert.match(out, /excepted until 2999-12-31 {2}GHSA-aaaa-bbbb-cccc qs \(high\)/)
    assert.match(out, /No patched release exists\./)
    assert.match(out, /To settle it: upgrade qs once one does/)
    assert.match(out, /\(1 excepted\)/)
  })

  test('an exception with no roots whose advisory is gone', () => {
    const { status } = gate({ exceptions: [exception()] })
    assert.equal(status, 0)
  })

  test('no exceptions file at all', () => {
    const { status, repository } = gate({})
    assert.equal(status, 0)
    assert.equal(fs.existsSync(path.join(repository, 'audit-exceptions.json')), false)
  })
})

describe('a lockfile that fails', { skip: process.platform === 'win32' }, () => {
  test('an advisory at the level, named with its page and every package it reaches', () => {
    const { status, out, err } = gate({ report: high, exit: 1 })
    assert.equal(status, 1)
    assert.match(out, /✖ GHSA-aaaa-bbbb-cccc qs \(high\): qs does something it should not/)
    assert.match(out, /https:\/\/github\.com\/advisories\/GHSA-aaaa-bbbb-cccc/)
    assert.match(out, /reaches: express, qs/)
    assert.match(err, /audit failed/)
  })

  test('an advisory at the default level, moderate', () => {
    assert.equal(gate({ report: moderate, exit: 1 }).status, 1)
  })

  test('an advisory whose exception has ended, which says to look for a patched release first', () => {
    const { status, out } = gate({ report: high, exceptions: [exception({ until: '2000-01-01' })], exit: 1 })
    assert.equal(status, 1)
    assert.match(out, /Its exception ended on 2000-01-01\. Look for a patched release of qs first/)
  })

  test('an advisory whose exception names another advisory', () => {
    assert.equal(gate({ report: high, exceptions: [exception({ advisory: 'GHSA-dddd-eeee-ffff', package: 'tar' })], exit: 1 }).status, 1)
  })

  test('an advisory whose exception is for another root', () => {
    assert.equal(gate({ report: high, exceptions: [exception({ roots: ['e2e/browser'] })], exit: 1 }).status, 1)
  })

  test('an exception for this root whose advisory is gone', () => {
    const { status, out } = gate({
      exceptions: [exception({ roots: ['e2e/browser'] })],
      args: ['--root', 'e2e/browser'],
      roots: ['e2e/browser'],
    })
    assert.equal(status, 1)
    assert.match(out, /the exception for GHSA-aaaa-bbbb-cccc \(qs\) is no longer needed here/)
    assert.match(out, /Remove e2e\/browser from its "roots"/)
  })
})

describe('how npm is asked', { skip: process.platform === 'win32' }, () => {
  test('for the whole tree of the repository root by default', () => {
    const { call, repository } = gate({})
    assert.deepEqual(call.args, ['audit', '--json'])
    assert.equal(fs.realpathSync(call.cwd), fs.realpathSync(repository))
  })

  test('without development dependencies when told to omit them', () => {
    const { call, out } = gate({ args: ['--omit', 'dev'] })
    assert.deepEqual(call.args, ['audit', '--json', '--omit=dev'])
    assert.match(out, /audit of \. without dev dependencies at moderate/)
  })

  test('in the folder that holds the lockfile', () => {
    const { call, repository, out } = gate({ args: ['--root', 'e2e/browser/'], roots: ['e2e/browser'] })
    assert.equal(fs.realpathSync(call.cwd), fs.realpathSync(path.join(repository, 'e2e', 'browser')))
    assert.match(out, /audit of e2e\/browser at moderate/)
  })
})

describe('a run that cannot be trusted exits 2', { skip: process.platform === 'win32' }, () => {
  test('a level that is not one', () => {
    const { status, err, call } = gate({ args: ['--level', 'severe'] })
    assert.equal(status, 2)
    assert.match(err, /severe is not a level/)
    assert.equal(call, null)
  })

  test('a kind of dependency that cannot be omitted', () => {
    const { status, err } = gate({ args: ['--omit', 'prod'] })
    assert.equal(status, 2)
    assert.match(err, /prod cannot be omitted/)
  })

  test('an option that does not exist', () => {
    assert.equal(gate({ args: ['--production'] }).status, 2)
  })

  test('an exceptions file that is not JSON', () => {
    const { status, err } = gate({ exceptions: '{' })
    assert.equal(status, 2)
    assert.match(err, /audit-exceptions\.json could not be read/)
  })

  test('an exceptions file with no list', () => {
    assert.equal(gate({ exceptions: '{}' }).status, 2)
  })

  for (const field of ['advisory', 'package', 'reason', 'resolve', 'until']) {
    test(`an exception with no ${field}`, () => {
      const { status, err } = gate({ report: high, exceptions: [exception({ [field]: undefined })], exit: 1 })
      assert.equal(status, 2)
      assert.match(err, new RegExp(`needs a "${field}"`))
    })
  }

  test('an exception whose last day is not a day', () => {
    const { status, err } = gate({ report: high, exceptions: [exception({ until: 'next year' })], exit: 1 })
    assert.equal(status, 2)
    assert.match(err, /needs "until" as a day, YYYY-MM-DD/)
  })

  test('an exception whose roots are not a list', () => {
    assert.equal(gate({ report: high, exceptions: [exception({ roots: 'e2e/browser' })], exit: 1 }).status, 2)
  })

  test('an npm that gives no report', () => {
    const { status, err } = gate({ report: 'npm error code ENOLOCK\n', exit: 1 })
    assert.equal(status, 2)
    assert.match(err, /npm audit gave no report/)
  })

  test('an npm that reports an error of its own', () => {
    const { status, err } = gate({
      report: JSON.stringify({ error: { code: 'ENOLOCK', summary: 'This command requires an existing lockfile.' } }),
      exit: 1,
    })
    assert.equal(status, 2)
    assert.match(err, /npm audit failed in .*: This command requires an existing lockfile\./)
  })
})

describe('the exceptions this repository records', { skip: process.platform === 'win32' }, () => {
  test('are ones the gate can read', () => {
    const { status, err } = gate({ exceptions: fs.readFileSync(committed, 'utf8') })
    assert.equal(status, 0, err)
  })

  test('each say when they were recorded', () => {
    for (const one of JSON.parse(fs.readFileSync(committed, 'utf8')).exceptions) assert.match(one.recorded, /^\d{4}-\d{2}-\d{2}$/)
  })
})
