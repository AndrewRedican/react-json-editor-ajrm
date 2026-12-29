/*
 * Undo and redo, which are the browser's own: the editor has no history of its own.
 */
'use strict'

const { expect, test } = require('../lib/suite.cjs')

const placeholder = { name: 'value', count: 12 }

test('undo before the update takes back the last key', async ({ editor, page }) => {
  await editor.mount({ placeholder })
  await editor.placeCaret("'valu")
  await page.keyboard.type('X')
  expect(await editor.text()).toContain("'valuXe'")
  await page.keyboard.press('ControlOrMeta+z')
  expect(await editor.text()).toContain("'value'")
})

test('redo before the update puts the key back', async ({ editor, page }) => {
  await editor.mount({ placeholder })
  await editor.placeCaret("'valu")
  await page.keyboard.type('X')
  await page.keyboard.press('ControlOrMeta+z')
  await page.keyboard.press('ControlOrMeta+Shift+z')
  expect(await editor.text()).toContain("'valuXe'")
})

test('undo after an update takes back the last edit', async ({ editor, page, defect }) => {
  await editor.mount({ placeholder })
  await editor.placeCaret("'valu")
  await editor.change(() => page.keyboard.type('X'))
  await page.keyboard.press('ControlOrMeta+z')
  defect('undo-lost-on-update')
  expect(await editor.text()).toContain("'value'")
})

test('an undo right after a cut reaches onChange', async ({ editor, page, defect }) => {
  await editor.mount({ placeholder })
  await editor.content.click()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.press('ControlOrMeta+x')
  expect(await editor.text()).toBe('')
  // Before the update that the cut arms: an update writes the content anew, and with it the
  // browser's history may go.
  await page.keyboard.press('ControlOrMeta+z')
  expect(await editor.text()).toContain("'value'")
  await editor.settle()
  defect('edit-without-key-unreported')
  const changes = await editor.changes()
  expect(changes.length).toBeGreaterThan(0)
  expect(changes[changes.length - 1].jsObject).toEqual(placeholder)
})

// The steps of issue 102: everything deleted, the deletion reported, then an undo.
test('an undo after a reported deletion is reported too', async ({ editor, page, browserName, defect }) => {
  await editor.mount({ placeholder })
  await editor.content.click()
  await page.keyboard.press('ControlOrMeta+a')
  await editor.change(() => page.keyboard.press('Delete'))
  await page.keyboard.press('ControlOrMeta+z')
  // Firefox has nothing to undo once an update has written the content anew.
  defect('undo-lost-on-update', browserName === 'firefox')
  expect(await editor.text()).toContain("'value'")
  await editor.settle()
  defect('edit-without-key-unreported')
  const changes = await editor.changes()
  expect(changes[changes.length - 1].jsObject).toEqual(placeholder)
})
