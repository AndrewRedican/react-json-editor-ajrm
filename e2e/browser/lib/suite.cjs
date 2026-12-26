/*
 * What every browser test starts from: Playwright's `test` with the editor's page behind it.
 *
 *   editor   opens the page built for this project's React, mounts the component the way this
 *            project's root does, and reads what the page remembered
 *   defect   marks the rest of a test as a demonstration of a known defect
 *
 * A project is one browser with one React and one way of mounting; playwright.config.cjs
 * makes one for each combination that exists.
 */
'use strict'

const base = require('@playwright/test')

const defects = require('./defects.cjs')
const { target } = require('./built.cjs')

/** The wait the tests give the editor between the last key and its update, in milliseconds. */
const wait = 300

/**
 * The wait for a test that presses several keys and needs them all to reach one update. On
 * a slow machine two keys can be further apart than the short wait, and the update comes
 * between them.
 */
const patient = 1500

/** Long enough for an update to have happened if one was coming: the wait, a poll, a margin. */
const quiet = wait + 600

const releaseOf = (version) => version.split('-')[0].split('.').map(Number)
const isBefore = (version, other) => {
  const [a, b] = [releaseOf(version), releaseOf(other)]
  for (let index = 0; index < 3; index += 1) if (a[index] !== b[index]) return a[index] < b[index]
  return false
}

/** Whether a defect of lib/defects.cjs is in the package under test. */
function isPresent(id) {
  const defect = defects[id]
  if (!defect) throw new Error(`No defect "${id}" in lib/defects.cjs`)
  return defect.fixedIn === null || (target.kind === 'published' && isBefore(target.version, defect.fixedIn))
}

class Editor {
  constructor(page, { react, root }) {
    this.page = page
    this.react = react
    this.root = root
    /** The message of every error the page threw and nothing caught. */
    this.errors = []
    /** Everything the page printed, as `{ type, text }`. */
    this.messages = []
    this.watch(page)
  }

  watch(page) {
    page.on('pageerror', (error) => this.errors.push(error.message))
    // React 19 in development marks its work with `console.timeStamp`; that is not a message.
    page.on('console', (message) => {
      if (message.type() !== 'timeStamp') this.messages.push({ type: message.type(), text: message.text() })
    })
  }

  /**
   * Load the page.
   *
   * @param {object} [options]
   * @param {'development' | 'production'} [options.mode] Which build of React.
   * @param {'index.html' | 'hydrate.html'} [options.file] The empty page, or the one a server rendered.
   * @param {'styles' | 'trusted-types' | 'both'} [options.policy] See lib/server.cjs.
   */
  async open({ mode = 'production', file = 'index.html', policy } = {}) {
    await this.page.goto(`react${this.react}-${mode}/${file}${policy ? `?policy=${policy}` : ''}`)
  }

  /**
   * Load the page and mount the editor with these properties, on this project's root.
   *
   * @param {object} [props] Properties of the component; the wait is short unless given.
   * @param {object} [options] `open`'s options, and `strict`, `portal`, `light`, `controlled`
   *   of the page's `mount`.
   */
  async mount(props = {}, { mode, file, policy, ...options } = {}) {
    await this.open({ mode, file, policy })
    await this.start(props, options)
  }

  /** Mount the editor in the page that is open. `mount` is `open` and then this. */
  async start(props = {}, options = {}) {
    await this.page.evaluate((mounting) => window.harness.mount(mounting), {
      props: { waitAfterKeyPress: wait, ...props },
      root: this.root,
      ...options,
    })
  }

  /** Open the second window, for an editor rendered there through a portal, and return its page. */
  async openWindow() {
    const [popup] = await Promise.all([this.page.waitForEvent('popup'), this.page.click('#open-window')])
    this.watch(popup)
    return popup
  }

  /** Attach React to the markup of `hydrate.html`. */
  async hydrate() {
    await this.page.evaluate((root) => window.harness.hydrate({ root }), this.root)
  }

  /** The element the user types into. */
  get content() {
    return this.page.locator('#editor')
  }

  /** Every value passed to `onChange` so far, with the nodes the content held at that moment. */
  changes() {
    return this.page.evaluate(() => window.harness.changes)
  }

  /** Do something, wait for the `onChange` it causes, and return the value that was passed. */
  async change(action) {
    const before = await this.page.evaluate(() => window.harness.changes.length)
    await action()
    await this.page.waitForFunction((count) => window.harness.changes.length > count, before)
    return this.page.evaluate(() => window.harness.changes[window.harness.changes.length - 1])
  }

  /** Give an update the time to happen, when the point is whether it does. */
  async settle() {
    await this.page.waitForTimeout(quiet)
  }

  /**
   * Do something and return the value of the `onChange` it causes, or null when none has come
   * by the time one would have. For what may not be reported at all.
   */
  async attempt(action) {
    const before = await this.page.evaluate(() => window.harness.changes.length)
    await action()
    await this.page.waitForFunction((count) => window.harness.changes.length > count, before, { timeout: quiet }).catch(() => {})
    return this.page.evaluate(
      (count) => (window.harness.changes.length > count ? window.harness.changes[window.harness.changes.length - 1] : null),
      before
    )
  }

  /** The text before the caret and its length, or null when the caret is not in the editor. */
  caret() {
    return this.page.evaluate(() => window.harness.caret())
  }

  /** Put the caret just after the first occurrence of a text in the content, or just before. */
  async placeCaret(text, side = 'after') {
    const placed = await this.page.evaluate(([search, where]) => window.harness.placeCaret(search, where), [text, side])
    if (!placed) throw new Error(`The content does not hold "${text}"`)
  }

  /** The content as text. Line breaks made by `br` elements do not show in it. */
  text() {
    return this.page.evaluate(() => window.harness.content().textContent)
  }

  /** The nodes of the content, as the browser holds them now. */
  nodes() {
    return this.page.evaluate(() => window.harness.nodes())
  }

  /** Put text, or several flavours of data, on the clipboard through the browser's own copy. */
  async copy(data) {
    const flavours = typeof data === 'string' ? { 'text/plain': data } : data
    await this.page.evaluate((next) => window.harness.armCopy(next), flavours)
    await this.page.focus('#before')
    await this.page.keyboard.press('ControlOrMeta+c')
  }

  /** What the clipboard holds, flavour by flavour, read through the browser's own paste. */
  async clipboard() {
    await this.page.evaluate(() => {
      window.harness.pasted = null
    })
    await this.page.focus('#clipboard')
    await this.page.keyboard.press('ControlOrMeta+v')
    await this.page.waitForFunction(() => window.harness.pasted !== null)
    return this.page.evaluate(() => window.harness.pasted)
  }

  /** Select the text of the paragraph outside the editor and drag it to a point of the page. */
  async dragOutsideTextTo(x, y) {
    await this.page.evaluate(() => {
      const range = document.createRange()
      range.selectNodeContents(document.getElementById('outside'))
      const selection = window.getSelection()
      selection.removeAllRanges()
      selection.addRange(range)
    })
    const from = await this.page.locator('#outside').boundingBox()
    await this.page.mouse.move(from.x + 20, from.y + from.height / 2)
    await this.page.mouse.down()
    await this.page.mouse.move(from.x + 40, from.y + from.height / 2 + 5, { steps: 3 })
    await this.page.mouse.move(x, y, { steps: 8 })
    await this.page.mouse.up()
  }
}

const test = base.test.extend({
  /** The React major this project runs on. */
  react: ['18', { option: true }],
  /** How this project mounts: `legacy` is `ReactDOM.render`, `concurrent` is `createRoot`. */
  root: ['concurrent', { option: true }],

  editor: async ({ page, react, root }, use) => {
    await use(new Editor(page, { react, root }))
  },

  /**
   * `defect(id, applies)`: from here on this test demonstrates a known defect. While the
   * defect is in the package under test the test is expected to fail, and passes for that
   * reason; once it is fixed the test must pass as written. Call it just before the assertion
   * the defect breaks, so that a failure before that line is still a failure.
   *
   * `applies` is false where the defect does not show, for example in another browser.
   */
  defect: async ({}, use, testInfo) => {
    await use((id, applies = true) => {
      const present = isPresent(id)
      if (!applies || !present) return
      const { issues } = defects[id]
      testInfo.annotations.push({ type: 'defect', description: id })
      testInfo.fail(true, `known defect ${id}${issues.length > 0 ? ` (${issues.map((number) => `#${number}`).join(', ')})` : ''}`)
    })
  },
})

/** The displayed text with the non-breaking spaces of the indentation made ordinary. */
const plain = (text) => text.replace(/\u00a0/g, ' ')

/** A text with all its white space taken out: what must not move when the layout changes. */
const solid = (text) => text.replace(/\s/g, '')

module.exports = { expect: base.expect, isPresent, patient, plain, quiet, solid, target, test, wait }
