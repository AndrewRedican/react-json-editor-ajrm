// A consumer's own test of a page that holds the editor, as CommonJS, with the paths the
// README gives.
const React = require('react')
const { createRoot } = require('react-dom/client')
const JSONInput = require('react-json-editor-ajrm').default
const locale = require('react-json-editor-ajrm/locale/en').default

globalThis.IS_REACT_ACT_ENVIRONMENT = true

test('the editor mounts, and fake timers drive the wait after a key', () => {
  jest.useFakeTimers()
  const changes = []
  const host = document.body.appendChild(document.createElement('div'))
  const root = createRoot(host)
  React.act(() => root.render(React.createElement(JSONInput, { id: 'editor', placeholder: { a: 1 }, locale, onChange: (values) => changes.push(values) })))

  const content = document.getElementById('editor')
  expect(content.querySelector('span[type="key"]').textContent).toBe('a')

  content.textContent = '{ "a": 2 }'
  React.act(() => {
    content.dispatchEvent(new KeyboardEvent('keypress', { bubbles: true, cancelable: true, key: '2', charCode: 50 }))
  })
  React.act(() => {
    jest.advanceTimersByTime(800)
  })
  expect(changes).toHaveLength(0)
  React.act(() => {
    jest.advanceTimersByTime(400)
  })
  expect(changes).toHaveLength(1)
  expect(changes[0].jsObject).toEqual({ a: 2 })

  React.act(() => root.unmount())
})
