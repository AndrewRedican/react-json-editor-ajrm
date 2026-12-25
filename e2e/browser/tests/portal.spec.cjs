/*
 * The editor rendered through a portal into another window, as an application with detachable
 * panels does. The keys go to that window; the component's code runs in the first one.
 */
'use strict'

const { expect, plain, solid, test } = require('../lib/suite.cjs')

const placeholder = { name: 'value', count: 12 }

/** Open the page and the second window, and mount the editor into the second. */
async function mountInWindow(editor) {
  await editor.open()
  const popup = await editor.openWindow()
  await editor.start({ placeholder }, { portal: true })
  await expect(popup.locator('#editor')).toBeVisible()
  return popup
}

test('typing in the other window reaches onChange', async ({ editor }) => {
  const popup = await mountInWindow(editor)
  await editor.placeCaret("'valu")
  const change = await editor.change(() => popup.keyboard.type('X'))
  expect(change.jsObject).toEqual({ name: 'valuXe', count: 12 })
  expect(editor.errors).toEqual([])
})

test('Tab inserts two spaces in the other window', async ({ editor, defect }) => {
  const popup = await mountInWindow(editor)
  await editor.placeCaret('count', 'before')
  await popup.keyboard.press('Tab')
  defect('global-document-in-other-window')
  expect(plain((await editor.caret()).before).endsWith("'value',    ")).toBe(true)
})

test('a paste lands in the editor of the other window', async ({ editor, page, defect }) => {
  await editor.open()
  await editor.copy('XYZ')
  const popup = await editor.openWindow()
  await editor.start({ placeholder }, { portal: true })
  await popup.bringToFront()
  await editor.placeCaret("'valu")
  const change = await editor.attempt(() => popup.keyboard.press('ControlOrMeta+v'))
  defect('global-document-in-other-window')
  expect(change.jsObject).toEqual({ name: 'valuXYZe', count: 12 })
})

test('the caret stays where the user typed in the other window', async ({ editor, root, defect }) => {
  const popup = await mountInWindow(editor)
  await editor.placeCaret("'valu")
  await editor.change(() => popup.keyboard.type('X'))
  defect('caret-lost-on-update', root === 'concurrent')
  defect('global-document-in-other-window')
  expect(solid((await editor.caret()).before)).toBe("{name:'valuX")
})
