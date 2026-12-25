/*
 * The editor on a page with a content policy; lib/server.cjs says what each policy refuses.
 */
'use strict'

const { expect, test } = require('../lib/suite.cjs')

const placeholder = { name: 'value', count: 12 }

/** The colour each kind of token is shown in, as the browser computed it. */
const colours = (editor) =>
  editor.content.evaluate((content) => {
    const shown = {}
    for (const token of content.querySelectorAll('span[type]')) shown[token.getAttribute('type')] = getComputedStyle(token).color
    return shown
  })

test('where inline styles are refused the editor still follows the typing', async ({ editor, page }) => {
  await editor.mount({ placeholder }, { policy: 'styles' })
  // What React sets through the style object is not an inline style in the policy's sense.
  await expect(page.locator('[name="outer-box"]')).toHaveCSS('height', '610px')
  await editor.placeCaret("'valu")
  const change = await editor.change(() => page.keyboard.type('X'))
  expect(change.jsObject).toEqual({ name: 'valuXe', count: 12 })
})

test('where inline styles are refused the tokens keep their colours', async ({ editor, defect }) => {
  await editor.mount({ placeholder })
  const unrestricted = await colours(editor)
  expect(unrestricted.key).not.toBe(unrestricted.string)
  await editor.mount({ placeholder }, { policy: 'styles' })
  defect('colours-need-inline-style')
  expect(await colours(editor)).toEqual(unrestricted)
})

test('on a page that requires trusted types the editor renders its content', async ({ editor, defect }) => {
  await editor.open({ policy: 'trusted-types' })
  const failure = await editor.start({ placeholder }).then(
    () => null,
    (error) => error.message.split('\n')[0],
  )
  defect('markup-assigned-as-string')
  expect(failure).toBeNull()
  expect(await editor.content.locator('span[type]').count()).toBe(9)
})
