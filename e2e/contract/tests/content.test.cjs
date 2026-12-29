/*
 * Contract, section 4: the object passed to onChange and onBlur.
 */
'use strict'

const assert = require('node:assert/strict')
const { describe, test } = require('node:test')

const harness = require('../lib/harness.cjs')
const { flush, knownDefect, mountEditor, plain, setText } = harness

harness.installDom()

/** Mount with a placeholder, optionally replace the text, update once, and return what onChange received. */
const valuesFor = ({ placeholder, text, props = {} }) => {
  const changes = []
  const editor = mountEditor({ placeholder, onChange: (values) => changes.push(values), ...props })
  try {
    if (text !== undefined) setText(editor.content, text)
    flush(() => editor.instance.update())
    assert.equal(changes.length, 1)
    return changes[0]
  } finally {
    editor.unmount()
  }
}

const sample = {
  name: 'editor',
  count: 3,
  ratio: -0.5,
  on: true,
  off: false,
  nothing: null,
  list: [1, 'two', { deep: [] }],
  'two words': {},
}

describe('the content values of valid content', () => {
  test('there are six keys, in this order', () => {
    assert.deepEqual(Object.keys(valuesFor({ placeholder: sample })), ['plainText', 'markupText', 'json', 'jsObject', 'lines', 'error'])
  })

  test('jsObject is the parsed value', () => {
    assert.deepEqual(valuesFor({ placeholder: sample }).jsObject, sample)
  })

  test('json is a strict JSON string of the content', () => {
    const { json } = valuesFor({ placeholder: sample })
    assert.equal(typeof json, 'string')
    assert.deepEqual(JSON.parse(json), sample)
    assert.equal(json, JSON.stringify(sample))
  })

  test('plainText is the content as text, with its line breaks and indentation', () => {
    const { plainText } = valuesFor({ placeholder: { a: 1, b: ['x', true] } })
    assert.equal(plain(plainText), "{\n  a: 1,\n  b: [\n    'x',\n    true\n  ]\n}")
  })

  test('in plainText the indentation the editor rendered is made of non-breaking spaces', () => {
    const { plainText } = valuesFor({ placeholder: { a: 1, b: ['x', true] } })
    const indent = '\u00a0\u00a0'
    assert.equal(plainText, `{\n${indent}a: 1,\n${indent}b: [\n${indent}${indent}'x',\n${indent}${indent}true\n${indent}]\n}`)
  })

  test('plainText keeps the layout the text had when it was read', () => {
    const values = valuesFor({ placeholder: { a: 1 }, text: '{ a: 2,   b: [ 3 ] }' })
    assert.equal(values.plainText, '{ a: 2,   b: [ 3 ] }')
    assert.deepEqual(values.jsObject, { a: 2, b: [3] })
  })

  test('markupText is an HTML string of span elements, one per token, with <br> between lines', () => {
    const { markupText } = valuesFor({ placeholder: { a: 1 } })
    assert.equal(typeof markupText, 'string')
    const container = document.createElement('div')
    container.innerHTML = markupText
    assert.deepEqual(
      Array.from(container.children).map((child) => child.tagName),
      ['SPAN', 'BR', 'SPAN', 'SPAN', 'SPAN', 'BR', 'SPAN']
    )
    assert.deepEqual(
      Array.from(container.querySelectorAll('span')).map((span) => span.textContent),
      ['{', 'a', ':', '1', '}']
    )
  })

  test('lines is one more than the number of lines rendered', () => {
    assert.equal(valuesFor({ placeholder: { a: 1 } }).lines, 4)
    assert.equal(valuesFor({ placeholder: [1, 2] }).lines, 5)
    assert.equal(valuesFor({ placeholder: { a: { b: [] } } }).lines, 6)
  })

  test('error is false', () => {
    assert.equal(valuesFor({ placeholder: sample }).error, false)
  })

  test('text typed as strict JSON is accepted', () => {
    const values = valuesFor({ placeholder: {}, text: '{ "a": [1, "two", null], "b": { "c": false } }' })
    assert.equal(values.error, false)
    assert.deepEqual(values.jsObject, { a: [1, 'two', null], b: { c: false } })
    assert.equal(values.json, '{"a":[1,"two",null],"b":{"c":false}}')
  })

  test('a tab between tokens is read as white space', { expectFailure: knownDefect('tab-rejected') }, () => {
    const values = valuesFor({ placeholder: {}, text: '{\n\t"a": 1,\n\t"b": [\n\t\t2\n\t]\n}' })
    assert.equal(values.error, false)
    assert.deepEqual(values.jsObject, { a: 1, b: [2] })
    assert.equal(values.json, '{"a":1,"b":[2]}')
  })

  test('a tab inside a string stays in the string', () => {
    const values = valuesFor({ placeholder: {}, text: `{ a: 'x\ty' }` })
    assert.equal(values.json, '{"a":"x\ty"}')
  })

  // A browser leaves a pasted text of several lines as text nodes side by side.
  test('text held in several text nodes side by side is read once', { expectFailure: knownDefect('adjacent-text-nodes-multiply') }, () => {
    const changes = []
    const editor = mountEditor({ placeholder: {}, onChange: (values) => changes.push(values) })
    try {
      editor.content.innerHTML = ''
      for (const part of ['{ "a": 1,', '\n', ' "b": [2, 3] }']) editor.content.appendChild(document.createTextNode(part))
      flush(() => editor.instance.update())
      assert.equal(changes[0].error, false)
      assert.deepEqual(changes[0].jsObject, { a: 1, b: [2, 3] })
    } finally {
      editor.unmount()
    }
  })

  // A drop leaves a span of the browser's own between the tokens, and a formatting shortcut
  // wraps what is selected in an element.
  test('text inside an element the editor did not create is read as text', { expectFailure: knownDefect('foreign-element-unread') }, () => {
    const changes = []
    const editor = mountEditor({ placeholder: {}, onChange: (values) => changes.push(values) })
    try {
      editor.content.innerHTML = ''
      editor.content.appendChild(document.createTextNode('{ "a": '))
      const dropped = editor.content.appendChild(document.createElement('span'))
      dropped.textContent = '1'
      const bold = editor.content.appendChild(document.createElement('b'))
      bold.appendChild(document.createTextNode(', "b": [2,'))
      bold.appendChild(document.createElement('br'))
      bold.appendChild(document.createTextNode(' 3] }'))
      flush(() => editor.instance.update())
      assert.equal(changes[0].error, false)
      assert.deepEqual(changes[0].jsObject, { a: 1, b: [2, 3] })
    } finally {
      editor.unmount()
    }
  })

  // A browser puts each line of what is dropped or pasted as elements in a block of its own.
  test(
    'a div or a paragraph the editor did not create is a line of its own',
    { expectFailure: knownDefect('block-loses-line-break') },
    () => {
      const changes = []
      const editor = mountEditor({ placeholder: {}, onChange: (values) => changes.push(values) })
      try {
        editor.content.innerHTML = 'first<div>second</div><div>third<br></div><div><br></div><p>fifth</p>sixth'
        flush(() => editor.instance.update())
        assert.equal(changes[0].plainText, 'first\nsecond\nthird\n\nfifth\nsixth')
      } finally {
        editor.unmount()
      }
    }
  )

  test('text typed in the display syntax is accepted', () => {
    const values = valuesFor({ placeholder: {}, text: "{ a: [1, 'two', null], b: { c: false } }" })
    assert.equal(values.error, false)
    assert.deepEqual(values.jsObject, { a: [1, 'two', null], b: { c: false } })
  })
})

describe('the content values of invalid content', () => {
  const broken = () => valuesFor({ placeholder: { a: 1 }, text: '{\n  a: 1,\n  b: \n}' })

  test('error has the keys token, line and reason', () => {
    const { error } = broken()
    assert.deepEqual(Object.keys(error), ['token', 'line', 'reason'])
    assert.equal(typeof error.token, 'number')
    assert.equal(typeof error.line, 'number')
    assert.equal(typeof error.reason, 'string')
  })

  test('error.line is the line of the offending token, counted from 1', () => {
    assert.equal(broken().error.line, 3)
    assert.equal(valuesFor({ placeholder: {}, text: '{ a: }' }).error.line, 1)
  })

  test('error.token is the index of the offending token', () => {
    const values = valuesFor({ placeholder: {}, text: '{ a: }' })
    assert.equal(values.error.token, 3)
  })

  test('error.reason is a sentence from the locale', () => {
    assert.equal(valuesFor({ placeholder: {}, text: '{ a: }' }).error.reason, 'A colon can only be followed by a value')
    assert.equal(
      valuesFor({ placeholder: {}, text: '[1,,2]' }).error.reason,
      'Trailing or leading commas in arrays and objects are not permitted'
    )
    assert.equal(valuesFor({ placeholder: {}, text: '{ a: 1' }).error.reason, "Open '{' curly brace is missing closing '}' curly brace")
  })

  test(
    'a bracket opened straight after one was closed is reported, not thrown',
    { expectFailure: knownDefect('bracket-after-closed-throws') },
    () => {
      const second = valuesFor({ placeholder: {}, text: '{a: 1}{' }).error
      assert.equal(second.reason, "'}' token cannot be followed by '{' token(s)")
      assert.equal(second.line, 1)
      assert.equal(valuesFor({ placeholder: {}, text: '[{}[]]' }).error.reason, "'}' token cannot be followed by '[' token(s)")
      assert.equal(valuesFor({ placeholder: {}, text: '[[]\n{}]' }).error.reason, "']' token cannot be followed by '{' token(s)")
    }
  )

  /** The text of the tokens that the markup of a report marks as the error. */
  const marked = (values) => {
    const container = document.createElement('div')
    container.innerHTML = values.markupText
    return Array.from(container.querySelectorAll('span[type="error"]')).map((span) => span.textContent)
  }

  // The editor's own checks let a few texts through that JSON.parse then refuses.
  test('content that only JSON.parse refuses is reported, not thrown', { expectFailure: knownDefect('parse-error-throws') }, () => {
    const values = valuesFor({ placeholder: {}, text: '[,1]' })
    assert.equal(values.jsObject, undefined)
    assert.equal(values.error.token, 1)
    assert.equal(values.error.line, 1)
    assert.deepEqual(marked(values), [','])
    // Keys without quotes and strings in single quotes are longer in the JSON than in the content.
    const displayed = valuesFor({ placeholder: {}, text: "{\n  name: 'it\\'s',\n  list: [,1]\n}" })
    assert.equal(displayed.error.line, 3)
    assert.deepEqual(marked(displayed), [','])
  })

  // Each engine words the failure in its own way, and only V8 names a position, in some of its
  // messages. The editor finds the token itself, so the wording changes nothing.
  for (const [engine, message, defect] of [
    ['Firefox', 'JSON.parse: bad escaped character at line 1 column 4 of the JSON data', 'parse-error-throws'],
    ['Safari', 'JSON Parse error: Invalid escape character x', 'parse-error-throws'],
    ['an engine that names another position', 'Unexpected token x in JSON at position 0', 'parse-refusal-misreported'],
  ]) {
    const token = 1
    test(`a failure of JSON.parse worded as by ${engine} is reported, not thrown`, { expectFailure: knownDefect(defect) }, () => {
      const parse = JSON.parse
      JSON.parse = (text, reviver) => {
        try {
          return parse(text, reviver)
        } catch {
          throw new SyntaxError(message)
        }
      }
      try {
        const values = valuesFor({ placeholder: {}, text: String.raw`["\x"]` })
        assert.equal(values.jsObject, undefined)
        assert.equal(values.error.token, token)
        assert.equal(values.error.line, 1)
      } finally {
        JSON.parse = parse
      }
    })
  }

  test('jsObject is undefined', () => {
    const values = broken()
    assert.equal('jsObject' in values, true)
    assert.equal(values.jsObject, undefined)
  })

  test('json is a string, partial up to the error', () => {
    const values = valuesFor({ placeholder: {}, text: '{ a: }' })
    assert.equal(values.json, '{"a"')
  })

  test('plainText is the text as it stands', () => {
    assert.equal(broken().plainText, '{\n  a: 1,\n  b: \n}')
  })

  for (const [text, token] of [
    ['[012]', '012'],
    ['{ "a": 1 },', ','],
    ['{},', ','],
    ['{ "a": 1.5.5 }', '1.5.5'],
    ["{\n  name: 'it\\'s',\n  count: 01\n}", '01'],
  ])
    test(
      `what only JSON.parse refuses is named in the message: ${JSON.stringify(text)}`,
      { expectFailure: knownDefect('parse-refusal-misreported') },
      () => {
        const values = valuesFor({ placeholder: {}, text })
        assert.equal(values.error.reason, `Unexpected '${token}' token found`)
        assert.deepEqual(marked(values), [token])
      }
    )

  test('an escape that JSON does not have is reported as a backslash', () => {
    for (const text of [String.raw`{ "a": "\s+" }`, String.raw`{ a: '\x' }`])
      assert.equal(valuesFor({ placeholder: {}, text }).error.reason, "Unexpected '\\' token found")
  })

  test('markupText marks the offending token with the type error', () => {
    assert.deepEqual(marked(valuesFor({ placeholder: {}, text: '{ a: }' })), [':'])
  })
})

// JSON.stringify writes a double quote inside a string as \", and the editor reads its
// placeholder from that text.
describe('a placeholder whose strings hold quotes', () => {
  /** Mount with a placeholder and return the text shown, then what an update reports. */
  const shownAndReported = (placeholder) => {
    const changes = []
    const editor = mountEditor({ placeholder, onChange: (values) => changes.push(values) })
    try {
      const shown = editor.content.textContent
      flush(() => editor.instance.update())
      return { shown, values: changes[0] }
    } finally {
      editor.unmount()
    }
  }

  const quoted = { expectFailure: knownDefect('escaped-quote-ends-placeholder-string') }

  test('a double quote inside a string is shown, escaped, where it is', quoted, () => {
    const { shown } = shownAndReported({ text: 'I should be able to "quote something".' })
    assert.match(shown, /text:\s'I should be able to \\"quote something\\"\.'/)
  })

  for (const [name, placeholder] of [
    ['a double quote inside a string', { text: 'I should be able to "quote something".' }],
    [
      'a double quote inside a string among brackets',
      { userID: 'Sum({< DateNum = {">=$(vGlobalStartDate)<=$(vGlobalEndDate)"},FrequencyNumber = {1}>} [Firm TNA])' },
    ],
    ['a string that begins and ends with a double quote', { text: '"lorem ipsum dolor sit amet"' }],
    ['a string that holds JSON', { test: '[{"a":"abc","d":"edf","c":1}]' }],
    ['a string that ends with a quoted word', { expression: 'input1.ServiceCat ==  "other"' }],
    [
      'a double quote and a line break inside a string',
      { author: 'John Doe', description: 'a single-sign-on protocol "OAuth2 API".\nsee less' },
    ],
    ['both kinds of quote inside a string', { a: `"it's"` }],
    ['a backslash before a double quote', { a: '\\"', b: 'kept' }],
    ['a double quote inside a key', { 'a"b': 1 }],
  ])
    test(`${name} comes back as it was given`, quoted, () => {
      const { values } = shownAndReported(placeholder)
      assert.equal(values.error, false)
      assert.deepEqual(values.jsObject, placeholder)
      assert.equal(values.json, JSON.stringify(placeholder))
    })

  test('a single quote, a line break and a backslash inside a string come back as they were given', () => {
    const placeholder = { a: "it's", b: 'line\nbreak', c: 'C:\\Users\\name', "it's": 1 }
    const { values } = shownAndReported(placeholder)
    assert.equal(values.error, false)
    assert.deepEqual(values.jsObject, placeholder)
  })
})

// JSON that is valid, and was reported as an error.
describe('valid JSON that holds what the editor took for something else', () => {
  /** What an update reports for a text, and for the same value given as placeholder. */
  const bothWays = (text) => {
    const value = JSON.parse(text)
    return [valuesFor({ placeholder: {}, text }), valuesFor({ placeholder: value })]
  }

  for (const text of [
    '{ "null": 1 }',
    '{ "is true": 1 }',
    '{ "x false": [2] }',
    '{ "true x": 1, "undefined": 2 }',
    '{ "a,null": { "true": "false" } }',
  ])
    test(`a key with the name of a value in it is one key: ${text}`, { expectFailure: knownDefect('word-ends-quoted-key') }, () => {
      for (const values of bothWays(text)) {
        assert.equal(values.error, false)
        assert.deepEqual(values.jsObject, JSON.parse(text))
        assert.equal(values.json, JSON.stringify(JSON.parse(text)))
      }
    })

  for (const text of [
    String.raw`{ "test": "abc\\def\\" }`,
    String.raw`{ "path": "c:\\", "next": 1 }`,
    String.raw`{ "a": "\\\\", "b": ["\\"] }`,
  ])
    test(
      `a string that ends in a backslash ends where its quote is: ${text}`,
      { expectFailure: knownDefect('backslash-before-closing-quote') },
      () => {
        for (const values of bothWays(text)) {
          assert.equal(values.error, false)
          assert.deepEqual(values.jsObject, JSON.parse(text))
          assert.equal(values.json, JSON.stringify(JSON.parse(text)))
        }
      }
    )

  test(
    'a string in single quotes that ends in a backslash ends where its quote is',
    { expectFailure: knownDefect('backslash-before-closing-quote') },
    () => {
      const values = valuesFor({ placeholder: {}, text: String.raw`{ 'test': 'abc\\def\\' }` })
      assert.equal(values.error, false)
      assert.deepEqual(values.jsObject, { test: 'abc\\def\\' })
    }
  )

  test('a backslash before a quote still keeps the string open', () => {
    const values = valuesFor({ placeholder: {}, text: String.raw`{ "a": "say \"hi\"", "b": 'it\'s' }` })
    assert.equal(values.error, false)
    assert.deepEqual(values.jsObject, { a: 'say "hi"', b: "it's" })
  })

  // The editor displays strings in single quotes, so this is what typing a double quote into one makes.
  test(
    'a double quote inside a string in single quotes is part of the string',
    { expectFailure: knownDefect('double-quote-in-single-quoted-string') },
    () => {
      const values = valuesFor({ placeholder: {}, text: `{ a: 'say "hi" twice', 'b"c': "it's" }` })
      assert.equal(values.error, false)
      assert.deepEqual(values.jsObject, { a: 'say "hi" twice', 'b"c': "it's" })
      assert.equal(values.json, JSON.stringify({ a: 'say "hi" twice', 'b"c': "it's" }))
    }
  )

  for (const text of ['{ "value": 4.2424e-10 }', '{ "test": 5.123E+7 }', '[5.123E7, 5.123E-7, 0e0, -1.5e10, 1E+2]'])
    test(`a number with an exponent is a number: ${text}`, { expectFailure: knownDefect('exponent-rejected') }, () => {
      const values = valuesFor({ placeholder: {}, text })
      assert.equal(values.error, false)
      assert.deepEqual(values.jsObject, JSON.parse(text))
    })

  test(
    'a placeholder with a number that is printed with an exponent comes back as it was given',
    { expectFailure: knownDefect('exponent-rejected') },
    () => {
      const placeholder = { large: 1e21, small: 5e-324, list: [-2.5e-7] }
      const values = valuesFor({ placeholder })
      assert.equal(values.error, false)
      assert.deepEqual(values.jsObject, placeholder)
    }
  )

  test('an e that no exponent follows is not part of a number', () => {
    for (const text of ['{ "a": 1e }', '{ "a": 1e+ }', '{ "a": 12em }']) assert.notEqual(valuesFor({ placeholder: {}, text }).error, false)
    assert.deepEqual(valuesFor({ placeholder: {}, text: '{ e5: 1, a1e5: 2 }' }).jsObject, { e5: 1, a1e5: 2 })
  })

  for (const text of [' [1]', ' [] ', '\n\t[ { "a": [] } ]'])
    test(
      `white space before an array at the root is white space: ${JSON.stringify(text)}`,
      { expectFailure: knownDefect('space-before-root-array') },
      () => {
        const values = valuesFor({ placeholder: {}, text })
        assert.equal(values.error, false)
        assert.deepEqual(values.jsObject, JSON.parse(text))
      }
    )

  test('an array after a value is still reported as an error', { expectFailure: knownDefect('bracket-after-closed-throws') }, () => {
    for (const text of ['[1] [2]', '{ "a": 1 } [2]', '{ "a": 1 [2] }']) assert.notEqual(valuesFor({ placeholder: {}, text }).error, false)
  })

  // One text node holds the line breaks of a text that was pasted or set as a whole.
  for (const text of ['[\n1,\n2\n]', '{ "a":\n1,\n"b":\n[\n20\n]\n}'])
    test(
      `a number at the start of a line is a number: ${JSON.stringify(text)}`,
      { expectFailure: knownDefect('digit-after-line-break') },
      () => {
        const values = valuesFor({ placeholder: {}, text })
        assert.equal(values.error, false)
        assert.deepEqual(values.jsObject, JSON.parse(text))
      }
    )

  test('true, false and null between tokens are still values', () => {
    const values = valuesFor({ placeholder: {}, text: '{ "a": true, "b": [false, null], "c": "true" }' })
    assert.equal(values.error, false)
    assert.deepEqual(values.jsObject, { a: true, b: [false, null], c: 'true' })
  })
})
