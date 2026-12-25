/*
 * Contract, section 5: the elements the component renders, which consumers style and drive
 * from end-to-end tests.
 */
'use strict'

const assert = require('node:assert/strict')
const { describe, test } = require('node:test')

const harness = require('../lib/harness.cjs')
const { mountEditor } = harness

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
