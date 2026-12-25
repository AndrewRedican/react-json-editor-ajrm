/*
 * The corpus is what it says it is: the conformance files are the bytes that were taken, the
 * generated cases are the same on every run, and every case can be told from every other.
 *
 *   node --test compat/corpus/corpus.test.cjs
 */
'use strict'

const assert = require('node:assert/strict')
const crypto = require('node:crypto')
const fs = require('node:fs')
const path = require('node:path')
const { test } = require('node:test')

const { generate } = require('./generate.cjs')
const { cases, conformanceFolder } = require('./index.cjs')
const issues = require('./issues.cjs')

const sha256 = (data) => crypto.createHash('sha256').update(data).digest('hex')

test('the conformance files are byte for byte the ones listed in SHA256SUMS', () => {
  const listed = fs
    .readFileSync(path.join(conformanceFolder, '..', 'SHA256SUMS'), 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((line) => ({ sum: line.slice(0, 64), file: line.slice(66) }))
  assert.equal(listed.length, 318)
  assert.deepEqual(listed.map(({ file }) => path.basename(file)).sort(), fs.readdirSync(conformanceFolder).sort())
  for (const { sum, file } of listed) assert.equal(sha256(fs.readFileSync(path.join(conformanceFolder, '..', file))), sum, file)
})

test('each conformance file says what strict JSON does with it', () => {
  const counts = { accept: 0, reject: 0, either: 0 }
  for (const one of cases()) if (one.source === 'conformance') counts[one.expectation] += 1
  assert.deepEqual(counts, { accept: 95, reject: 188, either: 35 })
})

test('JSON.parse takes every file that must be accepted', () => {
  for (const one of cases()) if (one.expectation === 'accept') assert.doesNotThrow(() => JSON.parse(one.input), one.file)
})

test('the generated cases are the same on every run', () => {
  const made = generate()
  assert.equal(made.length, 1000)
  assert.equal(sha256(JSON.stringify(made)), 'bdc287e57172cc77e782724ad392f415a2cec9df9ed323765c7afd47acfa0813')
  assert.notEqual(sha256(JSON.stringify(generate({ seed: 1 }))), sha256(JSON.stringify(made)))
})

test('every case has an id of its own, a kind and an input', () => {
  const all = cases()
  assert.equal(new Set(all.map(({ id }) => id)).size, all.length)
  for (const one of all) {
    assert.match(one.id, /^[\w.+#-]+$/, one.id)
    assert.ok(one.kind === 'text' || one.kind === 'value', one.id)
    if (one.kind === 'text') assert.equal(typeof one.input, 'string', one.id)
    else assert.notEqual(one.input, undefined, one.id)
  }
  assert.equal(all.length, issues.length + 318 + 1000)
})

test('every case from an issue names the issue', () => {
  for (const one of issues) {
    assert.ok(Array.isArray(one.issues) && one.issues.length > 0, one.id)
    for (const number of one.issues) assert.ok(Number.isInteger(number) && number > 0, one.id)
  }
})

test('the large texts can be left out', () => {
  const large = cases().filter((one) => one.large)
  assert.deepEqual(
    large.map(({ file }) => file),
    ['n_structure_100000_opening_arrays.json', 'n_structure_open_array_object.json']
  )
  assert.equal(cases({ large: false }).length, cases().length - 2)
})
