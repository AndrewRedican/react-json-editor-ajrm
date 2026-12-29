/*
 * Contract, section 4: the shape of a locale object. Consumers ship their own, so the 60 keys
 * and the {placeholder} names inside their strings may not change.
 */
'use strict'

const assert = require('node:assert/strict')
const { describe, test } = require('node:test')

const { knownDefect, load } = require('../lib/harness.cjs')

const languages = ['de', 'en', 'es', 'fr', 'hin', 'id', 'jpn', 'pt', 'ru', 'ta', 'zh-cn']

// Each key, as a path into the object, with the placeholder names its string carries.
const shape = {
  format: ['line', 'reason'],
  'symbols.colon': [],
  'symbols.comma': [],
  'symbols.semicolon': [],
  'symbols.slash': [],
  'symbols.backslash': [],
  'symbols.brackets.round': [],
  'symbols.brackets.square': [],
  'symbols.brackets.curly': [],
  'symbols.brackets.angle': [],
  'symbols.period': [],
  'symbols.quotes.single': [],
  'symbols.quotes.double': [],
  'symbols.quotes.grave': [],
  'symbols.space': [],
  'symbols.ampersand': [],
  'symbols.asterisk': [],
  'symbols.at': [],
  'symbols.equals': [],
  'symbols.hash': [],
  'symbols.percent': [],
  'symbols.plus': [],
  'symbols.minus': [],
  'symbols.dash': [],
  'symbols.hyphen': [],
  'symbols.tilde': [],
  'symbols.underscore': [],
  'symbols.bar': [],
  'types.key': [],
  'types.value': [],
  'types.number': [],
  'types.string': [],
  'types.primitive': [],
  'types.boolean': [],
  'types.character': [],
  'types.integer': [],
  'types.array': [],
  'types.float': [],
  'invalidToken.tokenSequence.prohibited': ['firstToken', 'secondToken'],
  'invalidToken.tokenSequence.permitted': ['firstToken', 'secondToken'],
  'invalidToken.termSequence.prohibited': ['firstTerm', 'secondTerm'],
  'invalidToken.termSequence.permitted': ['firstTerm', 'secondTerm'],
  'invalidToken.double': ['token', 'token'],
  'invalidToken.useInstead': ['badToken', 'goodToken'],
  'invalidToken.unexpected': ['token'],
  'brace.curly.missingOpen': [],
  'brace.curly.missingClose': [],
  'brace.curly.cannotWrap': ['token'],
  'brace.square.missingOpen': [],
  'brace.square.missingClose': [],
  'brace.square.cannotWrap': ['token'],
  'string.missingOpen': ['quote'],
  'string.missingClose': ['quote'],
  'string.mustBeWrappedByQuotes': [],
  'string.nonAlphanumeric': ['token'],
  'string.unexpectedKey': [],
  'key.numberAndLetterMissingQuotes': [],
  'key.spaceMissingQuotes': [],
  'key.unexpectedString': [],
  noTrailingOrLeadingComma: [],
}

/** The leaves of a locale object as [path, value] pairs. */
function leaves(value, prefix = '') {
  return Object.entries(value).flatMap(([key, child]) =>
    child !== null && typeof child === 'object' ? leaves(child, `${prefix}${key}.`) : [[`${prefix}${key}`, child]]
  )
}

/** The names between braces in a string, such as `token` in "Unexpected '{token}'". */
const placeholders = (text) => (text.match(/\{[A-Za-z_]+\}/g) || []).map((name) => name.slice(1, -1)).sort()

test('the shape has 60 keys', () => {
  assert.equal(Object.keys(shape).length, 60)
})

describe('every locale has the 60 keys, each a string with the same placeholder names', () => {
  for (const language of languages) {
    test(language, () => {
      const found = leaves(load(`/locale/${language}`).default)
      assert.deepEqual(found.map(([key]) => key).sort(), Object.keys(shape).sort())
      for (const [key, text] of found) {
        assert.equal(typeof text, 'string', key)
        assert.deepEqual(placeholders(text), [...shape[key]].sort(), key)
      }
    })
  }
})

describe('the helper beside the locales', () => {
  const { format } = load('/locale')

  test('format puts values in place of the names between braces', () => {
    assert.equal(format('{reason} at line {line}', { reason: 'Bad', line: 7 }), 'Bad at line 7')
  })

  test('format fills every occurrence of a name', () => {
    assert.equal(format("'{token}' twice: '{token}'", { token: 'x' }), "'x' twice: 'x'")
  })

  test('format puts a value in as it is, dollar signs included', { expectFailure: knownDefect('replacement-pattern-in-message') }, () => {
    for (const token of ['$&', '$1', '$$', "$'", '$`'])
      assert.equal(format("Unexpected '{token}' token found", { token }), `Unexpected '${token}' token found`)
  })
})
