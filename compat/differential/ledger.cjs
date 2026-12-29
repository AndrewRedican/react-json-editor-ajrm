/*
 * The intentional-delta ledger, `compat/intentional-deltas.json`: every place where a release
 * answers an input differently from the oracle, the last version published before the
 * restoration. A difference that is not in the ledger is a regression; an entry whose
 * difference no longer shows is out of date. Both fail the differential test.
 *
 * An entry:
 *
 *   id       a stable name
 *   input    the property values or the text that show the difference, for a reader
 *   before   what the oracle does with it
 *   after    what the release does with it
 *   reason   why the old behaviour was wrong
 *   issues   the numbers of the issues it answers
 *   release  the first version with the new behaviour
 *   test     the file of the test that pins the new behaviour
 *   cases    the ids of the corpus cases whose observations differ because of it; empty when
 *            the corpus cannot show the change: typing, the caret, a paste, timing
 *   pins     optional, and required when `cases` is empty: the tests that failed before the
 *            change and pass since, each as `contract:<id>` or `browser:<id>`, the id being a
 *            key of lib/defects.cjs in that suite, whose `fixedIn` is the entry's release
 */
'use strict'

const fs = require('node:fs')
const path = require('node:path')

const ledgerFile = path.join(__dirname, '..', 'intentional-deltas.json')
const viewFile = path.join(__dirname, '..', 'INTENTIONAL-DELTAS.md')

const textFields = ['id', 'input', 'before', 'after', 'reason', 'release', 'test']
const pinShape = /^(contract|browser):([a-z0-9]+(?:-[a-z0-9]+)*)$/

/** Read the ledger and refuse one that is not well formed. */
function read(file = ledgerFile) {
  const ledger = JSON.parse(fs.readFileSync(file, 'utf8'))
  const problems = validate(ledger)
  if (problems.length > 0) throw new Error(`${path.basename(file)} is not well formed:\n  ${problems.join('\n  ')}`)
  return ledger
}

/** What is wrong with a ledger, as sentences; empty when nothing is. */
function validate(ledger) {
  const problems = []
  if (typeof ledger.oracle !== 'string' || !/^\d+\.\d+\.\d+$/.test(ledger.oracle)) problems.push('"oracle" must be a published version')
  if (!Array.isArray(ledger.deltas)) return [...problems, '"deltas" must be a list']
  const ids = new Set()
  const claimed = new Map()
  ledger.deltas.forEach((entry, index) => {
    const name = entry && typeof entry.id === 'string' && entry.id ? `"${entry.id}"` : `entry ${index + 1}`
    for (const field of textFields)
      if (typeof entry[field] !== 'string' || entry[field].trim() === '') problems.push(`${name}: "${field}" must be a text`)
    if (!Array.isArray(entry.issues) || !entry.issues.every((number) => Number.isInteger(number) && number > 0))
      problems.push(`${name}: "issues" must be a list of issue numbers`)
    const pins = entry.pins === undefined ? [] : entry.pins
    if (!Array.isArray(entry.cases) || !entry.cases.every((id) => typeof id === 'string'))
      problems.push(`${name}: "cases" must be a list of corpus cases`)
    if (!Array.isArray(pins) || !pins.every((pin) => typeof pin === 'string' && pinShape.test(pin)))
      problems.push(`${name}: "pins" must be a list of tests, each as contract:<id> or browser:<id>`)
    else if (Array.isArray(entry.cases) && entry.cases.length + pins.length === 0)
      problems.push(`${name}: name at least one corpus case in "cases", or one test in "pins"`)
    if (ids.has(entry.id)) problems.push(`${name}: the id is used twice`)
    ids.add(entry.id)
    for (const id of Array.isArray(entry.cases) ? entry.cases : []) {
      if (claimed.has(id)) problems.push(`${name}: the case "${id}" is already claimed by "${claimed.get(id)}"`)
      claimed.set(id, entry.id)
    }
    for (const pin of Array.isArray(pins) ? pins : []) {
      if (claimed.has(pin)) problems.push(`${name}: the test "${pin}" is already claimed by "${claimed.get(pin)}"`)
      claimed.set(pin, entry.id)
    }
    for (const key of Object.keys(entry))
      if (![...textFields, 'issues', 'cases', 'pins'].includes(key)) problems.push(`${name}: unknown field "${key}"`)
  })
  return problems
}

/**
 * What is wrong with the tests a ledger names in "pins", as sentences; empty when nothing is.
 *
 * @param {object} ledger A ledger that `validate` accepts.
 * @param {object} suites The defects of each suite, by its name: the lib/defects.cjs of `contract` and of `browser`.
 */
function unpinned(ledger, suites) {
  const problems = []
  for (const entry of ledger.deltas)
    for (const pin of entry.pins || []) {
      const [, suite, id] = pinShape.exec(pin)
      const defect = suites[suite][id]
      if (!defect) problems.push(`"${entry.id}": the ${suite} suite has no defect "${id}"`)
      else if (defect.fixedIn !== entry.release)
        problems.push(
          `"${entry.id}": the release is ${entry.release}, and "${pin}" is ${defect.fixedIn === null ? 'not fixed' : `fixed in ${defect.fixedIn}`}`
        )
    }
  return problems
}

/**
 * Hold the differences that were observed against the ledger.
 *
 * @param {string[]} differing The ids of the corpus cases whose observations differ.
 * @param {object} ledger A ledger that `validate` accepts.
 * @returns {{ listed: string[], unlisted: string[], stale: { entry: string, cases: string[] }[] }}
 *   The differences an entry claims, those none claims, and the claims that no difference bears out.
 */
function check(differing, ledger) {
  const claimed = new Map()
  for (const entry of ledger.deltas) for (const id of entry.cases) claimed.set(id, entry.id)
  const differs = new Set(differing)
  const stale = ledger.deltas
    .map((entry) => ({ entry: entry.id, cases: entry.cases.filter((id) => !differs.has(id)) }))
    .filter(({ cases }) => cases.length > 0)
  return { listed: differing.filter((id) => claimed.has(id)), unlisted: differing.filter((id) => !claimed.has(id)), stale }
}

const cell = (text) => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\|/g, '\\|').replace(/\n/g, '<br>')

/** The ledger as the Markdown a reader is given: the "behaviour changes" of each release. */
function render(ledger) {
  const lines = ['# Intentional changes of behaviour', '']
  lines.push(
    `Every place where a release answers an input differently from ${ledger.oracle}, the last version published`,
    'before the restoration. Written from `intentional-deltas.json` by `npm run differential -- --render`; do',
    'not edit it. A difference that is not here is a regression, and the differential test fails on it.',
    ''
  )
  if (ledger.deltas.length === 0) {
    lines.push('There are none: every release so far answers every input of the corpus as 2.5.14 does.'.replace('2.5.14', ledger.oracle))
    return `${lines.join('\n')}\n`
  }
  const releases = Array.from(new Set(ledger.deltas.map((entry) => entry.release)))
  for (const release of releases) {
    lines.push(`## ${release}`, '')
    lines.push('| Change | Input | Before | After | Why | Issues | Test |', '| --- | --- | --- | --- | --- | --- | --- |')
    for (const entry of ledger.deltas.filter((one) => one.release === release)) {
      const issues = entry.issues.map((number) => `#${number}`).join(', ') || 'none'
      const tests = [entry.test, ...(entry.pins || [])].map((name) => `\`${name}\``).join('<br>')
      lines.push(
        `| \`${entry.id}\` | ${cell(entry.input)} | ${cell(entry.before)} | ${cell(entry.after)} | ${cell(entry.reason)} | ${issues} | ${tests} |`
      )
    }
    lines.push('')
  }
  return `${lines.join('\n').trimEnd()}\n`
}

module.exports = { check, ledgerFile, read, render, unpinned, validate, viewFile }
