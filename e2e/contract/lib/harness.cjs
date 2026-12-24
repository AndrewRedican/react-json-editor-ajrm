/*
 * What every contract test starts from: the environment the runner prepared, the package under
 * test resolved the way a consumer resolves it, and helpers that mount the component.
 *
 * Nothing here imports from src/. The package is whatever run.cjs installed into the
 * environment: a published version or a packed candidate.
 */
'use strict'

const fs = require('node:fs')
const path = require('node:path')
const { createRequire } = require('node:module')

const defects = require('./defects.cjs')

const environment = process.env.CONTRACT_ENV
if (!environment) throw new Error('The contract suite is started by e2e/contract/run.cjs, which prepares its environment.')

/** `require` as the consumer project would call it. */
const consumer = createRequire(path.join(environment, 'package.json'))

const packageName = 'react-json-editor-ajrm'
const packageRoot = path.join(environment, 'node_modules', packageName)
const manifest = JSON.parse(fs.readFileSync(path.join(packageRoot, 'package.json'), 'utf8'))

/** What is under test: a version from the registry, or a tarball packed from this repository. */
const target = { kind: process.env.CONTRACT_KIND === 'candidate' ? 'candidate' : 'published', version: manifest.version }

const mode = process.env.NODE_ENV === 'production' ? 'production' : 'development'
const reactVersion = JSON.parse(fs.readFileSync(path.join(environment, 'node_modules', 'react', 'package.json'), 'utf8')).version
const reactMajor = Number(reactVersion.split('.')[0])

/** The ways this React can mount a tree. The last one is what a new application would use. */
const roots = reactMajor >= 19 ? ['concurrent'] : reactMajor === 18 ? ['legacy', 'concurrent'] : ['legacy']
const defaultRoot = roots[roots.length - 1]

const releaseOf = (version) => version.split('-')[0].split('.').map(Number)
const isBefore = (version, other) => {
  const [a, b] = [releaseOf(version), releaseOf(other)]
  for (let index = 0; index < 3; index += 1) if (a[index] !== b[index]) return a[index] < b[index]
  return false
}

/**
 * The `expectFailure` value for a test that demonstrates a known defect.
 *
 * While the defect is in the package under test, the test is expected to fail, and passes for
 * that reason. Once it is fixed the test must pass as written; a defect that has gone while
 * the registry still lists it as open fails the run, so the fix and its entry change together.
 *
 * @param {string} id A key of lib/defects.cjs.
 * @param {boolean} [applies] False where the defect does not show, for example on another React.
 * @returns {string | false} The reason to expect a failure, or false to expect a pass.
 */
function knownDefect(id, applies = true) {
  const defect = defects[id]
  if (!defect) throw new Error(`No defect "${id}" in lib/defects.cjs`)
  if (!applies) return false
  const present = defect.fixedIn === null || (target.kind === 'published' && isBefore(target.version, defect.fixedIn))
  if (!present) return false
  const issues = defect.issues.length > 0 ? ` (${defect.issues.map((number) => `#${number}`).join(', ')})` : ''
  return `known defect ${id}${issues}`
}

// Every interval the code under test starts or clears, so that a test can tell whether the
// component's own timer is running. An interval that is never cleared must not keep the test
// process alive, so each one is detached from the event loop; it still fires while a test waits.
const liveIntervals = new Set()
const startInterval = globalThis.setInterval
const stopInterval = globalThis.clearInterval
globalThis.setInterval = (...args) => {
  const handle = startInterval(...args)
  if (handle && typeof handle.unref === 'function') handle.unref()
  liveIntervals.add(handle)
  return handle
}
globalThis.clearInterval = (handle) => {
  liveIntervals.delete(handle)
  return stopInterval(handle)
}

// What the code under test printed. Tests read it when printing is the thing they check;
// otherwise it stays out of the report.
const printed = []
for (const level of ['error', 'warn', 'log']) {
  console[level] = (...args) => {
    printed.push({ level, text: args.map(String).join(' ') })
  }
}

const sleep = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds))

let dom = null

/**
 * Put a jsdom window in place of the browser's, as a consumer's test runner does. Call it
 * before React is loaded: react-dom decides whether it has a DOM when it is first required.
 */
function installDom() {
  if (dom) return dom
  const { JSDOM } = consumer('jsdom')
  dom = new JSDOM('<!DOCTYPE html><html><body></body></html>', { pretendToBeVisual: true })
  const define = (name, value) => Object.defineProperty(globalThis, name, { value, configurable: true, writable: true })
  define('window', dom.window)
  for (const name of ['document', 'navigator', 'Node', 'HTMLElement']) define(name, dom.window[name])
  define('IS_REACT_ACT_ENVIRONMENT', false)
  // jsdom has no MessageChannel, so a consumer's jsdom test environment has none either. Node's
  // own is hidden: React 16 and 17 would schedule through it, and an open channel keeps a Node
  // process alive after its tests have finished.
  define('MessageChannel', undefined)
  return dom
}

/** Load a path of the package under test with `require`, as a CommonJS consumer does. */
const load = (subpath = '') => consumer(packageName + subpath)

/**
 * Mount an element in a new host under `document.body`, synchronously.
 *
 * @param {object} element A React element.
 * @param {{ root?: 'legacy' | 'concurrent' }} [options] `legacy` is `ReactDOM.render`;
 *   `concurrent` is `createRoot`, flushed with `flushSync`.
 * @returns {{ host: Element, rerender: (element: object) => void, unmount: () => void }}
 */
function mount(element, { root = defaultRoot } = {}) {
  const ReactDOM = consumer('react-dom')
  const host = document.createElement('div')
  document.body.appendChild(host)
  if (root === 'legacy') {
    ReactDOM.render(element, host)
    return {
      host,
      rerender: (next) => ReactDOM.render(next, host),
      unmount: () => {
        ReactDOM.unmountComponentAtNode(host)
        host.remove()
      },
    }
  }
  const { createRoot } = consumer('react-dom/client')
  const reactRoot = createRoot(host)
  ReactDOM.flushSync(() => reactRoot.render(element))
  return {
    host,
    rerender: (next) => ReactDOM.flushSync(() => reactRoot.render(next)),
    unmount: () => {
      ReactDOM.flushSync(() => reactRoot.unmount())
      host.remove()
    },
  }
}

/**
 * Mount the editor with the English locale and keep hold of its instance.
 *
 * @param {object} [props] Properties for the component. Pass `locale: undefined` to omit it.
 * @param {{ root?: 'legacy' | 'concurrent', wrap?: (element: object) => object }} [options]
 *   `wrap` puts the editor inside another element, such as `StrictMode`.
 * @returns An object with the host, the instance, the editable element and the usual controls.
 */
function mountEditor(props = {}, { root = defaultRoot, wrap = (element) => element } = {}) {
  const React = consumer('react')
  const JSONInput = load().default
  const english = load('/locale/en').default
  let instance = null
  const element = (next) =>
    wrap(
      React.createElement(JSONInput, {
        locale: english,
        ...next,
        ref: (value) => {
          if (value) instance = value
        },
      }),
    )
  const mounted = mount(element(props), { root })
  return {
    host: mounted.host,
    get instance() {
      return instance
    },
    /** The editable element: the one that carries the `id` property as its id. */
    get content() {
      return mounted.host.querySelector('[contenteditable]')
    },
    find: (selector) => mounted.host.querySelector(selector),
    findAll: (selector) => Array.from(mounted.host.querySelectorAll(selector)),
    rerender: (next) => mounted.rerender(element(next)),
    unmount: mounted.unmount,
  }
}

/** Run `work` and have React apply every update it caused before returning. */
function flush(work) {
  let result
  consumer('react-dom').flushSync(() => {
    result = work()
  })
  return result
}

/**
 * An error boundary that remembers what it caught, for errors thrown from a lifecycle method.
 *
 * @returns {{ wrap: (element: object) => object, caught: unknown[] }} `wrap` for `mountEditor`.
 */
function errorBoundary() {
  const React = consumer('react')
  const caught = []
  class Boundary extends React.Component {
    constructor(props) {
      super(props)
      this.state = { failed: false }
    }
    static getDerivedStateFromError() {
      return { failed: true }
    }
    componentDidCatch(error) {
      caught.push(error)
    }
    render() {
      return this.state.failed ? null : this.props.children
    }
  }
  return { wrap: (element) => React.createElement(Boundary, null, element), caught }
}

/**
 * Send a `keydown` to an element, as a key press starts.
 *
 * @returns {Event} The event, so that a test can read `defaultPrevented`.
 */
function keyDown(element, init) {
  const event = new window.KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init })
  element.dispatchEvent(event)
  return event
}

/**
 * Send the `keypress` of one character to an element. The text itself is not inserted: jsdom
 * does not edit, so a test changes the content with `setText` first.
 */
function keyPress(element, character) {
  const code = character.charCodeAt(0)
  const event = new window.KeyboardEvent('keypress', { bubbles: true, cancelable: true, key: character, charCode: code, keyCode: code })
  element.dispatchEvent(event)
  return event
}

/**
 * Send a `paste` carrying plain text to an element.
 *
 * @returns {Event} The event, so that a test can read `defaultPrevented`.
 */
function paste(element, text) {
  const event = new window.Event('paste', { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'clipboardData', { value: { getData: (type) => (type === 'text/plain' ? text : '') } })
  element.dispatchEvent(event)
  return event
}

/**
 * jsdom has no `document.execCommand`, which the component calls for Tab and paste. Put a
 * recorder in its place for the length of one test.
 *
 * @param {object} context The test context, whose `after` hook takes the recorder away again.
 * @returns {unknown[][]} The arguments of each call, in order.
 */
function recordExecCommand(context) {
  const calls = []
  document.execCommand = (...args) => {
    calls.push(args)
    return true
  }
  context.after(() => {
    delete document.execCommand
  })
  return calls
}

/** Replace what the editable element holds with one text node, as a user's edit leaves it. */
function setText(content, text) {
  content.innerHTML = ''
  content.appendChild(document.createTextNode(text))
}

/** The displayed text with the non-breaking spaces of the indentation made ordinary. */
const plain = (text) => text.replace(/\u00a0/g, ' ')

module.exports = {
  consumer,
  defaultRoot,
  environment,
  errorBoundary,
  flush,
  installDom,
  keyDown,
  keyPress,
  knownDefect,
  liveIntervals,
  load,
  manifest,
  mode,
  mount,
  mountEditor,
  packageName,
  packageRoot,
  paste,
  plain,
  printed,
  reactMajor,
  reactVersion,
  recordExecCommand,
  roots,
  setText,
  sleep,
  target,
}
