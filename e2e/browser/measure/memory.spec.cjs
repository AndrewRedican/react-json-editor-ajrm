/*
 * What a document costs in memory, at each reference size. Only Chromium tells: its debugging
 * protocol gives the size of the script heap after a collection and the number of DOM nodes.
 * Firefox and WebKit give a page nothing to measure with.
 */
'use strict'

const { expect, test } = require('../lib/suite.cjs')
const { documentOfLines, middleOf, referenceSizes, round, write } = require('../lib/measure.cjs')

const megabytes = (bytes) => round(bytes / 2 ** 20)

for (const lines of referenceSizes) {
  test(`memory at ${lines} lines`, async ({ editor, page, context, browserName }) => {
    test.skip(browserName !== 'chromium', 'only Chromium reports the heap of a page')
    const client = await context.newCDPSession(page)
    await client.send('Performance.enable')
    const read = async () => {
      await client.send('HeapProfiler.collectGarbage')
      const { metrics } = await client.send('Performance.getMetrics')
      const value = (name) => metrics.find((metric) => metric.name === name).value
      return { heap: value('JSHeapUsedSize'), nodes: value('Nodes') }
    }

    await editor.open()
    const empty = await read()
    await editor.start({ placeholder: documentOfLines(lines), waitAfterKeyPress: 1000 }, { light: true })
    const sizes = await page.evaluate(() => ({
      markup: window.harness.state().markupText.length,
      text: window.harness.content().textContent.length,
    }))
    const shown = await read()

    // One edit and its update: the state then holds the text and the parsed value as well.
    await editor.placeCaret(middleOf(lines))
    await page.keyboard.type('x')
    await page.waitForFunction(() => window.harness.changes.length > 0 && window.harness.changes[0].painted !== null, null, {
      timeout: 0,
      polling: 200,
    })
    const edited = await read()
    expect(edited.nodes).toBeGreaterThan(empty.nodes)

    write(browserName, `memory-${String(lines).padStart(5, '0')}`, {
      lines,
      markupCharacters: sizes.markup,
      textCharacters: sizes.text,
      // Above the page with no editor in it, after a collection.
      afterMount: { heapMb: megabytes(shown.heap - empty.heap), domNodes: shown.nodes - empty.nodes },
      afterOneUpdate: { heapMb: megabytes(edited.heap - empty.heap), domNodes: edited.nodes - empty.nodes },
    })
  })
}
