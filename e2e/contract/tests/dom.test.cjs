/*
 * Contract, section 5: the elements the component renders, which consumers style and drive
 * from end-to-end tests.
 */
'use strict'

const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { describe, test } = require('node:test')

const harness = require('../lib/harness.cjs')
const { flush, knownDefect, mountEditor, packageRoot, setText } = harness

harness.installDom()

const withEditor = (props, body) => {
  const editor = mountEditor(props)
  try {
    return body(editor)
  } finally {
    editor.unmount()
  }
}

const frame = [
  { name: 'outer-box', suffix: '-outer-box', tag: 'DIV' },
  { name: 'container', suffix: '-container', tag: 'DIV' },
  { name: 'warning-box', suffix: '-warning-box', tag: 'DIV' },
  { name: 'body', suffix: '-body', tag: 'DIV' },
  { name: 'labels', suffix: '-labels', tag: 'SPAN' },
]

describe('the frame', () => {
  for (const { name, suffix, tag } of frame) {
    test(`the ${name} element has the name attribute "${name}" and the id {id}${suffix}`, () => {
      withEditor({ id: 'editor', placeholder: { a: 1 } }, (editor) => {
        const byName = editor.findAll(`[name="${name}"]`)
        assert.equal(byName.length, 1)
        assert.equal(byName[0].tagName, tag)
        assert.equal(byName[0].id, `editor${suffix}`)
        assert.equal(document.getElementById(`editor${suffix}`), byName[0])
      })
    })
  }

  test('the editable element has the id itself and no name attribute', () => {
    withEditor({ id: 'editor', placeholder: { a: 1 } }, (editor) => {
      const content = document.getElementById('editor')
      assert.equal(content.tagName, 'SPAN')
      assert.equal(content.getAttribute('contenteditable'), 'true')
      assert.equal(content.hasAttribute('name'), false)
    })
  })

  test('without an id no element carries one, and the name attributes stay', () => {
    withEditor({ placeholder: { a: 1 } }, (editor) => {
      assert.deepEqual(editor.findAll('[id]'), [])
      assert.deepEqual(
        editor.findAll('[name]').map((element) => element.getAttribute('name')),
        frame.map(({ name }) => name)
      )
    })
  })

  test('the elements nest as outer-box > container > (warning-box, body > (labels, content))', () => {
    withEditor({ id: 'editor', placeholder: { a: 1 } }, (editor) => {
      const parentOf = (id) => document.getElementById(id).parentElement.id
      assert.equal(parentOf('editor-container'), 'editor-outer-box')
      assert.equal(parentOf('editor-warning-box'), 'editor-container')
      assert.equal(parentOf('editor-body'), 'editor-container')
      assert.equal(parentOf('editor-labels'), 'editor-body')
      assert.equal(parentOf('editor'), 'editor-body')
      assert.equal(editor.host.firstElementChild.id, 'editor-outer-box')
    })
  })

  test('the line-number column holds one element per rendered line', () => {
    withEditor({ id: 'editor', placeholder: { a: 1, b: 2 } }, (editor) => {
      assert.deepEqual(
        editor.findAll('#editor-labels > div').map((label) => label.textContent),
        ['1', '2', '3', '4']
      )
    })
  })
})

describe('the tokens', () => {
  const sample = { a: 1, b: 'two', c: [true, null] }

  test('each token is a span with type, value and depth attributes', () => {
    withEditor({ id: 'editor', placeholder: sample }, (editor) => {
      const spans = editor.findAll('#editor > span')
      assert.ok(spans.length > 0)
      for (const span of spans) {
        assert.equal(span.hasAttribute('type'), true)
        assert.equal(span.getAttribute('value'), span.textContent)
        assert.match(span.getAttribute('depth'), /^\d+$/)
      }
    })
  })

  test('the types are key, symbol, string, number and primitive', () => {
    withEditor({ id: 'editor', placeholder: sample }, (editor) => {
      const byType = (type) => editor.findAll(`#editor > span[type="${type}"]`).map((span) => span.textContent)
      assert.deepEqual(byType('key'), ['a', 'b', 'c'])
      assert.deepEqual(byType('number'), ['1'])
      assert.deepEqual(byType('string'), ["'two'"])
      assert.deepEqual(byType('primitive'), ['true', 'null'])
      assert.deepEqual(byType('symbol'), ['{', ':', ',', ':', ',', ':', '[', ',', ']', '}'])
    })
  })

  test('the content element holds only token spans, <br> elements and text', () => {
    withEditor({ id: 'editor', placeholder: sample }, (editor) => {
      const tags = new Set(Array.from(document.getElementById('editor').children).map((child) => child.tagName))
      assert.deepEqual([...tags].sort(), ['BR', 'SPAN'])
      assert.equal(editor.findAll('#editor span span').length, 0)
    })
  })

  test('lines are separated by <br> and indented with pairs of non-breaking spaces', () => {
    withEditor({ id: 'editor', placeholder: { a: [1] } }, (editor) => {
      const content = document.getElementById('editor')
      const lines = content.innerHTML.split('<br>').map((line) => line.replace(/<[^>]+>/g, ''))
      assert.deepEqual(lines, ['{', '&nbsp;&nbsp;a: [', '&nbsp;&nbsp;&nbsp;&nbsp;1', '&nbsp;&nbsp;]', '}'])
    })
  })

  test('a token carries its colour as an inline style', () => {
    withEditor({ id: 'editor', placeholder: sample }, (editor) => {
      assert.equal(editor.find('#editor > span[type="number"]').style.color, 'rgb(181, 206, 159)')
    })
  })
})

describe('text and colours that carry markup', () => {
  const escaped = { expectFailure: knownDefect('markup-not-escaped') }
  const tokenAttributes = ['depth', 'style', 'type', 'value']

  /** Fail unless the content holds token spans and <br> only, each span with its four attributes and its text as `value`. */
  const assertOnlyTokens = (content) => {
    const elements = Array.from(content.querySelectorAll('*'))
    assert.deepEqual(
      elements.map((element) => element.localName).filter((name) => name !== 'span' && name !== 'br'),
      []
    )
    assert.ok(elements.length > 0)
    for (const span of elements.filter((element) => element.localName === 'span')) {
      assert.deepEqual(Array.from(span.attributes, (attribute) => attribute.name).sort(), tokenAttributes)
      assert.equal(span.getAttribute('value'), span.textContent)
      assert.equal(span.children.length, 0)
    }
  }

  /** Mount, optionally replace the text, update once; hand over the content element and what onChange received. */
  const afterUpdate = ({ placeholder, text, props = {} }, body) => {
    const changes = []
    withEditor({ id: 'editor', placeholder, onChange: (values) => changes.push(values), ...props }, (editor) => {
      if (text !== undefined) setText(editor.content, text)
      else assertOnlyTokens(editor.content)
      flush(() => editor.instance.update())
      assert.equal(changes.length, 1)
      body(editor.content, changes[0])
    })
  }

  const textsOf = (content, type) => Array.from(content.querySelectorAll(`span[type="${type}"]`), (span) => span.textContent)

  test('a tag inside a string is shown as text', escaped, () => {
    afterUpdate({ placeholder: { a: '<b>bold</b>' } }, (content, values) => {
      assertOnlyTokens(content)
      assert.deepEqual(textsOf(content, 'string'), ["'<b>bold</b>'"])
      assert.deepEqual(values.jsObject, { a: '<b>bold</b>' })
    })
  })

  test('a closing tag inside a string is shown as text', escaped, () => {
    afterUpdate({ placeholder: { a: '</xmp><i>out</i>', b: '</span><i>out</i>' } }, (content, values) => {
      assertOnlyTokens(content)
      assert.deepEqual(textsOf(content, 'string'), ["'</xmp><i>out</i>'", "'</span><i>out</i>'"])
      assert.deepEqual(values.jsObject, { a: '</xmp><i>out</i>', b: '</span><i>out</i>' })
    })
  })

  test('a tag inside a key is shown as text', escaped, () => {
    afterUpdate({ placeholder: { '<i>k</i>': 1 } }, (content, values) => {
      assertOnlyTokens(content)
      assert.deepEqual(textsOf(content, 'key'), ["'<i>k</i>'"])
      assert.deepEqual(values.jsObject, { '<i>k</i>': 1 })
    })
  })

  test('an entity inside a string is shown and reported as it was written', escaped, () => {
    afterUpdate({ placeholder: { a: '&amp;', b: '&lt;i&gt;', c: 'fish & chips' } }, (content, values) => {
      assertOnlyTokens(content)
      assert.deepEqual(textsOf(content, 'string'), ["'&amp;'", "'&lt;i&gt;'", "'fish & chips'"])
      assert.deepEqual(values.jsObject, { a: '&amp;', b: '&lt;i&gt;', c: 'fish & chips' })
    })
  })

  test('text typed with a tag in it is shown as text', escaped, () => {
    afterUpdate({ placeholder: {}, text: '{ "a": "<b>bold</b>" }' }, (content, values) => {
      assertOnlyTokens(content)
      assert.deepEqual(textsOf(content, 'string'), ['"<b>bold</b>"'])
      assert.deepEqual(values.jsObject, { a: '<b>bold</b>' })
    })
  })

  test('markup typed where no string is stays text', escaped, () => {
    afterUpdate({ placeholder: {}, text: '{ a: <i>out</i> }' }, (content, values) => {
      assertOnlyTokens(content)
      assert.equal(content.textContent.includes('<i>out</i>'), true)
      assert.equal(values.jsObject, undefined)
    })
  })

  test('a double quote in typed text stays inside the value attribute', escaped, () => {
    afterUpdate({ placeholder: {}, text: '{ "a": "b c" }' }, (content, values) => {
      assertOnlyTokens(content)
      assert.deepEqual(textsOf(content, 'string'), ['"b c"'])
      assert.deepEqual(values.jsObject, { a: 'b c' })
    })
    afterUpdate({ placeholder: {}, text: `{ 'a': 'x" title="y' }` }, (content) => {
      assertOnlyTokens(content)
      assert.equal(content.querySelectorAll('[title]').length, 0)
    })
  })

  test('markupText holds the same tokens as the content element', escaped, () => {
    afterUpdate({ placeholder: {}, text: '{ "a": "<b>bold</b> &amp; \\"more\\"" }' }, (content, values) => {
      const parsed = document.createElement('span')
      parsed.innerHTML = values.markupText
      assertOnlyTokens(parsed)
      assert.equal(parsed.textContent, content.textContent)
    })
  })

  test('a colour with a double quote in it stays inside the style attribute', escaped, () => {
    afterUpdate({ placeholder: { k: 's' }, props: { colors: { string: 'red" title="x' } } }, (content) => {
      assertOnlyTokens(content)
      assert.equal(content.querySelectorAll('[title]').length, 0)
    })
  })

  test('a colour with a tag in it adds no element', escaped, () => {
    afterUpdate({ placeholder: { k: 's' }, props: { colors: { string: 'red"><i>out</i><i title="' } } }, (content) => {
      assertOnlyTokens(content)
    })
  })

  test('a colour may still carry a declaration or a variable', () => {
    afterUpdate(
      { placeholder: { k: 's' }, props: { colors: { keys: 'red;font-weight:bold', string: 'var(--string, #0f0)' } } },
      (content) => {
        assertOnlyTokens(content)
        const key = content.querySelector('span[type="key"]')
        assert.equal(key.style.color, 'red')
        assert.equal(key.style.fontWeight, 'bold')
        assert.equal(content.querySelector('span[type="string"]').getAttribute('style'), 'color:var(--string, #0f0)')
      }
    )
  })

  describe('the published files', () => {
    /** Every .js file of the package with its text. */
    const scripts = (folder = packageRoot) =>
      fs.readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
        const full = path.join(folder, entry.name)
        if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : scripts(full)
        return entry.name.endsWith('.js')
          ? [{ file: path.relative(packageRoot, full).split(path.sep).join('/'), text: fs.readFileSync(full, 'utf8') }]
          : []
      })
    const files = scripts()
    const components = ['es/index.js', 'index.js']

    test('markup reaches the page in one place of each build', () => {
      const handing = files.filter(({ text }) => text.includes('dangerouslySetInnerHTML'))
      assert.deepEqual(handing.map(({ file }) => file).sort(), components)
      for (const { text } of handing) assert.equal(text.split('dangerouslySetInnerHTML').length - 1, 1)
    })

    test('nothing else writes HTML', () => {
      const writers = /\b(innerHTML|outerHTML|insertAdjacentHTML|createContextualFragment|insertHTML|DOMParser|srcdoc)\b|document\.write/
      assert.deepEqual(
        files.filter(({ text }) => writers.test(text)).map(({ file }) => file),
        []
      )
    })

    test('the only elements the markup is made of are span and br', escaped, () => {
      for (const { file, text } of files.filter(({ file }) => components.includes(file))) {
        const opened = [...new Set(Array.from(text.matchAll(/<([a-zA-Z][a-zA-Z0-9]*)/g), (match) => match[1]))].sort()
        assert.deepEqual(opened, ['br', 'span'], file)
      }
    })
  })
})
