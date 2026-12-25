/*
 * The column of line numbers beside the content.
 */
'use strict'

const { expect, test } = require('../lib/suite.cjs')

/**
 * For each line of the content, how far its first node is below its number, in pixels.
 * Zero when a number is beside its line; `null` for a line that has no number.
 */
const distances = (page) =>
  page.evaluate(() => {
    const content = window.harness.content()
    const labels = Array.from(document.querySelectorAll('[name="labels"] > div'))
    const starts = [content.firstChild, ...Array.from(content.querySelectorAll(':scope > br'), (lineBreak) => lineBreak.nextSibling)]
    const topOf = (node) => {
      const range = document.createRange()
      range.selectNode(node)
      return range.getClientRects()[0].top
    }
    const offset = topOf(starts[0]) - labels[0].getBoundingClientRect().top
    return starts.map((node, index) =>
      labels[index] ? Math.round(topOf(node) - labels[index].getBoundingClientRect().top - offset) : null
    )
  })

const scrollToEnd = (editor) =>
  editor.content.evaluate((content) => {
    content.scrollTop = content.scrollHeight
    return window.harness.afterNextPaint()
  })

test('each line has its number beside it', async ({ editor, page }) => {
  await editor.mount({ placeholder: { a: 1, list: [1, 2, 3], b: { c: null } } })
  expect(await distances(page)).toEqual(Array(11).fill(0))
})

test('the numbers stay beside their lines after a line that wraps', async ({ editor, page, defect }) => {
  await editor.mount({ placeholder: { a: 1, long: 'word '.repeat(60).trim(), b: 2 } })
  const measured = await distances(page)
  expect(measured.slice(0, 3)).toEqual([0, 0, 0])
  defect('labels-ignore-wrapping')
  expect(measured.slice(3)).toEqual([0, 0])
})

test('the numbers scroll with the content to its end', async ({ editor, page }) => {
  await editor.mount({ placeholder: { items: Array.from({ length: 300 }, (_, index) => index) } })
  await scrollToEnd(editor)
  const measured = await distances(page)
  expect(measured).toHaveLength(304)
  expect(measured.slice(-3)).toEqual([0, 0, 0])
})

test('the numbers scroll to the end of a content whose lines wrap', async ({ editor, page, defect }) => {
  const long = 'word '.repeat(60).trim()
  await editor.mount({ placeholder: { items: Array.from({ length: 60 }, () => long) } })
  await scrollToEnd(editor)
  const measured = await distances(page)
  defect('labels-ignore-wrapping')
  expect(measured.slice(-1)).toEqual([0])
})
