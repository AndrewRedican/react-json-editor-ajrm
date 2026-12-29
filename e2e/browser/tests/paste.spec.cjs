/*
 * Copy, cut and paste, through the browser's own clipboard and real key presses.
 */
'use strict'

const { expect, test } = require('../lib/suite.cjs')

const placeholder = { name: 'value', count: 12 }

const oneLine = '{"a": 1, "b": [1, 2]}'
const severalLines = '{\n  "a": 1,\n  "b": [1, 2]\n}'
const parsed = { a: 1, b: [1, 2] }

test('one line pasted into an empty editor is parsed', async ({ editor, page }) => {
  await editor.mount()
  await editor.copy(oneLine)
  await editor.content.click()
  const change = await editor.change(() => page.keyboard.press('ControlOrMeta+v'))
  expect(change.jsObject).toEqual(parsed)
  expect(editor.errors).toEqual([])
})

test('several lines pasted into an empty editor are parsed', async ({ editor, page, defect }) => {
  await editor.mount()
  await editor.copy(severalLines)
  await editor.content.click()
  const change = await editor.attempt(() => page.keyboard.press('ControlOrMeta+v'))
  defect('adjacent-text-nodes-multiply')
  expect(editor.errors).toEqual([])
  expect(change.jsObject).toEqual(parsed)
})

test('several lines with Windows line endings are parsed', async ({ editor, page, browserName, defect }) => {
  await editor.mount()
  await editor.copy(severalLines.replace(/\n/g, '\r\n'))
  expect((await editor.clipboard())['text/plain']).toContain('\r\n')
  await editor.content.click()
  const change = await editor.attempt(() => page.keyboard.press('ControlOrMeta+v'))
  defect('adjacent-text-nodes-multiply')
  // Chromium drops the carriage returns and Firefox turns them into spaces; WebKit keeps them.
  defect('carriage-returns-rejected', browserName === 'webkit')
  expect(editor.errors).toEqual([])
  expect(change.jsObject).toEqual(parsed)
})

test('runs of spaces in pasted text stay ordinary spaces', async ({ editor, page, defect }) => {
  const text = '   {"a": "x  y   z"}'
  await editor.mount()
  await editor.copy(text)
  await editor.content.click()
  const change = await editor.change(() => page.keyboard.press('ControlOrMeta+v'))
  defect('pasted-spaces-become-non-breaking')
  expect(change.plainText).toBe(text)
  expect(change.jsObject).toEqual({ a: 'x  y   z' })
})

test('text indented with tabs is parsed', async ({ editor, page, defect }) => {
  await editor.mount()
  await editor.copy('{\n\t"a": 1,\n\t"b": [1, 2]\n}')
  await editor.content.click()
  const change = await editor.attempt(() => page.keyboard.press('ControlOrMeta+v'))
  defect('adjacent-text-nodes-multiply')
  expect(editor.errors).toEqual([])
  expect(change.jsObject).toEqual(parsed)
})

test('pasted lines that are not indented and begin with a number are parsed', async ({ editor, page, defect }) => {
  await editor.mount()
  await editor.copy('{\n"a":\n1,\n"b": [\n1,\n2\n]\n}')
  await editor.content.click()
  const change = await editor.attempt(() => page.keyboard.press('ControlOrMeta+v'))
  defect('adjacent-text-nodes-multiply')
  expect(editor.errors).toEqual([])
  expect(change.jsObject).toEqual(parsed)
})

test('after a paste of several lines the editor still follows the typing', async ({ editor, page, defect }) => {
  await editor.mount()
  await editor.copy(severalLines)
  await editor.content.click()
  await editor.attempt(() => page.keyboard.press('ControlOrMeta+v'))
  const change = await editor.attempt(() => page.keyboard.type(' '))
  defect('adjacent-text-nodes-multiply')
  expect(change.jsObject).toEqual(parsed)
})

test('one line pasted over the whole content replaces it', async ({ editor, page }) => {
  await editor.mount({ placeholder })
  await editor.copy(oneLine)
  await editor.content.click()
  await page.keyboard.press('ControlOrMeta+a')
  const change = await editor.change(() => page.keyboard.press('ControlOrMeta+v'))
  expect(change.jsObject).toEqual(parsed)
})

test('several lines pasted over the whole content replace it', async ({ editor, page, defect }) => {
  await editor.mount({ placeholder })
  await editor.copy(severalLines)
  await editor.content.click()
  await page.keyboard.press('ControlOrMeta+a')
  const change = await editor.attempt(() => page.keyboard.press('ControlOrMeta+v'))
  defect('adjacent-text-nodes-multiply')
  expect(editor.errors).toEqual([])
  expect(change.jsObject).toEqual(parsed)
})

test('text pasted inside a value is inserted there', async ({ editor, page }) => {
  await editor.mount({ placeholder })
  await editor.copy('XYZ')
  await editor.placeCaret("'valu")
  const change = await editor.change(() => page.keyboard.press('ControlOrMeta+v'))
  expect(change.jsObject).toEqual({ name: 'valuXYZe', count: 12 })
})

test('a non-breaking space in pasted text is read as white space', async ({ editor, page }) => {
  await editor.mount()
  await editor.copy('{\u00a0"a":\u00a01\u00a0}')
  await editor.content.click()
  const change = await editor.change(() => page.keyboard.press('ControlOrMeta+v'))
  expect(change.jsObject).toEqual({ a: 1 })
})

test('a zero-width space in pasted text is read as white space', async ({ editor, page, defect }) => {
  await editor.mount()
  await editor.copy('{"a":\u200b 1}')
  await editor.content.click()
  const change = await editor.change(() => page.keyboard.press('ControlOrMeta+v'))
  defect('zero-width-space-rejected')
  expect(change.jsObject).toEqual({ a: 1 })
})

test('what is copied from the editor is its text with ordinary spaces', async ({ editor, page }) => {
  await editor.mount({ placeholder })
  await editor.content.click()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.press('ControlOrMeta+c')
  const clipboard = await editor.clipboard()
  expect(clipboard['text/plain']).toBe("{\n  name: 'value',\n  count: 12\n}")
})

test('what is cut from the editor can be pasted back', async ({ editor, page, defect }) => {
  await editor.mount({ placeholder })
  await editor.content.click()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.press('ControlOrMeta+x')
  expect(await editor.text()).toBe('')
  const change = await editor.attempt(() => page.keyboard.press('ControlOrMeta+v'))
  defect('adjacent-text-nodes-multiply')
  expect(editor.errors).toEqual([])
  expect(change.jsObject).toEqual(placeholder)
})
