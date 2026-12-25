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
