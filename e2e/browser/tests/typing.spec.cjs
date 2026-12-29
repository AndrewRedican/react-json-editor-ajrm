/*
 * Typing: what a user's keys do to the content, and what reaches `onChange`.
 */
'use strict'

const { expect, patient, plain, test, wait } = require('../lib/suite.cjs')

const placeholder = { name: 'value', count: 12 }

test('a typed character reaches onChange in the value', async ({ editor, page }) => {
  await editor.mount({ placeholder })
  await editor.placeCaret("'valu")
  const change = await editor.change(() => page.keyboard.type('X'))
  expect(change.jsObject).toEqual({ name: 'valuXe', count: 12 })
  expect(change.error).toBe(false)
  expect(plain(change.plainText)).toBe("{\n  name: 'valuXe',\n  count: 12\n}")
  expect(editor.errors).toEqual([])
})

// React 18 and later mount, unmount and mount again under StrictMode in a development build.
test('under StrictMode in a development build a typed character still reaches onChange', async ({ editor, page, root, defect }) => {
  await editor.mount({ placeholder }, { mode: 'development', strict: true })
  await editor.placeCaret("'valu")
  const change = await editor.attempt(() => page.keyboard.type('X'))
  defect('strict-mode-stops-updates', root === 'concurrent')
  expect(change && change.jsObject).toEqual({ name: 'valuXe', count: 12 })
  expect(editor.errors).toEqual([])
})

// An application renders for reasons of its own while the user types.
test('a typed character reaches onChange when the application renders again inside the wait', async ({ editor, page, defect }) => {
  await editor.mount({ placeholder })
  await editor.placeCaret("'valu")
  const change = await editor.attempt(async () => {
    await page.keyboard.type('X')
    await page.evaluate((props) => window.harness.render(props), { waitAfterKeyPress: wait, placeholder })
  })
  defect('rerender-cancels-update')
  expect(change && change.jsObject).toEqual({ name: 'valuXe', count: 12 })
  expect(editor.errors).toEqual([])
})

// The editor's own checks let this text through, and JSON.parse then refuses it.
test('a text that only JSON.parse refuses is reported as an error', async ({ editor, page, defect }) => {
  await editor.mount({ placeholder: {} })
  await editor.content.click()
  await page.keyboard.press('ControlOrMeta+a')
  const change = await editor.attempt(() => page.keyboard.type('[,1]'))
  defect('parse-error-throws')
  expect(editor.errors).toEqual([])
  expect(change.error).toMatchObject({ token: 1, line: 1 })
  expect(change.jsObject).toBeUndefined()
})

test('Backspace and Delete remove a character each', async ({ editor, page }) => {
  await editor.mount({ placeholder })
  await editor.placeCaret("'valu")
  const change = await editor.change(async () => {
    await page.keyboard.press('Backspace')
    await page.keyboard.press('Delete')
  })
  expect(change.jsObject).toEqual({ name: 'val', count: 12 })
})

test('Tab inserts two spaces and keeps the focus', async ({ editor, page }) => {
  await editor.mount({ placeholder })
  await editor.placeCaret('count', 'before')
  const change = await editor.change(() => page.keyboard.press('Tab'))
  expect(plain(change.plainText)).toContain("'value',\n    count")
  expect(change.jsObject).toEqual(placeholder)
  await expect(editor.content).toBeFocused()
})

test('spaces typed one after another inside a string reach the value as spaces', async ({ editor, page, defect }) => {
  await editor.mount({ placeholder, waitAfterKeyPress: patient })
  await editor.placeCaret("'valu")
  const change = await editor.change(() => page.keyboard.type('a  b'))
  expect(plain(change.jsObject.name)).toBe('valua  be')
  defect('non-breaking-space-enters-value')
  expect(change.jsObject.name).toBe('valua  be')
})

test('Enter starts a line, and what is typed on it is kept', async ({ editor, page }) => {
  await editor.mount({ placeholder, waitAfterKeyPress: patient })
  await editor.placeCaret("'value',")
  const change = await editor.change(async () => {
    await page.keyboard.press('Enter')
    await page.keyboard.type('extra: 1,')
  })
  expect(change.jsObject).toEqual({ name: 'value', extra: 1, count: 12 })
  expect(change.error).toBe(false)
})

test('a syntax error is reported with its line', async ({ editor, page }) => {
  await editor.mount({ placeholder })
  await editor.placeCaret('12')
  const change = await editor.change(() => page.keyboard.type(']'))
  expect(change.jsObject).toBeUndefined()
  expect(change.error.line).toBe(3)
  expect(typeof change.error.reason).toBe('string')
})

test('typing into an empty editor is read as the user wrote it', async ({ editor, page }) => {
  await editor.mount({ waitAfterKeyPress: patient })
  await editor.content.click()
  const change = await editor.change(() => page.keyboard.type('{"a": [1, 2]}'))
  expect(change.jsObject).toEqual({ a: [1, 2] })
})

test('an editor emptied with select all and Delete is reported as empty', async ({ editor, page, defect }) => {
  await editor.mount({ placeholder })
  await editor.content.click()
  await page.keyboard.press('ControlOrMeta+a')
  const change = await editor.change(() => page.keyboard.press('Delete'))
  expect(await editor.text()).toBe('')
  defect('empty-content-misreported')
  expect(change).toMatchObject({ plainText: '', markupText: '', json: '', lines: 1, error: false })
})

test('under viewOnly neither keys nor a cut nor a paste change the content', async ({ editor, page }) => {
  await editor.mount({ placeholder, viewOnly: true })
  const before = plain(await editor.text())
  await editor.copy('XYZ')
  await editor.placeCaret("'valu")
  await page.keyboard.type('Q')
  await page.keyboard.press('Backspace')
  await page.keyboard.press('Delete')
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  await page.keyboard.press('ControlOrMeta+v')
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.press('ControlOrMeta+x')
  await editor.settle()
  expect(plain(await editor.text())).toBe(before)
})

test('under viewOnly the content can still be selected and copied', async ({ editor, page }) => {
  await editor.mount({ placeholder, viewOnly: true })
  await editor.content.click()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.press('ControlOrMeta+c')
  const clipboard = await editor.clipboard()
  expect(clipboard['text/plain'].replace(/\s+/g, ' ')).toBe("{ name: 'value', count: 12 }")
})

test('a cut reaches onChange', async ({ editor, page, defect }) => {
  await editor.mount({ placeholder })
  await editor.content.click()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.press('ControlOrMeta+x')
  expect(await editor.text()).toBe('')
  await editor.settle()
  defect('edit-without-key-unreported')
  expect(await editor.changes()).toHaveLength(1)
})

test.describe('with an input method', () => {
  // Only Chromium lets a test drive a composition, through its debugging protocol.
  test.beforeEach(({ browserName }) => {
    test.skip(browserName !== 'chromium', 'a composition can be driven in Chromium only')
  })

  const compose = async (client, text) => {
    await client.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Process', windowsVirtualKeyCode: 229 })
    await client.send('Input.imeSetComposition', { text, selectionStart: text.length, selectionEnd: text.length })
  }

  test('composed text reaches onChange', async ({ editor, page, context, defect }) => {
    await editor.mount({ placeholder })
    const client = await context.newCDPSession(page)
    await editor.placeCaret("'valu")
    await compose(client, 'に')
    await client.send('Input.insertText', { text: '日' })
    expect(await editor.text()).toContain("'valu日e'")
    await editor.settle()
    defect('edit-without-key-unreported')
    expect(await editor.changes()).toHaveLength(1)
  })

  test('an update that falls inside a composition leaves it whole', async ({ editor, page, context, defect }) => {
    await editor.mount({ placeholder })
    const client = await context.newCDPSession(page)
    await editor.placeCaret("'valu")
    // The key arms an update; the composition is still open when its time comes.
    await page.keyboard.type('a')
    await compose(client, 'に')
    await editor.settle()
    await compose(client, 'にほ')
    await client.send('Input.insertText', { text: '日本' })
    defect('update-breaks-composition')
    expect(await editor.text()).toContain("'valua日本e'")
    await editor.settle()
    const changes = await editor.changes()
    expect(changes[changes.length - 1].jsObject).toEqual({ name: 'valua日本e', count: 12 })
  })
})
