/*
 * Contract, section 6: the instance a ref gives, its state, and behaviour a consumer can
 * observe, including what happens synchronously.
 */
'use strict'

const assert = require('node:assert/strict')
const { describe, test } = require('node:test')

const harness = require('../lib/harness.cjs')
const { consumer, flush, keyDown, keyPress, knownDefect, load, mountEditor, paste, plain, recordExecCommand, roots, setText } = harness

harness.installDom()

const React = consumer('react')
const JSONInput = load().default

const withEditor = (props, body, options) => {
  const editor = mountEditor(props, options)
  try {
    return body(editor)
  } finally {
    editor.unmount()
  }
}

describe('the instance', () => {
  test('a ref gives an instance of the class', () => {
    withEditor({ placeholder: { a: 1 } }, (editor) => {
      assert.ok(editor.instance instanceof JSONInput)
      assert.ok(editor.instance instanceof React.Component)
    })
  })

  test('the prototype keeps its methods', () => {
    assert.deepEqual(Object.getOwnPropertyNames(JSONInput.prototype), [
      'constructor',
      'updateInternalProps',
      'render',
      'renderErrorMessage',
      'renderLabels',
      'createMarkup',
      'newSpan',
      'getCursorPosition',
      'setCursorPosition',
      'update',
      'scheduledUpdate',
      'setUpdateTime',
      'stopEvent',
      'onKeyPress',
      'onKeyDown',
      'onPaste',
      'onClick',
      'onBlur',
      'onScroll',
      'componentDidUpdate',
      'componentDidMount',
      'componentWillUnmount',
      'showPlaceholder',
      'tokenize',
    ])
  })

  test('tokenize(object) returns tokens, noSpaces, indented, json, jsObject, markup and lines', () => {
    withEditor({}, (editor) => {
      const result = editor.instance.tokenize({ a: [1, 'two'] })
      assert.deepEqual(Object.keys(result), ['tokens', 'noSpaces', 'indented', 'json', 'jsObject', 'markup', 'lines'])
      assert.equal(result.noSpaces, "{a:[1,'two']}")
      assert.equal(result.json, '{"a":[1,"two"]}')
      assert.deepEqual(result.jsObject, { a: [1, 'two'] })
      assert.equal(result.lines, 7)
      assert.ok(Array.isArray(result.tokens))
    })
  })

  test('tokenize(element) returns the same keys and error', () => {
    withEditor({ placeholder: { a: [1, 'two'] } }, (editor) => {
      const result = editor.instance.tokenize(editor.content)
      assert.deepEqual(Object.keys(result), ['tokens', 'noSpaces', 'indented', 'json', 'jsObject', 'markup', 'lines', 'error'])
      assert.equal(result.noSpaces, "{a:[1,'two']}")
      assert.equal(result.json, '{"a":[1,"two"]}')
      assert.deepEqual(result.jsObject, { a: [1, 'two'] })
      assert.equal(result.lines, 7)
      assert.equal(result.error, false)
    })
  })
})

describe('state', () => {
  const keys = ['prevPlaceholder', 'markupText', 'plainText', 'json', 'jsObject', 'lines', 'error']

  test('has these seven keys', () => {
    withEditor({ placeholder: { a: 1 } }, (editor) => assert.deepEqual(Object.keys(editor.instance.state), keys))
  })

  test('without a placeholder it holds its initial values', () => {
    withEditor({}, (editor) => {
      assert.deepEqual(editor.instance.state, {
        prevPlaceholder: '',
        markupText: '',
        plainText: '',
        json: '',
        jsObject: undefined,
        lines: false,
        error: false,
      })
    })
  })

  test('after a placeholder render it holds the placeholder, the markup and the line count', () => {
    const placeholder = { a: 1 }
    withEditor({ placeholder }, (editor) => {
      const { state } = editor.instance
      assert.equal(state.prevPlaceholder, placeholder)
      assert.equal(state.markupText, editor.content.innerHTML)
      assert.equal(state.lines, 4)
    })
  })

  // Wrong, and pinned as it is: the correction is an intentional change with its own entry in
  // the ledger. Until then it is what consumers get.
  test('after a placeholder render plainText and error are undefined, and json and jsObject are not filled in', () => {
    withEditor({ placeholder: { a: 1 } }, (editor) => {
      const { state } = editor.instance
      assert.equal(state.plainText, undefined)
      assert.equal(state.error, undefined)
      assert.equal(state.json, '')
      assert.equal(state.jsObject, undefined)
    })
  })

  test(
    'a placeholder rendered after an update leaves nothing of the update behind',
    { expectFailure: knownDefect('state-stale-after-placeholder') },
    () => {
      const next = { b: 2 }
      withEditor({ placeholder: { a: 1 } }, (editor) => {
        const mounted = { ...editor.instance.state }
        setText(editor.content, '{ a: 2 }')
        flush(() => editor.instance.update())
        assert.deepEqual(editor.instance.state.jsObject, { a: 2 })
        editor.rerender({ placeholder: next })
        const { state } = editor.instance
        assert.equal(state.prevPlaceholder, next)
        assert.equal(state.json, mounted.json)
        assert.equal(state.jsObject, mounted.jsObject)
        assert.equal(state.plainText, mounted.plainText)
        assert.equal(state.error, mounted.error)
      })
    }
  )

  test('after an update it holds what onChange received', () => {
    const changes = []
    withEditor({ placeholder: { a: 1 }, onChange: (values) => changes.push(values) }, (editor) => {
      setText(editor.content, '{ a: 2 }')
      flush(() => editor.instance.update())
      const { prevPlaceholder, ...rest } = editor.instance.state
      assert.deepEqual(rest, changes[0])
      assert.deepEqual(editor.instance.state.jsObject, { a: 2 })
    })
  })
})

describe('the display syntax', () => {
  const displayed = (placeholder) =>
    withEditor({ placeholder }, (editor) =>
      plain(
        editor.content.innerHTML
          .replace(/<br>/g, '\n')
          .replace(/<[^>]+>/g, '')
          .replace(/&nbsp;/g, ' ')
      )
    )

  test('keys of letters, digits and underscores are unquoted', () => {
    assert.equal(displayed({ a: 1, c_d: 2, B3: 3 }), '{\n  a: 1,\n  c_d: 2,\n  B3: 3\n}')
  })

  test('keys with a space, a hyphen, a dollar sign or a leading digit are single-quoted', () => {
    assert.equal(displayed({ 'a b': 1, 'e-f': 2, $g: 3, '1a': 4 }), "{\n  'a b': 1,\n  'e-f': 2,\n  '$g': 3,\n  '1a': 4\n}")
  })

  test('strings are single-quoted', () => {
    assert.equal(displayed({ a: 'text', b: '' }), "{\n  a: 'text',\n  b: ''\n}")
  })

  test('numbers, booleans and null are written bare', () => {
    assert.equal(displayed({ a: 1, b: -0.5, c: true, d: false, e: null }), '{\n  a: 1,\n  b: -0.5,\n  c: true,\n  d: false,\n  e: null\n}')
  })

  test('arrays and nested objects are indented by two', () => {
    assert.equal(displayed({ a: [1, { b: [] }], c: {} }), '{\n  a: [\n    1,\n    {\n      b: []\n    }\n  ],\n  c: {}\n}')
  })
})

describe('change detection on placeholder', () => {
  /** How many times the component rendered while the parent re-rendered once with `next`. */
  const rendersFor = (first, next) =>
    withEditor({ placeholder: first }, (editor) => {
      const original = JSONInput.prototype.render
      let renders = 0
      JSONInput.prototype.render = function render() {
        renders += 1
        return original.call(this)
      }
      try {
        editor.rerender({ placeholder: next })
      } finally {
        JSONInput.prototype.render = original
      }
      return renders
    })

  test('the same object does not re-render the content', () => {
    const placeholder = { a: 1, b: [1, 2] }
    assert.equal(rendersFor(placeholder, placeholder), 1)
  })

  test('an equal object does not re-render the content', () => {
    assert.equal(rendersFor({ a: 1, b: [1, 2] }, { a: 1, b: [1, 2] }), 1)
  })

  test('a different value re-renders the content', () => {
    assert.equal(rendersFor({ a: 1 }, { a: 2 }), 2)
  })

  test('the same keys in another order re-render the content', () => {
    assert.equal(rendersFor({ a: 1, b: 2 }, { b: 2, a: 1 }), 2)
  })

  test('two distinct empty objects or arrays count as different', () => {
    assert.equal(rendersFor({ a: {} }, { a: {} }), 2)
    assert.equal(rendersFor({ a: [] }, { a: [] }), 2)
  })
})

describe('keys and paste', () => {
  test('Tab inserts two spaces through the document and is not left to the browser', (context) => {
    const commands = recordExecCommand(context)
    withEditor({ placeholder: { a: 1 } }, (editor) => {
      const event = keyDown(editor.content, { key: 'Tab' })
      assert.equal(event.defaultPrevented, true)
      assert.deepEqual(commands, [['insertText', false, '  ']])
    })
  })

  test('paste without a selection in the editor inserts the plain text through the document', (context) => {
    const commands = recordExecCommand(context)
    withEditor({ placeholder: { a: 1 } }, (editor) => {
      window.getSelection().removeAllRanges()
      const event = paste(editor.content, '{ b: 2 }')
      assert.equal(event.defaultPrevented, true)
      assert.deepEqual(commands, [['insertText', false, '{ b: 2 }']])
    })
  })

  const pasteOverContent = (context, text) => {
    const commands = recordExecCommand(context)
    const changes = []
    const inputs = []
    const heard = (event) => inputs.push(event.type)
    document.addEventListener('input', heard)
    try {
      withEditor({ placeholder: { a: 1 }, onChange: (values) => changes.push(values) }, (editor) => {
        window.getSelection().selectAllChildren(editor.content)
        flush(() => paste(editor.content, text))
      })
    } finally {
      document.removeEventListener('input', heard)
    }
    return { commands, inputs, values: changes[changes.length - 1] }
  }

  test(
    'paste puts the plain text where the selection is, itself',
    { expectFailure: knownDefect('paste-left-to-insert-text') },
    (context) => {
      const { commands, inputs, values } = pasteOverContent(context, '{ b: 2 }')
      assert.deepEqual(commands, [])
      assert.deepEqual(values.jsObject, { b: 2 })
      assert.equal(values.plainText, '{ b: 2 }')
      assert.deepEqual(inputs, ['input'])
    }
  )

  test('pasted line endings of every kind are line breaks', { expectFailure: knownDefect('paste-left-to-insert-text') }, (context) => {
    const { values } = pasteOverContent(context, '{\r\n  b: 2,\r  c: 3\n}')
    assert.equal(values.error, false)
    assert.deepEqual(values.jsObject, { b: 2, c: 3 })
    assert.equal(values.plainText, '{\n  b: 2,\n  c: 3\n}')
  })
})

describe('the caret', () => {
  // Firefox gives no selection in a frame that is not displayed.
  test('an update where the window has no selection does not throw', { expectFailure: knownDefect('null-selection-throws') }, () => {
    withEditor({ placeholder: { a: 1 } }, (editor) => {
      const original = window.getSelection
      window.getSelection = () => null
      try {
        setText(editor.content, '{ a: 2 }')
        assert.doesNotThrow(() => flush(() => editor.instance.update()))
        assert.equal(plain(editor.content.textContent), '{  a: 2}')
      } finally {
        window.getSelection = original
      }
    })
  })
})

describe('what is synchronous', () => {
  for (const root of roots) {
    test(`after a synchronous mount the token spans are in the DOM (${root} root)`, () => {
      withEditor(
        { id: 'sync', placeholder: { a: 1 } },
        (editor) => {
          assert.deepEqual(
            editor.findAll('#sync > span[type]').map((span) => span.textContent),
            ['{', 'a', ':', '1', '}']
          )
          assert.equal(editor.instance.state.lines, 4)
        },
        { root }
      )
    })

    test(`onChange is called before the state changes (${root} root)`, () => {
      const seen = []
      const props = { placeholder: { a: 1 } }
      withEditor(
        props,
        (editor) => {
          editor.rerender({ ...props, onChange: (values) => seen.push({ value: values.jsObject, state: editor.instance.state.jsObject }) })
          setText(editor.content, '{ a: 2 }')
          flush(() => editor.instance.update())
          assert.deepEqual(seen, [{ value: { a: 2 }, state: undefined }])
          assert.deepEqual(editor.instance.state.jsObject, { a: 2 })
        },
        { root }
      )
    })

    test(`during a paste onChange is called before the event has been dispatched (${root} root)`, (context) => {
      recordExecCommand(context)
      const changes = []
      withEditor(
        { placeholder: { a: 1 }, onChange: (values) => changes.push(values) },
        (editor) => {
          setText(editor.content, '{ a: 2 }')
          paste(editor.content, '')
          assert.equal(changes.length, 1)
          assert.deepEqual(changes[0].jsObject, { a: 2 })
        },
        { root }
      )
    })
  }

  test(
    'a parent re-render inside the wait does not lose the pending update',
    { expectFailure: knownDefect('rerender-cancels-update') },
    (context) => {
      context.mock.timers.enable({ apis: ['setInterval', 'Date'] })
      const changes = []
      const props = { placeholder: { a: 1 }, onChange: (values) => changes.push(values) }
      withEditor(props, (editor) => {
        setText(editor.content, '{ a: 2 }')
        keyPress(editor.content, '2')
        context.mock.timers.tick(500)
        editor.rerender({ ...props })
        context.mock.timers.tick(1000)
        assert.equal(changes.length, 1)
      })
    }
  )
})
