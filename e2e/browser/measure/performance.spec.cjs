/*
 * What a user waits for, at each reference size: for the content to appear, for a key to show,
 * and for the update that follows a pause in typing.
 *
 * Nothing slows the processor down, and each browser is headless; the machine is named in the
 * result. The wait after the last key is the component's default of one second.
 */
'use strict'

const { expect, test } = require('../lib/suite.cjs')
const { documentOfLines, machine, median, middleOf, referenceSizes, round, write } = require('../lib/measure.cjs')

// A larger document is measured fewer times: at the largest size one update takes minutes.
const repetitions = {
  100: { keys: 5, update: 5 },
  1000: { keys: 5, update: 5 },
  10000: { keys: 3, update: 3 },
  50000: { keys: 3, update: 1 },
}
const keysTyped = 3

// A measurement that has no result by then is written down as unfinished, and the size is
// left: the page is still busy, and nothing more can be asked of it.
const patienceSeconds = 300
const unfinished = Symbol('unfinished')
const within = (promise) => {
  let timer
  const late = new Promise((resolve) => {
    timer = setTimeout(() => resolve(unfinished), patienceSeconds * 1000)
  })
  return Promise.race([promise, late]).finally(() => clearTimeout(timer))
}

/** Mount a document of a size and time it; the caret ends half way down, inside a string. */
async function mount(editor, page, lines, props) {
  // The editor of the sample before is taken out first. Firefox takes the focus from it when
  // the page is left, the editor answers a blur with an update, and at the largest size the
  // load below would wait minutes for that update.
  await page.evaluate(() => {
    if (window.harness && window.harness.mounted) window.harness.unmount()
  })
  await editor.open()
  const mounting = page.evaluate(
    async ({ placeholder, root, extra }) => {
      const started = performance.now()
      window.harness.mount({ root, light: true, props: { placeholder, ...extra } })
      const returned = performance.now()
      const painted = await window.harness.afterNextPaint()
      const state = window.harness.state()
      return {
        script: returned - started,
        toPaint: painted - started,
        nodes: window.harness.content().childNodes.length,
        markupBytes: state.markupText.length,
        lines: state.lines - 1,
      }
    },
    { placeholder: documentOfLines(lines), root: editor.root, extra: props }
  )
  const mounted = await within(mounting)
  if (mounted === unfinished) return unfinished
  expect(mounted.lines).toBe(lines)
  await editor.placeCaret(middleOf(lines))
  await page.evaluate(() => {
    window.harness.keys.length = 0
    window.harness.intervalRuns.length = 0
  })
  return mounted
}

/**
 * Keys, one at a time, each timed to the frame that shows it. The update is switched off: at
 * the largest size a key takes about as long to show as the wait lasts, and an update that
 * began between two keys would be timed with them.
 */
async function timeKeys(editor, page, lines) {
  const mounted = await mount(editor, page, lines, { onKeyPressUpdate: false })
  if (mounted === unfinished) return unfinished
  for (let key = 0; key < keysTyped; key += 1) {
    await page.keyboard.type('x')
    const shown = page.waitForFunction(
      (count) => window.harness.keys.length === count && window.harness.keys[count - 1].painted !== null,
      key + 1,
      { timeout: 0 }
    )
    if ((await within(shown)) === unfinished) return unfinished
  }
  const keyToPaint = await page.evaluate(() => window.harness.keys.map((key) => key.painted - key.down))
  return { ...mounted, keyToPaint }
}

/** One key, then the update that the component makes when the wait is over. */
async function timeUpdate(editor, page, lines) {
  if ((await mount(editor, page, lines, {})) === unfinished) return unfinished
  await page.keyboard.type('x')
  const updated = page.waitForFunction(() => window.harness.changes.length > 0 && window.harness.changes[0].painted !== null, null, {
    timeout: 0,
    polling: 200,
  })
  if ((await within(updated)) === unfinished) return unfinished
  const timed = await page.evaluate(() => {
    const { keys, changes, intervalRuns } = window.harness
    const [change] = changes
    // The run of the interval that did the update is the one the report was made in.
    const run = intervalRuns.find(({ started, ended }) => started <= change.at && change.at <= ended)
    return {
      keyToChange: change.at - keys[0].down,
      updateBlocked: run ? run.ended - run.started : null,
      updateToPaint: run ? change.painted - run.started : null,
      parsed: change.parsed,
    }
  })
  expect(timed.parsed).toBe(true)
  return timed
}

for (const lines of referenceSizes) {
  test(`performance at ${lines} lines`, async ({ editor, page, browserName }) => {
    const notFinished = []
    const repeat = async (times, measure, what) => {
      const samples = []
      for (let repetition = 0; repetition < times && notFinished.length === 0; repetition += 1) {
        const sample = await measure(editor, page, lines)
        if (sample === unfinished) notFinished.push(what)
        else samples.push(sample)
      }
      return samples
    }
    const keys = await repeat(repetitions[lines].keys, timeKeys, 'the content and three keys')
    const updates = await repeat(repetitions[lines].update, timeUpdate, 'the update after a key')
    const middle = (samples, pick) => (samples.length === 0 ? null : round(median(samples.map(pick))))
    write(browserName, `performance-${String(lines).padStart(5, '0')}`, {
      lines,
      nodes: keys.length > 0 ? keys[0].nodes : null,
      markupBytes: keys.length > 0 ? keys[0].markupBytes : null,
      repetitions: repetitions[lines],
      // What gave no result in the time allowed; the figures it would have given are null.
      patienceSeconds,
      unfinished: notFinished,
      machine: machine(),
      // Medians, in milliseconds.
      milliseconds: {
        // From the call that mounts the editor to the frame that shows the content.
        mountToPaint: middle(keys, (one) => one.toPaint),
        // Of that, the time the mounting call itself took.
        mountScript: middle(keys, (one) => one.script),
        // From a key going down to the frame that shows its character.
        keyToPaint: middle(
          keys.flatMap((one) => one.keyToPaint),
          (time) => time
        ),
        // From a key going down to the call of onChange; a second of it is the wait.
        keyToChange: middle(updates, (one) => one.keyToChange),
        // How long the update held the page: nothing else runs and no key shows meanwhile.
        updateBlocked: middle(updates, (one) => one.updateBlocked),
        // From the start of the update to the frame that shows the content it rendered.
        updateToPaint: middle(updates, (one) => one.updateToPaint),
      },
      samples: {
        mountToPaint: keys.map((one) => round(one.toPaint)),
        keyToPaint: keys.map((one) => one.keyToPaint.map(round)),
        keyToChange: updates.map((one) => round(one.keyToChange)),
        updateBlocked: updates.map((one) => round(one.updateBlocked)),
        updateToPaint: updates.map((one) => round(one.updateToPaint)),
      },
    })
  })
}
