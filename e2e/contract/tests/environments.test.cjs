/*
 * Contract, section 8: the places a consumer mounts the editor. StrictMode, a Suspense
 * boundary, and markup that came from the server.
 *
 * What a warning about `autoCapitalize` during hydration (issue 196) looks like depends on the
 * browser; jsdom does not show it, so it is not checked here.
 */
'use strict'

const assert = require('node:assert/strict')
const { describe, test } = require('node:test')

const harness = require('../lib/harness.cjs')
const {
  consumer,
  flush,
  keyPress,
  knownDefect,
  liveIntervals,
  load,
  mode,
  mount,
  mountEditor,
  printed,
  reactMajor,
  roots,
  setText,
  sleep,
} = harness

harness.installDom()

const React = consumer('react')
const ReactDOM = consumer('react-dom')
const JSONInput = load().default
const english = load('/locale/en').default

const strict = (element) => React.createElement(React.StrictMode, null, element)

// React 16.2, the oldest the manifest admits, has neither.
const withoutStrictMode = React.StrictMode ? false : 'this React has no StrictMode'
const withoutSuspense = React.Suspense ? false : 'this React has no Suspense'

/** Stop the intervals that were started since `before` was taken, so that a leak ends with its test. */
function stopIntervalsSince(before) {
  for (const handle of Array.from(liveIntervals)) if (!before.has(handle)) clearInterval(handle)
}

/**
 * Make one edit and let the wait pass. The test must have put the mock clock in place before
 * the editor was mounted, so that the editor's own timer runs on it.
 *
 * @returns {number} How many times `onChange` was called for the edit.
 */
function editAndWait(context, content, changes) {
  const before = changes.length
  setText(content, '{ a: 2 }')
  keyPress(content, '2')
  context.mock.timers.tick(1100)
  return changes.length - before
}

describe('mounted and unmounted', () => {
  for (const root of roots) {
    test(`no interval is left after unmounting (${root} root)`, () => {
      const before = new Set(liveIntervals)
      const editor = mountEditor({ placeholder: { a: 1 } }, { root })
      editor.unmount()
      assert.equal(liveIntervals.size, before.size)
    })
  }
})

describe('under StrictMode', () => {
  for (const root of roots) {
    const stops = knownDefect('strict-mode-stops-updates', root === 'concurrent' && mode === 'development')

    test(`an edit still reaches onChange (${root} root)`, { expectFailure: stops, skip: withoutStrictMode }, (context) => {
      context.mock.timers.enable({ apis: ['setInterval', 'Date'] })
      const changes = []
      const editor = mountEditor({ placeholder: { a: 1 }, onChange: (values) => changes.push(values) }, { root, wrap: strict })
      try {
        assert.equal(editAndWait(context, editor.content, changes), 1)
        assert.deepEqual(changes[0].jsObject, { a: 2 })
      } finally {
        editor.unmount()
      }
    })

    test(
      `no interval is left after unmounting (${root} root)`,
      { expectFailure: knownDefect('strict-mode-leaves-interval', mode === 'development'), skip: withoutStrictMode },
      () => {
        const before = new Set(liveIntervals)
        try {
          const editor = mountEditor({ placeholder: { a: 1 } }, { root, wrap: strict })
          editor.unmount()
          assert.equal(liveIntervals.size, before.size)
        } finally {
          stopIntervalsSince(before)
        }
      }
    )
  }
})

describe('inside a Suspense boundary', () => {
  for (const root of roots) {
    const stops = knownDefect('suspense-stops-updates', root === 'concurrent')

    test(
      `an edit still reaches onChange after a sibling suspended and resumed (${root} root)`,
      { expectFailure: stops, skip: withoutSuspense },
      async (context) => {
        context.mock.timers.enable({ apis: ['setInterval', 'Date'] })
        const changes = []
        let waiting = null
        let release = null
        let suspend = null

        function Sibling({ suspended }) {
          if (suspended) throw waiting
          return React.createElement('i', null, 'sibling')
        }
        function App() {
          const [suspended, setSuspended] = React.useState(false)
          suspend = setSuspended
          return React.createElement(
            React.Suspense,
            { fallback: React.createElement('b', null, 'loading') },
            React.createElement(JSONInput, { locale: english, placeholder: { a: 1 }, onChange: (values) => changes.push(values) }),
            React.createElement(Sibling, { suspended })
          )
        }

        const mounted = mount(React.createElement(App), { root })
        try {
          const content = () => mounted.host.querySelector('[contenteditable]')
          assert.equal(editAndWait(context, content(), changes), 1, 'before anything suspends')

          waiting = new Promise((resolve) => {
            release = resolve
          })
          flush(() => suspend(true))
          await sleep(50)
          assert.ok(mounted.host.querySelector('b'), 'the fallback is shown')

          flush(() => suspend(false))
          release()
          await sleep(50)
          assert.ok(mounted.host.querySelector('i'), 'the sibling is back')

          assert.equal(editAndWait(context, content(), changes), 1, 'after the sibling resumed')
        } finally {
          mounted.unmount()
        }
      }
    )
  }
})

describe('markup rendered on the server', () => {
  const ways = reactMajor >= 19 ? ['hydrateRoot'] : reactMajor === 18 ? ['hydrate', 'hydrateRoot'] : ['hydrate']
  const mismatch = /did not match|didn't match|Expected server HTML|Extra attributes from the server|Hydration failed/
  const reported = []

  /** Render on the server, put the markup in the document and hydrate it. */
  function hydrate(way, props) {
    const element = () => React.createElement(JSONInput, { locale: english, id: 'served', placeholder: { a: 1 }, ...props })
    const before = new Set(liveIntervals)
    const markup = consumer('react-dom/server').renderToString(element())
    stopIntervalsSince(before)

    const host = document.createElement('div')
    document.body.appendChild(host)
    host.innerHTML = markup
    const printedBefore = printed.length
    let unmount
    if (way === 'hydrate') {
      ReactDOM.hydrate(element(), host)
      unmount = () => ReactDOM.unmountComponentAtNode(host)
    } else {
      let reactRoot
      ReactDOM.flushSync(() => {
        reactRoot = consumer('react-dom/client').hydrateRoot(host, element())
      })
      unmount = () => ReactDOM.flushSync(() => reactRoot.unmount())
    }
    // React reports a mismatch once in the life of a process, so every hydration in this
    // file adds to one list and the last test reads it.
    reported.push(
      ...printed
        .slice(printedBefore)
        .filter((entry) => mismatch.test(entry.text))
        .map((entry) => entry.text)
    )
    return {
      host,
      unmount: () => {
        unmount()
        host.remove()
      },
    }
  }

  for (const way of ways) {
    test(`after ${way} the tokens are in the DOM and an edit reaches onChange`, (context) => {
      context.mock.timers.enable({ apis: ['setInterval', 'Date'] })
      const changes = []
      const hydrated = hydrate(way, { onChange: (values) => changes.push(values) })
      try {
        assert.deepEqual(
          Array.from(hydrated.host.querySelectorAll('#served > span[type]')).map((span) => span.textContent),
          ['{', 'a', ':', '1', '}']
        )
        assert.equal(editAndWait(context, hydrated.host.querySelector('[contenteditable]'), changes), 1)
        assert.deepEqual(changes[0].jsObject, { a: 2 })
      } finally {
        hydrated.unmount()
      }
    })
  }

  test(
    'hydration reports no mismatch with the server markup',
    { expectFailure: knownDefect('hydration-style-mismatch', reactMajor === 18 && mode === 'development') },
    () => {
      for (const way of ways) hydrate(way).unmount()
      assert.deepEqual(reported, [])
    }
  )
})
