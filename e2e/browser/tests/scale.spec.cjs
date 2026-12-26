/*
 * How the cost of reading the content grows with it.
 */
'use strict'

const { expect, test } = require('../lib/suite.cjs')
const { documentOfLines } = require('../lib/measure.cjs')

const lines = 20000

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
