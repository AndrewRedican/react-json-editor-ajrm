/*
 * The caret: after the editor has rendered the content again, the user is still where they
 * were, and the next key lands there.
 *
 * A place in the content is named by the text before it with the white space taken out,
 * because an update may indent the content differently and must not move the caret past text.
 */
'use strict'

const { expect, isPresent, patient, solid, test } = require('../lib/suite.cjs')

const placeholder = { name: 'value', count: 12 }

test('the caret stays where the user typed after an update', async ({ editor, page, root, defect }) => {
  await editor.mount({ placeholder })
  await editor.placeCaret("'valu")
  await editor.change(() => page.keyboard.type('X'))
  defect('caret-lost-on-update', root === 'concurrent')
  expect(solid((await editor.caret()).before)).toBe("{name:'valuX")
})

test('the next key after an update lands where the last one did', async ({ editor, page, root, defect }) => {
  await editor.mount({ placeholder })
  await editor.placeCaret("'valu")
  await editor.change(() => page.keyboard.type('X'))
  const change = await editor.change(() => page.keyboard.type('Y'))
  defect('caret-lost-on-update', root === 'concurrent')
  expect(change.jsObject).toEqual({ name: 'valuXYe', count: 12 })
})

// On a root made with createRoot a version before 2.5.16 loses the caret before it can drift,
// so the two tests below name that defect there. From 2.5.16 the caret drifts there too.
const lostFirst = (root) => root === 'concurrent' && isPresent('caret-lost-on-update')

test('the caret stays with its text when an update removes white space before it', async ({ editor, page, root, browserName, defect }) => {
  await editor.mount({ placeholder })
  await editor.placeCaret('count', 'before')
  await editor.change(() => page.keyboard.press('Tab'))
  // WebKit leaves a lost caret at the start of the white space the Tab went into, which
  // happens to be the right place.
  if (lostFirst(root)) defect('caret-lost-on-update', browserName !== 'webkit')
  else defect('caret-drifts-when-reindented')
  expect(solid((await editor.caret()).before)).toBe("{name:'value',")
})

test('the caret stays with its text when an update indents a new line', async ({ editor, page, root, defect }) => {
  await editor.mount({ placeholder, waitAfterKeyPress: patient })
  await editor.placeCaret("'value',")
  await editor.change(async () => {
    await page.keyboard.press('Enter')
    await page.keyboard.type('extra: 1,')
  })
  if (lostFirst(root)) defect('caret-lost-on-update')
  else defect('caret-drifts-when-reindented')
  expect(solid((await editor.caret()).before)).toBe("{name:'value',extra:1,")
})

test('the caret stays after a paste inside a value', async ({ editor, page, defect }) => {
  await editor.mount({ placeholder })
  await editor.copy('XYZ')
  await editor.placeCaret("'valu")
  const change = await editor.change(() => page.keyboard.press('ControlOrMeta+v'))
  expect(change.jsObject).toEqual({ name: 'valuXYZe', count: 12 })
  // The paste is rendered after its handler returns; give React the turn.
  await page.evaluate(() => window.harness.afterNextPaint())
  defect('caret-lost-after-paste')
  expect(solid((await editor.caret()).before)).toBe("{name:'valuXYZ")
})

test('the caret stays in the editor when an update removes white space at the end', async ({ editor, page, root, browserName, defect }) => {
  await editor.mount({ placeholder })
  await editor.placeCaret('}')
  await editor.change(() => page.keyboard.type(' '))
  // WebKit leaves a lost caret at the start of the white space that was typed, which is the end.
  if (lostFirst(root)) defect('caret-lost-on-update', browserName !== 'webkit')
  else defect('caret-leaves-editor')
  const caret = await editor.caret()
  expect(caret && solid(caret.before)).toBe("{name:'value',count:12}")
})

test('the caret stays in the editor after several lines are pasted at the end', async ({ editor, page, defect }) => {
  await editor.mount()
  await editor.copy('{\n  "a": 1,\n  "b": "x"\n}')
  await editor.content.click()
  await editor.attempt(() => page.keyboard.press('ControlOrMeta+v'))
  await page.evaluate(() => window.harness.afterNextPaint())
  defect('adjacent-text-nodes-multiply')
  defect('caret-leaves-editor')
  const caret = await editor.caret()
  expect(caret && solid(caret.before)).toBe('{"a":1,"b":"x"}')
  const change = await editor.attempt(() => page.keyboard.type(' '))
  expect(change && change.jsObject).toEqual({ a: 1, b: 'x' })
})

test('the caret stays when the application hands the reported value back as placeholder', async ({ editor, page, defect }) => {
  await editor.mount({ placeholder }, { controlled: true })
  await editor.placeCaret("'valu")
  await editor.change(() => page.keyboard.type('X'))
  await page.evaluate(() => window.harness.afterNextPaint())
  defect('caret-lost-when-controlled')
  expect(solid((await editor.caret()).before)).toBe("{name:'valuX")
})
