/*
 * Inputs taken from the issues of the repository: what the reporter typed, pasted or passed
 * as `placeholder`. An input is here because someone met it, not because of what the package
 * does with it; what each version does with it is for the suites that read the corpus to say.
 *
 *   kind 'text'   the content as a user leaves it, typed or pasted
 *   kind 'value'  a value passed as `placeholder`
 *
 * `raw` is `String.raw`: a backslash in these texts is a backslash in the input.
 */
'use strict'

const raw = String.raw

module.exports = [
  // Quotes inside strings
  { id: 'double-quotes-inside-a-string', issues: [142, 137], kind: 'value', input: { a: 'say "hi" twice' } },
  { id: 'double-quotes-inside-a-string-typed', issues: [142, 137], kind: 'text', input: raw`{ "a": "say \"hi\" twice" }` },
  { id: 'single-quote-inside-a-string', issues: [144], kind: 'value', input: { a: "it's" } },
  { id: 'single-quote-inside-a-string-typed', issues: [144], kind: 'text', input: raw`{ "a": "it's" }` },
  { id: 'escaped-single-quote-typed', issues: [144], kind: 'text', input: raw`{ a: 'it\'s' }` },
  { id: 'both-quotes-inside-a-string', issues: [142, 144], kind: 'value', input: { a: `"it's"` } },

  // Backslashes
  { id: 'string-ending-in-a-backslash', issues: [188, 200], kind: 'value', input: { path: 'c:\\' } },
  { id: 'string-ending-in-a-backslash-typed', issues: [188, 200], kind: 'text', input: raw`{ "path": "c:\\" }` },
  { id: 'backslash-then-quote', issues: [195, 212], kind: 'value', input: { a: '\\"', b: 'kept' } },
  { id: 'backslash-then-quote-typed', issues: [195, 212], kind: 'text', input: raw`{ "a": "\\\"", "b": "kept" }` },
  { id: 'windows-path', issues: [195, 212], kind: 'value', input: { path: 'C:\\Users\\name\\file.txt' } },
  { id: 'unknown-escape-typed', issues: [116], kind: 'text', input: raw`{ "pattern": "\s+" }` },
  { id: 'regular-expression-in-a-string', issues: [116], kind: 'value', input: { pattern: '^\\d+\\s*$' } },
  { id: 'line-break-in-a-string', issues: [111], kind: 'value', input: { text: 'first\nsecond' } },
  { id: 'line-break-escape-typed', issues: [111], kind: 'text', input: raw`{ "text": "first\nsecond" }` },
  { id: 'tab-in-a-string', issues: [111], kind: 'value', input: { text: 'a\tb' } },
  { id: 'unicode-escape-typed', issues: [111], kind: 'text', input: raw`{ "text": "caf\u00e9" }` },

  // Numbers
  { id: 'exponent', issues: [141, 153], kind: 'value', input: { n: 4.2424e-10 } },
  { id: 'exponent-typed', issues: [141, 153], kind: 'text', input: '{ "n": 4.2424e-10 }' },
  { id: 'exponent-capital-typed', issues: [141, 153], kind: 'text', input: '{ "n": 1E+5 }' },
  { id: 'exponent-large', issues: [141, 153], kind: 'value', input: { n: 1e21 } },
  { id: 'negative-number', issues: [221], kind: 'value', input: { n: -1 } },
  { id: 'negative-number-typed', issues: [221], kind: 'text', input: '{ "n": -1 }' },
  { id: 'minus-alone-typed', issues: [221], kind: 'text', input: '{ "n": - }' },
  { id: 'negative-fraction-typed', issues: [221], kind: 'text', input: '{ "n": -0.5 }' },

  // Strings that look like other values
  { id: 'string-false', issues: [119], kind: 'value', input: { a: 'false' } },
  { id: 'string-true-null-number', issues: [119], kind: 'value', input: { a: 'true', b: 'null', c: '123', d: 'undefined' } },
  { id: 'string-false-typed', issues: [119], kind: 'text', input: '{ "a": "false" }' },

  // Markup inside strings and keys
  { id: 'tag-inside-a-string', issues: [87, 91, 113, 156], kind: 'value', input: { a: '<b>bold</b>' } },
  { id: 'tag-inside-a-string-typed', issues: [87, 91, 113, 156], kind: 'text', input: '{ "a": "<b>bold</b>" }' },
  { id: 'tag-inside-a-key', issues: [87, 91, 113, 156], kind: 'value', input: { '<i>k</i>': 1 } },
  { id: 'closing-tag-inside-a-string', issues: [87, 91, 113, 156], kind: 'value', input: { a: '</xmp><i>out</i>' } },
  { id: 'angle-brackets-inside-a-string', issues: [87, 91], kind: 'value', input: { a: '1 < 2 > 0' } },
  { id: 'entity-inside-a-string', issues: [206], kind: 'value', input: { a: '&amp;', b: '&lt;i&gt;' } },
  { id: 'entity-inside-a-string-typed', issues: [206], kind: 'text', input: '{ "a": "&amp;" }' },
  { id: 'ampersand-inside-a-string', issues: [206], kind: 'value', input: { a: 'fish & chips' } },
  { id: 'double-quotes-inside-a-single-quoted-string-typed', issues: [142], kind: 'text', input: `{ 'a': 'x" title="y' }` },

  // Layout of what is typed or pasted
  { id: 'unformatted-json', issues: [89], kind: 'text', input: '{"a":1,"b":[1,2,{"c":null}],"d":"e"}' },
  { id: 'empty-content', issues: [100], kind: 'text', input: '' },
  { id: 'white-space-only', issues: [100], kind: 'text', input: '  \n  ' },
  { id: 'windows-line-endings', issues: [157, 207, 149], kind: 'text', input: '{\r\n  "a": 1,\r\n  "b": [\r\n    2\r\n  ]\r\n}' },
  { id: 'unix-line-endings', issues: [157, 149], kind: 'text', input: '{\n  "a": 1,\n  "b": [\n    2\n  ]\n}' },
  { id: 'tabs-for-indentation', issues: [157], kind: 'text', input: '{\n\t"a": 1,\n\t"b": [\n\t\t2\n\t]\n}' },
  { id: 'error-on-a-later-line', issues: [103], kind: 'text', input: '{\n  "a": 1,\n  "b": \n}' },

  // Structure
  { id: 'second-root-opened', issues: [117, 167], kind: 'text', input: '{a: 1}{' },
  { id: 'comma-after-the-root', issues: [165], kind: 'text', input: '{ "a": 1 },' },
  { id: 'trailing-comma-in-an-object', issues: [104, 48], kind: 'text', input: '{ "a": 1, }' },
  { id: 'trailing-comma-in-an-array', issues: [104, 48], kind: 'text', input: '[1, 2, ]' },
  { id: 'empty-object-and-array', issues: [130], kind: 'value', input: { a: {}, b: [], c: [{}], d: { e: [] } } },
  { id: 'empty-root-object', issues: [130], kind: 'value', input: {} },
  { id: 'empty-root-array', issues: [130], kind: 'value', input: [] },
  {
    id: 'array-of-long-strings',
    issues: [145],
    kind: 'value',
    input: ['a long string '.repeat(12).trim(), 'another long string '.repeat(12).trim()],
  },

  // The display syntax: which keys are quoted
  { id: 'javascript-object-syntax-typed', issues: [101, 120, 95], kind: 'text', input: '{s:"bla", t:\'bla\'}' },
  {
    id: 'keys-that-need-quotes',
    issues: [118, 95],
    kind: 'value',
    input: { plain: 1, 'with-dash': 2, 'with space': 3, '1digit': 4, $dollar: 5, under_score: 6, '': 7 },
  },
  { id: 'keys-quoted-typed', issues: [118, 95], kind: 'text', input: '{ "plain": 1, "with-dash": 2, \'single\': 3, bare: 4 }' },

  // Placeholders that are not plain JSON
  { id: 'bigint-in-a-placeholder', issues: [138], kind: 'value', input: { n: BigInt('9007199254740993') } },
  { id: 'string-as-placeholder', issues: [99], kind: 'value', input: 'abc' },
]
