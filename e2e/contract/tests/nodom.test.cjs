/*
 * Contract, sections 6 and 8: what the package does where there is no DOM at all, on a server
 * and under react-test-renderer. This file never installs one.
 */
'use strict'

const assert = require('node:assert/strict')
const { describe, test } = require('node:test')

const { consumer, knownDefect, liveIntervals, load, sleep } = require('../lib/harness.cjs')

const React = consumer('react')
const JSONInput = load().default
const english = load('/locale/en').default

const editor = () => React.createElement(JSONInput, { locale: english, id: 'served', placeholder: { a: 1 } })

describe('on a server', () => {
  test('there is no window and no document', () => {
    assert.equal(typeof window, 'undefined')
    assert.equal(typeof document, 'undefined')
  })

  test('renderToString gives the frame with an empty content element', () => {
    const before = new Set(liveIntervals)
    const markup = consumer('react-dom/server').renderToString(editor())
    for (const handle of Array.from(liveIntervals)) if (!before.has(handle)) clearInterval(handle)

    // Read with a parser, and without making its window the global one.
    const { JSDOM } = consumer('jsdom')
    const page = new JSDOM(markup).window.document
    for (const name of ['outer-box', 'container', 'warning-box', 'body', 'labels']) {
      const element = page.querySelector(`[name="${name}"]`)
      assert.ok(element, `an element named ${name}`)
      assert.equal(element.id, `served-${name}`)
    }
    const content = page.getElementById('served')
    assert.equal(content.getAttribute('contenteditable'), 'true')
    assert.equal(content.innerHTML, '')
  })

  test('a render leaves no interval running', { expectFailure: knownDefect('server-render-leaves-interval') }, () => {
    const before = new Set(liveIntervals)
    try {
      consumer('react-dom/server').renderToString(editor())
      assert.equal(liveIntervals.size, before.size)
    } finally {
      for (const handle of Array.from(liveIntervals)) if (!before.has(handle)) clearInterval(handle)
    }
  })
})

describe('under react-test-renderer', () => {
  test('the content element is given its markup as dangerouslySetInnerHTML, which is what a snapshot records', async () => {
    const TestRenderer = consumer('react-test-renderer')
    // No act: a production build of React has none. The renderer of React 19 renders after
    // the call returns, hence the wait.
    const renderer = TestRenderer.create(editor())
    await sleep(50)
    try {
      const content = renderer.root.findAll((node) => node.type === 'span' && node.props.contentEditable)[0]
      assert.ok(content, 'the editable element')
      assert.equal(content.props.id, 'served')
      assert.equal(content.children.length, 0)

      const markup = content.props.dangerouslySetInnerHTML.__html
      assert.equal(typeof markup, 'string')
      assert.match(markup, /^<span type="symbol" value="\{" depth="1"/)
      assert.match(markup, /<span type="key" value="a" depth="1"/)
      assert.equal(markup, renderer.getInstance().state.markupText)

      const snapshot = JSON.stringify(renderer.toJSON())
      assert.ok(snapshot.includes(JSON.stringify(markup).slice(1, -1)), 'the snapshot holds the markup')
    } finally {
      renderer.unmount()
      await sleep(50)
    }
  })
})
