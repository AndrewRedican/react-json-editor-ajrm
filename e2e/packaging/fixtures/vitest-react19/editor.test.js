// A consumer's own test of a page that holds the editor, as an ES module, with the paths the
// README gives.
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, test, vi } from 'vitest'
import JSONInput from 'react-json-editor-ajrm'
import locale from 'react-json-editor-ajrm/locale/en'

globalThis.IS_REACT_ACT_ENVIRONMENT = true

test('the editor mounts, and fake timers drive the wait after a key', () => {
  vi.useFakeTimers()
  const changes = []
  const host = document.body.appendChild(document.createElement('div'))
  const root = createRoot(host)
  act(() => root.render(React.createElement(JSONInput, { id: 'editor', placeholder: { a: 1 }, locale, onChange: (values) => changes.push(values) })))

  const content = document.getElementById('editor')
  expect(content.querySelector('span[type="key"]').textContent).toBe('a')

  content.textContent = '{ "a": 2 }'
  act(() => {
    content.dispatchEvent(new KeyboardEvent('keypress', { bubbles: true, cancelable: true, key: '2', charCode: 50 }))
  })
  act(() => {
    vi.advanceTimersByTime(800)
  })
  expect(changes).toHaveLength(0)
  act(() => {
    vi.advanceTimersByTime(400)
  })
  expect(changes).toHaveLength(1)
  expect(changes[0].jsObject).toEqual({ a: 2 })

  act(() => root.unmount())
})
