/*
 * How the cost of reading the content grows with it.
 */
'use strict'

const { expect, test } = require('../lib/suite.cjs')
const { documentOfLines } = require('../lib/measure.cjs')

const lines = 20000
const pastedLines = 1000

// A time alone says more about the machine than about the editor, so reading the content,
// which every update starts with, is held against showing it, timed on the same page. Read
// with work that grows with the square of the content, it takes from 3 to 23 times as long.
test('reading 20,000 lines takes no longer than one and a half times what showing them did', async ({ editor, page, defect }) => {
  test.slow()
  await editor.open()
  const { shown, read } = await page.evaluate(
    ({ props, root }) => {
      const { harness } = window
      let started = performance.now()
      harness.mount({ root, light: true, props })
      const shown = performance.now() - started
      started = performance.now()
      harness.instance.tokenize(harness.content())
      return { shown, read: performance.now() - started }
    },
    { props: { placeholder: documentOfLines(lines) }, root: editor.root }
  )
  defect('update-time-quadratic')
  expect(read).toBeLessThan(shown * 1.5)
})

// The paste handler inserts the text and updates before it returns, so the time between a
// listener that hears the paste first and one that hears it last is the cost of the paste.
// Inserted by the browser's own command, 1,000 lines take from 35 to 100 times as long as
// showing them does, in Chromium and WebKit.
test('pasting 1,000 lines takes no longer than ten times what showing them did', async ({ editor, page, browserName, defect }) => {
  test.slow()
  const value = documentOfLines(pastedLines)
  await editor.open()
  const shown = await page.evaluate(
    ({ props, root }) => {
      const started = performance.now()
      window.harness.mount({ root, light: true, props })
      return performance.now() - started
    },
    { props: { placeholder: value }, root: editor.root }
  )
  await editor.mount()
  await page.evaluate(() => {
    window.pasteTook = null
    let started = 0
    document.addEventListener('paste', () => (started = performance.now()), true)
    document.addEventListener('paste', () => (window.pasteTook = performance.now() - started))
  })
  await editor.copy(JSON.stringify(value, null, 2))
  await editor.content.click()
  // A version that reads the pasted text once for every line of it holds the page for minutes,
  // and the key press with it: neither is waited for beyond half a minute.
  const pasted = await Promise.race([
    page.keyboard
      .press('ControlOrMeta+v')
      .then(() => page.waitForFunction(() => window.pasteTook, null, { timeout: 30000 }))
      .then((handle) => handle.jsonValue())
      .catch(() => Infinity),
    new Promise((resolve) => setTimeout(resolve, 30000, Infinity)),
  ])
  defect('adjacent-text-nodes-multiply')
  defect('paste-holds-page', browserName !== 'firefox')
  expect(pasted).toBeLessThan(shown * 10)
})
