/*
 * Content the editor did not create. The element is editable by the browser, and the
 * component handles only keys and paste, so a formatting shortcut or a drop changes the
 * content behind its back.
 */
'use strict'

const { expect, plain, test } = require('../lib/suite.cjs')

const placeholder = { name: 'value', count: 12 }

for (const [name, key] of [
  ['bold', 'b'],
  ['italic', 'i'],
  ['underline', 'u'],
]) {
  test(`the ${name} shortcut over a selection does not lose the content`, async ({ editor, page, browserName, defect }) => {
    await editor.mount({ placeholder })
    await editor.content.click()
    await page.keyboard.press('ControlOrMeta+a')
    await page.keyboard.press(`ControlOrMeta+${key}`)
    // An arrow key is what arms the update.
    const change = await editor.change(() => page.keyboard.press('ArrowRight'))
    // Firefox does not apply the formatting to this element.
    defect('formatting-shortcut-erases-content', browserName !== 'firefox')
    expect(change.jsObject).toEqual(placeholder)
  })
}

/** The middle of the first token of a kind, in page coordinates. */
async function middleOf(editor, type) {
  const box = await editor.content.locator(`span[type="${type}"]`).first().boundingBox()
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

test('text dropped between two tokens is read as text', async ({ editor, page, browserName, defect }) => {
  await editor.mount({ placeholder })
  // To the right of the opening brace, where its line ends.
  const brace = await middleOf(editor, 'symbol')
  await editor.dragOutsideTextTo(brace.x + 120, brace.y)
  expect(plain(await editor.text())).toContain('{text outside the editor')
  const change = await editor.attempt(() => page.keyboard.press('ArrowRight'))
  // Firefox drops plain text; Chromium and WebKit drop it inside a span of their own.
  defect('span-without-type-throws', browserName !== 'firefox')
  expect(editor.errors).toEqual([])
  expect(change.plainText).toContain('text outside the editor')
})

test('lines dropped between two tokens stay on lines of their own', async ({ editor, page, defect }) => {
  await editor.mount({ placeholder })
  await page.evaluate(() => {
    document.getElementById('outside').innerHTML = '<div>first line</div><div>second line</div>'
  })
  const brace = await middleOf(editor, 'symbol')
  await editor.dragOutsideTextTo(brace.x + 120, brace.y)
  const change = await editor.attempt(() => page.keyboard.press('ArrowRight'))
  // Chromium and WebKit leave a span and a div; Firefox leaves a paragraph of two.
  defect('block-loses-line-break')
  expect(plain(change.plainText)).toContain('first line\nsecond line\n  name')
})

test('text dropped inside a value reaches onChange', async ({ editor, page, defect }) => {
  await editor.mount({ placeholder })
  const value = await middleOf(editor, 'string')
  await editor.dragOutsideTextTo(value.x, value.y)
  expect(await editor.text()).toContain('text outside the editor')
  await editor.settle()
  defect('edit-without-key-unreported')
  expect(await editor.changes()).toHaveLength(1)
})

test('under viewOnly a drop does not change the content', async ({ editor, defect }) => {
  await editor.mount({ placeholder, viewOnly: true })
  const before = plain(await editor.text())
  const value = await middleOf(editor, 'string')
  await editor.dragOutsideTextTo(value.x, value.y)
  await editor.settle()
  defect('view-only-open-to-drop')
  expect(plain(await editor.text())).toBe(before)
  expect(await editor.changes()).toHaveLength(0)
})
