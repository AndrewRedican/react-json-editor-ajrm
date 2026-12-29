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
const suites = { contract: require('../../e2e/contract/lib/defects.cjs'), browser: require('../../e2e/browser/lib/defects.cjs') }
const { check, ledgerFile, read, render, unpinned, validate, viewFile } = require('./ledger.cjs')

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

test('the committed ledger names only tests the suites have, each fixed in the release of its entry', () => {
  assert.deepEqual(unpinned(read(ledgerFile), suites), [])
})

test('the committed Markdown view is what the ledger renders to', () => {
  assert.equal(fs.readFileSync(viewFile, 'utf8'), render(read(ledgerFile)))
})

test('a well formed entry is accepted', () => {
  assert.deepEqual(validate({ oracle: '2.5.14', deltas: [entry()] }), [])
})

/** A change the corpus cannot show: only a test of a suite pins it. */
const pinned = (overrides = {}) =>
  entry({ id: 'caret-kept', test: 'e2e/browser/tests/caret.spec.cjs', cases: [], pins: ['browser:caret-lost-on-update'], ...overrides })

test('an entry that names a contract or a browser test in place of a corpus case is accepted', () => {
  assert.deepEqual(validate({ oracle: '2.5.14', deltas: [pinned()] }), [])
  assert.deepEqual(validate({ oracle: '2.5.14', deltas: [pinned({ pins: ['contract:strict-mode-stops-updates'] })] }), [])
  assert.deepEqual(validate({ oracle: '2.5.14', deltas: [entry({ pins: ['contract:bracket-after-closed-throws'] })] }), [])
})

test('an entry that names neither a case nor a test, or a test in another shape, is refused', () => {
  const refused = (overrides) => validate({ oracle: '2.5.14', deltas: [pinned(overrides)] }).length > 0
  assert.ok(refused({ pins: [] }))
  assert.ok(refused({ pins: undefined }))
  assert.ok(refused({ pins: 'browser:caret-lost-on-update' }))
  assert.ok(refused({ pins: ['caret-lost-on-update'] }))
  assert.ok(refused({ pins: ['jest:caret-lost-on-update'] }))
  assert.ok(refused({ pins: ['browser:'] }))
  assert.ok(refused({ cases: undefined }))
})

test('two entries may not share a test', () => {
  assert.equal(validate({ oracle: '2.5.14', deltas: [pinned(), pinned({ id: 'other' })] }).length, 1)
  assert.deepEqual(validate({ oracle: '2.5.14', deltas: [pinned(), pinned({ id: 'other', pins: ['contract:caret-lost-on-update'] })] }), [])
})

test('a named test must be a defect of its suite that is fixed in the release of the entry', () => {
  const registry = (fixedIn) => ({ contract: {}, browser: { 'caret-lost-on-update': { fixedIn } } })
  assert.deepEqual(unpinned({ deltas: [pinned()] }, registry('2.5.16')), [])
  assert.match(unpinned({ deltas: [pinned()] }, registry(null))[0], /"browser:caret-lost-on-update" is not fixed/)
  assert.match(unpinned({ deltas: [pinned()] }, registry('2.5.17'))[0], /the release is 2\.5\.16, and .* is fixed in 2\.5\.17/)
  assert.match(
    unpinned({ deltas: [pinned({ pins: ['contract:caret-lost-on-update'] })] }, registry('2.5.16'))[0],
    /the contract suite has no defect/
  )
  assert.deepEqual(unpinned({ deltas: [entry()] }, registry(null)), [])
})

test('an entry without a corpus case claims no difference and is never stale', () => {
  assert.deepEqual(check(['exponent'], { deltas: [pinned()] }), { listed: [], unlisted: ['exponent'], stale: [] })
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

test('the view names the tests of an entry after the file of its test', () => {
  const view = render({ oracle: '2.5.14', deltas: [pinned({ pins: ['browser:caret-lost-on-update', 'browser:caret-lost-after-paste'] })] })
  assert.match(
    view,
    /\| `e2e\/browser\/tests\/caret\.spec\.cjs`<br>`browser:caret-lost-on-update`<br>`browser:caret-lost-after-paste` \|$/m
  )
})
