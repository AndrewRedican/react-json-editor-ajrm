/*
 * The ledger is well formed, its Markdown view is the one it renders to, and the check that
 * holds differences against it refuses what it must.
 *
 *   node --test compat/differential/ledger.test.cjs
 */
'use strict'

const assert = require('node:assert/strict')
const fs = require('node:fs')
const { test } = require('node:test')

const { cases } = require('../corpus/index.cjs')
const { check, ledgerFile, read, render, validate, viewFile } = require('./ledger.cjs')

const entry = (overrides = {}) => ({
  id: 'exponent-accepted',
  input: 'the text { "n": 1e5 }',
  before: 'an error',
  after: 'the number 100000',
  reason: 'JSON allows an exponent',
  issues: [141],
  release: '2.5.16',
  test: 'e2e/contract/tests/content.test.cjs',
  cases: ['exponent-typed'],
  ...overrides,
})

test('the committed ledger is well formed and names only cases the corpus has', () => {
  const ledger = read(ledgerFile)
  const ids = new Set(cases().map(({ id }) => id))
  for (const one of ledger.deltas) for (const id of one.cases) assert.ok(ids.has(id), `${one.id} names ${id}`)
})

test('the committed Markdown view is what the ledger renders to', () => {
  assert.equal(fs.readFileSync(viewFile, 'utf8'), render(read(ledgerFile)))
})

test('a well formed entry is accepted', () => {
  assert.deepEqual(validate({ oracle: '2.5.14', deltas: [entry()] }), [])
})

test('an entry with a field missing, empty, unknown or of the wrong kind is refused', () => {
  const refused = (overrides) => validate({ oracle: '2.5.14', deltas: [entry(overrides)] }).length > 0
  for (const field of ['id', 'input', 'before', 'after', 'reason', 'release', 'test']) {
    assert.ok(refused({ [field]: undefined }), field)
    assert.ok(refused({ [field]: ' ' }), field)
  }
  assert.ok(refused({ issues: ['141'] }))
  assert.ok(refused({ cases: [] }))
  assert.ok(refused({ note: 'x' }))
})

test('two entries may share neither an id nor a case', () => {
  assert.equal(validate({ oracle: '2.5.14', deltas: [entry(), entry()] }).length, 2)
  assert.equal(validate({ oracle: '2.5.14', deltas: [entry(), entry({ id: 'other' })] }).length, 1)
  assert.deepEqual(validate({ oracle: '2.5.14', deltas: [entry(), entry({ id: 'other', cases: ['exponent'] })] }), [])
})

test('a ledger without a published oracle is refused', () => {
  assert.equal(validate({ oracle: 'latest', deltas: [] }).length, 1)
})

test('a difference with no entry is unlisted', () => {
  assert.deepEqual(check(['exponent-typed', 'exponent'], { deltas: [entry()] }), {
    listed: ['exponent-typed'],
    unlisted: ['exponent'],
    stale: [],
  })
})

test('an entry whose case no longer differs is stale', () => {
  assert.deepEqual(check([], { deltas: [entry()] }), {
    listed: [],
    unlisted: [],
    stale: [{ entry: 'exponent-accepted', cases: ['exponent-typed'] }],
  })
})

test('with no difference and no entry there is nothing to report', () => {
  assert.deepEqual(check([], { deltas: [] }), { listed: [], unlisted: [], stale: [] })
})

test('the view groups the entries by release and escapes what would break a table', () => {
  const view = render({
    oracle: '2.5.14',
    deltas: [entry({ before: 'a | b\nc', after: '<b>bold</b> &amp;' }), entry({ id: 'later', release: '2.6.0', cases: ['exponent'] })],
  })
  assert.match(view, /&lt;b>bold&lt;\/b> &amp;amp;/)
  assert.match(view, /^## 2\.5\.16$/m)
  assert.match(view, /^## 2\.6\.0$/m)
  assert.match(view, /a \\\| b<br>c/)
  assert.match(view, /#141/)
})
