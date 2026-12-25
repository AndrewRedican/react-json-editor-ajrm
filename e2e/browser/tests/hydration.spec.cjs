/*
 * Hydration: the page arrives with the markup a server rendered, and React attaches to it.
 * Development builds, because only they say when the markup and the first render disagree.
 */
'use strict'

const { expect, test } = require('../lib/suite.cjs')

// The server-rendered page was rendered with the properties of page/hydration.json.
const rendered = { greeting: 'hello', count: 3 }

// React 18 says this about `ReactDOM.hydrate` itself, whatever is hydrated.
const aboutTheTest = /ReactDOM\.hydrate is no longer supported in React 18/

test('the markup of the server is hydrated without a warning', async ({ editor, page, react, defect }) => {
  await editor.open({ mode: 'development', file: 'hydrate.html' })
  await expect(editor.content).toHaveAttribute('contenteditable', 'true')
  await editor.hydrate()
  await expect(editor.content.locator('span[type]').first()).toBeVisible()
  await page.evaluate(() => window.harness.afterNextPaint())
  const complaints = editor.messages.filter(({ type, text }) => (type === 'error' || type === 'warning') && !aboutTheTest.test(text))
  // Issue #196 reported a mismatch of `autoCapitalize`. No React here reports one.
  expect(complaints.filter(({ text }) => /autocapitalize/i.test(text))).toEqual([])
  defect('hydration-style-mismatch', react === '18')
  expect(complaints).toEqual([])
  expect(editor.errors).toEqual([])
})

test('after hydration the content is shown and an edit reaches onChange', async ({ editor, page }) => {
  await editor.open({ mode: 'development', file: 'hydrate.html' })
  await editor.hydrate()
  await expect(editor.content.locator('span[type]')).toHaveCount(9)
  await editor.placeCaret("'hell")
  const change = await editor.change(() => page.keyboard.type('X'))
  expect(change.jsObject).toEqual({ ...rendered, greeting: 'hellXo' })
})
