/*
 * Text and colours that carry markup: what the browser's own parser makes of them.
 */
'use strict'

const { expect, test } = require('../lib/suite.cjs')

/** What the content holds besides token spans and line breaks, and the attributes a span has beyond its four. */
const strangers = (editor) =>
  editor.content.evaluate((content) => {
    const elements = Array.from(content.querySelectorAll('*'))
    const own = ['type', 'value', 'depth', 'style']
    return {
      elements: elements.map((element) => element.localName).filter((name) => name !== 'span' && name !== 'br'),
      attributes: elements.flatMap((element) =>
        Array.from(element.attributes, (attribute) => attribute.name).filter((name) => !own.includes(name))
      ),
      values: elements.filter((element) => element.localName === 'span' && element.getAttribute('value') !== element.textContent).length,
    }
  })

const nothing = { elements: [], attributes: [], values: 0 }

test('tags and entities in a placeholder are shown as text', async ({ editor, defect }) => {
  const placeholder = { a: '<b>bold</b>', b: '</xmp><i>out</i>', c: '&amp;', '<u>k</u>': 1 }
  await editor.mount({ placeholder })
  defect('markup-not-escaped')
  expect(await strangers(editor)).toEqual(nothing)
  expect(await editor.text()).toContain("a: '<b>bold</b>'")
  expect(await editor.text()).toContain("b: '</xmp><i>out</i>'")
  expect(await editor.text()).toContain("c: '&amp;'")
  expect(await editor.text()).toContain("'<u>k</u>': 1")
})

test('a placeholder with tags and entities is reported as it was given after an edit', async ({ editor, page, defect }) => {
  const placeholder = { a: '<b>bold</b>', b: '</xmp><i>out</i>', c: '&amp;' }
  await editor.mount({ placeholder })
  await editor.placeCaret('{')
  const change = await editor.change(() => page.keyboard.type(' '))
  defect('markup-not-escaped')
  expect(change.jsObject).toEqual(placeholder)
  expect(await strangers(editor)).toEqual(nothing)
})

test('a tag typed inside a string is shown as text and reported', async ({ editor, page, defect }) => {
  await editor.mount({ placeholder: { a: 'x' } })
  await editor.placeCaret("'x")
  const change = await editor.change(() => page.keyboard.type('<i>y</i> &amp;'))
  defect('markup-not-escaped')
  expect(await strangers(editor)).toEqual(nothing)
  expect(change.jsObject).toEqual({ a: 'x<i>y</i> &amp;' })
  expect(await editor.text()).toContain("'x<i>y</i> &amp;'")
})

test('a tag pasted inside a string is shown as text and reported', async ({ editor, page, defect }) => {
  await editor.mount()
  await editor.copy('{ "a": "<b>bold</b>", "b": "</span><i>out</i>" }')
  await editor.content.click()
  const change = await editor.change(() => page.keyboard.press('ControlOrMeta+v'))
  defect('markup-not-escaped')
  expect(await strangers(editor)).toEqual(nothing)
  expect(change.jsObject).toEqual({ a: '<b>bold</b>', b: '</span><i>out</i>' })
})

test('a double quote in pasted text gives a token no attribute of its own', async ({ editor, page, defect }) => {
  await editor.mount()
  await editor.copy('{ "a": "b title=c" }')
  await editor.content.click()
  const change = await editor.change(() => page.keyboard.press('ControlOrMeta+v'))
  expect(change.jsObject).toEqual({ a: 'b title=c' })
  defect('markup-not-escaped')
  expect(await strangers(editor)).toEqual(nothing)
})

test('a colour with a double quote or a tag in it stays a colour', async ({ editor, defect }) => {
  await editor.mount({ placeholder: { k: 's', n: 1 }, colors: { string: 'red" title="x', number: 'red"><i>out</i><i title="' } })
  defect('markup-not-escaped')
  expect(await strangers(editor)).toEqual(nothing)
})

test('a colour may carry a declaration', async ({ editor }) => {
  await editor.mount({ placeholder: { k: 's' }, colors: { keys: 'red;font-weight:bold' } })
  expect(await strangers(editor)).toEqual(nothing)
  const weight = await editor.content.evaluate((content) => getComputedStyle(content.querySelector('span[type="key"]')).fontWeight)
  expect(weight).toBe('700')
})
