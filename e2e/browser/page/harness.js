/*
 * The page of the browser suite, as it runs in the browser.
 *
 * lib/build.cjs bundles this file with one React and with the package under test, resolved the
 * way a consumer's bundler resolves them. A test opens the page and drives it through
 * `window.harness`: it mounts the editor as an application would, and it remembers what the
 * editor reported. Nothing here reaches into the package; it sees what a consumer's page sees.
 */

/** The properties the server-rendered page was rendered with; hydration must use the same. */
import hydrationProps from './hydration.json'

/**
 * Put `window.harness` in place.
 *
 * @param {object} libraries React, ReactDOM, `react-dom/client` where this React has it, the
 *   component, the English locale, and the versions of React and of the package.
 */
export function start({ React, ReactDOM, ReactDOMClient, JSONInput, locale, versions }) {
  const h = React.createElement

  // The interval the component polls on is the only one on the page. Each of its runs is
  // timed, so that a measurement can tell the wait from the work.
  const intervalRuns = []
  const startInterval = window.setInterval.bind(window)
  window.setInterval = (callback, delay, ...rest) =>
    startInterval(
      (...args) => {
        const started = performance.now()
        try {
          return callback(...args)
        } finally {
          const ended = performance.now()
          if (ended - started >= 1) intervalRuns.push({ started, ended })
        }
      },
      delay,
      ...rest
    )

  /** Resolve, with the time, once the next frame has been produced. */
  const afterNextPaint = () =>
    new Promise((resolve) => {
      requestAnimationFrame(() => {
        const channel = new MessageChannel()
        channel.port1.onmessage = () => resolve(performance.now())
        channel.port2.postMessage(null)
      })
    })

  const harness = {
    versions,
    /** The ways this React can mount a tree. */
    roots: ReactDOMClient ? (typeof ReactDOM.render === 'function' ? ['legacy', 'concurrent'] : ['concurrent']) : ['legacy'],
    /** Every value the editor passed to `onChange`, oldest first. */
    changes: [],
    /** Every value the editor passed to `onBlur`, oldest first. */
    blurs: [],
    /** Each run of the component's interval that took a millisecond or more. */
    intervalRuns,
    /** The time of each key press and of the frame that followed it. */
    keys: [],
    /** What the last paste into the clipboard reader carried. */
    pasted: null,
    instance: null,
    popup: null,
    mounted: null,
    afterNextPaint,
  }
  window.harness = harness

  /** The element the user types into, wherever it was rendered. */
  const content = () => (harness.instance ? harness.instance.refContent : null)
  harness.content = content

  /** What an element holds, node by node: how a browser left it after an edit. */
  const describeNodes = (element) =>
    Array.from(element.childNodes).map((node) => {
      if (node.nodeType === Node.TEXT_NODE) return { node: '#text', text: node.nodeValue }
      const described = { node: node.nodeName.toLowerCase(), text: node.textContent }
      const type = node.getAttribute && node.getAttribute('type')
      if (type !== null && type !== undefined) described.type = type
      if (node.childElementCount > 0) described.children = describeNodes(node)
      return described
    })
  harness.nodes = () => (content() ? describeNodes(content()) : null)

  /** The text before the caret, and how much of it there is. Null when the caret is elsewhere. */
  harness.caret = () => {
    const element = content()
    if (!element) return null
    const view = element.ownerDocument.defaultView
    const selection = view.getSelection()
    if (!selection || selection.rangeCount === 0 || !element.contains(selection.focusNode)) return null
    const range = element.ownerDocument.createRange()
    range.selectNodeContents(element)
    range.setEnd(selection.focusNode, selection.focusOffset)
    const before = range.toString()
    return { offset: before.length, before, collapsed: selection.isCollapsed, selected: selection.toString() }
  }

  /**
   * Focus the editor and put the caret just after the first occurrence of `text`, or just
   * before it. The keys that follow are real ones.
   */
  harness.placeCaret = (text, side = 'after') => {
    const element = content()
    const walker = element.ownerDocument.createTreeWalker(element, NodeFilter.SHOW_TEXT)
    const nodes = []
    for (let node = walker.nextNode(); node; node = walker.nextNode()) nodes.push(node)
    // The text may run over several tokens, so it is looked for in the text of them all.
    const index = nodes
      .map((node) => node.nodeValue)
      .join('')
      .indexOf(text)
    if (index === -1) return false
    let remaining = side === 'after' ? index + text.length : index
    for (const node of nodes) {
      if (remaining <= node.nodeValue.length) {
        element.focus()
        element.ownerDocument.defaultView.getSelection().collapse(node, remaining)
        return true
      }
      remaining -= node.nodeValue.length
    }
    return false
  }

  /** The state of the instance, as `ref.current.state` gives it to a consumer. */
  harness.state = () => {
    if (!harness.instance) return null
    const { plainText, markupText, json, jsObject, lines, error } = harness.instance.state
    return { plainText, markupText, json, jsObject, lines, error }
  }

  const record = (list, light) => (value) => {
    const entry = { at: performance.now(), painted: null, lines: value.lines, error: value.error }
    afterNextPaint().then((time) => {
      entry.painted = time
    })
    if (light) {
      // A large document is not kept once per report: its sizes are what a measurement reads.
      entry.plainTextLength = value.plainText === undefined ? null : value.plainText.length
      entry.markupTextLength = value.markupText === undefined ? null : value.markupText.length
      entry.parsed = value.jsObject !== undefined
    } else {
      entry.plainText = value.plainText
      entry.markupText = value.markupText
      entry.json = value.json
      entry.jsObject = value.jsObject
      // The nodes as the browser left them, before React renders the editor's own markup.
      entry.nodes = harness.nodes()
    }
    list.push(entry)
  }

  const editor = (props, { light, controlled }) => {
    const remember = record(harness.changes, light)
    return h(JSONInput, {
      id: 'editor',
      locale,
      ...props,
      onChange: (value) => {
        remember(value)
        // A controlled editor: the application keeps the value and hands it back.
        // Handed back at once, or 'later': after the editor has rendered what it reported.
        if (controlled && value.jsObject !== undefined) {
          const handBack = () => harness.render({ ...props, placeholder: value.jsObject })
          if (controlled === 'later') setTimeout(handBack, 50)
          else handBack()
        }
      },
      onBlur: record(harness.blurs, light),
      ref: (instance) => {
        if (instance) harness.instance = instance
      },
    })
  }

  const wrap = (element, { strict, portal }) => {
    let wrapped = element
    if (portal) wrapped = ReactDOM.createPortal(wrapped, harness.popup.document.body)
    if (strict) wrapped = h(React.StrictMode, null, wrapped)
    return wrapped
  }

  /**
   * Mount the editor in the page.
   *
   * @param {object} [options]
   * @param {object} [options.props] Properties of the component, beside the English locale.
   * @param {'legacy' | 'concurrent'} [options.root] `ReactDOM.render` or `createRoot`.
   * @param {boolean} [options.strict] Inside `StrictMode`.
   * @param {boolean} [options.portal] Through a portal into the window `openWindow` opened.
   * @param {boolean} [options.light] Remember the size of each reported value, not the value.
   * @param {boolean | 'later'} [options.controlled] Pass each reported value back as `placeholder`: at once, or 'later'.
   */
  harness.mount = ({
    props = {},
    root = harness.roots[harness.roots.length - 1],
    strict = false,
    portal = false,
    light = false,
    controlled = false,
  } = {}) => {
    const host = document.getElementById('app')
    const element = (next) => wrap(editor(next, { light, controlled }), { strict, portal })
    if (root === 'legacy') {
      ReactDOM.render(element(props), host)
      harness.mounted = {
        render: (next) => ReactDOM.render(element(next), host),
        unmount: () => ReactDOM.unmountComponentAtNode(host),
      }
    } else {
      const reactRoot = ReactDOMClient.createRoot(host)
      ReactDOM.flushSync(() => reactRoot.render(element(props)))
      harness.mounted = {
        render: (next) => reactRoot.render(element(next)),
        unmount: () => reactRoot.unmount(),
      }
    }
  }

  /** Render the parent again with these properties, as an application's own update does. */
  harness.render = (props = {}) => harness.mounted.render(props)

  harness.unmount = () => harness.mounted.unmount()

  /** Attach React to the markup the server sent with the page. */
  harness.hydrate = ({ root = harness.roots[harness.roots.length - 1] } = {}) => {
    const host = document.getElementById('app')
    const element = editor(hydrationProps, {})
    if (root === 'legacy') ReactDOM.hydrate(element, host)
    else ReactDOMClient.hydrateRoot(host, element)
  }

  // A second window for the portal. Browsers open one only from a user's own action, so the
  // page has a button for it.
  document.getElementById('open-window').addEventListener('click', () => {
    harness.popup = window.open('', 'portal', 'popup,width=640,height=760')
  })

  // The clipboard is written and read through the browser's own copy and paste, driven by
  // real key presses, so that what reaches the editor has passed through the browser.
  let nextCopy = null
  /** Decide what the next copy on this page puts on the clipboard, flavour by flavour. */
  harness.armCopy = (flavours) => {
    nextCopy = flavours
  }
  document.addEventListener('copy', (event) => {
    if (!nextCopy) return
    for (const [flavour, value] of Object.entries(nextCopy)) event.clipboardData.setData(flavour, value)
    nextCopy = null
    event.preventDefault()
  })
  document.getElementById('clipboard').addEventListener('paste', (event) => {
    const flavours = {}
    for (const flavour of event.clipboardData.types) flavours[flavour] = event.clipboardData.getData(flavour)
    harness.pasted = flavours
    event.preventDefault()
  })

  // From a key going down to the frame that shows its effect.
  window.addEventListener(
    'keydown',
    (event) => {
      const entry = { key: event.key, down: performance.now(), painted: null }
      harness.keys.push(entry)
      afterNextPaint().then((time) => {
        entry.painted = time
      })
    },
    true
  )
}
