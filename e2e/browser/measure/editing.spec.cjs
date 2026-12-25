/*
 * What each browser itself does to the content when the user edits: which characters and
 * which nodes it leaves. The editor reads the content back from these, so a fix for typing,
 * paste or a drop has to be written against them.
 */
'use strict'

const { test } = require('../lib/suite.cjs')
const { write } = require('../lib/measure.cjs')

const placeholder = { name: 'value', count: 12 }

/** A character that does not show, by its name. */
const visible = (text) =>
  text
    .replace(/\u00a0/g, '[nbsp]')
    .replace(/\u200b/g, '[zwsp]')
    .replace(/\r/g, '[cr]')
    .replace(/\n/g, '[lf]')

/** The nodes of the content in one line each: `#text "…"`, `span.key "…"`, `br`. */
const describe = (nodes) =>
  nodes.map((node) => {
    if (node.node === 'br') return 'br'
    const name = node.node === '#text' ? '#text' : `${node.node}${node.type ? `.${node.type}` : ''}`
    const inner = node.children ? ` [${describe(node.children).join(', ')}]` : ''
    return `${name} "${visible(node.text)}"${inner}`
  })

test('what the browser leaves in the content', async ({ editor, page, browserName }) => {
  const result = {}

  // Two spaces from the Tab key, inside a string.
  await editor.mount({ placeholder, onKeyPressUpdate: false })
  await editor.placeCaret("'valu")
  await page.keyboard.press('Tab')
  result.tabInsideString = visible((await editor.caret()).before.slice(-7))

  // Two spaces typed one after the other.
  await editor.mount({ placeholder, onKeyPressUpdate: false })
  await editor.placeCaret("'valu")
  await page.keyboard.type('a  b')
  result.twoSpacesTyped = visible((await editor.caret()).before.slice(-9))

  // The Enter key at the end of a line, then text.
  await editor.mount({ placeholder, onKeyPressUpdate: false })
  await editor.placeCaret("'value',")
  await page.keyboard.press('Enter')
  await page.keyboard.type('x')
  result.enterThenText = describe(await editor.nodes()).slice(6, 9)

  // Three lines put in with `insertText`, as the editor's paste does: what the browser makes
  // of the line breaks, before the editor reads the content back.
  for (const [name, text] of [
    ['threeLinesInserted', '{\n"a": 1\n}'],
    ['threeLinesInsertedWindows', '{\r\n"a": 1\r\n}'],
  ]) {
    await editor.mount({ onKeyPressUpdate: false })
    await editor.content.click()
    await page.keyboard.press('ControlOrMeta+a')
    await page.evaluate((inserted) => document.execCommand('insertText', false, inserted), text)
    result[name] = describe(await editor.nodes())
  }

  // What a copy of the whole content puts on the clipboard.
  await editor.mount({ placeholder, onKeyPressUpdate: false })
  await editor.content.click()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.press('ControlOrMeta+c')
  const clipboard = await editor.clipboard()
  result.copyOfTheContent = { flavours: Object.keys(clipboard).sort(), text: visible(clipboard['text/plain']) }
  result.contentHoldsNonBreakingSpaces = (await editor.text()).includes('\u00a0')

  // A formatting shortcut over the whole content.
  await editor.mount({ placeholder, onKeyPressUpdate: false })
  await editor.content.click()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.press('ControlOrMeta+b')
  result.boldOverTheContent = (await editor.nodes()).map((node) => node.node)

  // Text dragged from the page and dropped at the end of the first line.
  await editor.mount({ placeholder, onKeyPressUpdate: false })
  const brace = await editor.content.locator('span[type="symbol"]').first().boundingBox()
  await editor.dragOutsideTextTo(brace.x + brace.width / 2 + 120, brace.y + brace.height / 2)
  result.dropAtTheEndOfALine = await editor.content.evaluate((content) => {
    const dropped = Array.from(content.childNodes).find((node) => node.textContent.includes('outside'))
    if (!dropped) return 'nothing was dropped'
    if (dropped.nodeType === Node.TEXT_NODE) return '#text'
    return `${dropped.nodeName.toLowerCase()} with ${dropped.getAttributeNames().join(', ') || 'no attribute'}`
  })

  // Where the caret is after an update, on this root.
  await editor.mount({ placeholder })
  await editor.placeCaret("'valu")
  await editor.change(() => page.keyboard.type('X'))
  result.caretAfterAnUpdate = `after "${visible((await editor.caret()).before)}"`

  write(browserName, 'editing', result)
})
