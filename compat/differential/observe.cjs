/*
 * Run the package that is installed in one environment over the corpus, and write down what
 * a consumer can observe for each case. Started by run.cjs, once for the oracle and once for
 * the candidate; the two files it writes are then compared.
 *
 *   node observe.cjs <out file> <first case index>
 *
 * A `value` case is mounted as `placeholder`; what is rendered and the instance's state are
 * recorded, then the editor is updated once and what `onChange` receives is recorded. A
 * `text` case is put into an empty editor as the one text node a paste leaves, the editor is
 * updated once, and what `onChange` receives and what is then rendered are recorded.
 *
 * Each case is announced to the parent before it starts, so that a case the engine never
 * returns from can be told from the others and the run can go on after it.
 */
'use strict'

const fs = require('node:fs')
const path = require('node:path')

const harness = require('../../e2e/contract/lib/harness.cjs')
const { cases } = require('../corpus/index.cjs')

const [out, first] = process.argv.slice(2)

harness.installDom()

/** A value as text that keeps what JSON drops: `undefined`, a BigInt, a number that is not finite. */
const written = (value) =>
  JSON.stringify(value, (key, inner) => {
    if (inner === undefined) return { $undefined: true }
    if (typeof inner === 'bigint') return { $bigint: String(inner) }
    if (typeof inner === 'number' && !Number.isFinite(inner)) return { $number: String(inner) }
    if (typeof inner === 'function') return { $function: true }
    return inner
  })

const thrown = (error) => (error instanceof Error ? `${error.name}: ${error.message}` : `${typeof error}: ${String(error)}`)

const values = (reported) => {
  if (reported === undefined) return undefined
  const { plainText, markupText, json, jsObject, lines, error } = reported
  return { plainText, markupText, json, jsObject: written(jsObject), lines, error }
}

function observe(one) {
  const observation = {}
  const changes = []
  const boundary = harness.errorBoundary()
  let editor = null
  try {
    // Versions before 2.5.2 refuse to mount without an `id`; it is given so that they can be observed too.
    const props = { id: 'observed', onChange: (reported) => changes.push(reported) }
    if (one.kind === 'value') props.placeholder = one.input
    editor = harness.mountEditor(props, { wrap: boundary.wrap })
    if (one.kind === 'value' && editor.content) {
      observation.rendered = editor.content.innerHTML
      observation.state = values(editor.instance.state)
    }
    if (editor.content) {
      if (one.kind === 'text') harness.setText(editor.content, one.input)
      harness.flush(() => editor.instance.update())
      observation.reported = values(changes[0])
      observation.reports = changes.length
      if (one.kind === 'text') observation.rendered = editor.content.innerHTML
    }
  } catch (error) {
    observation.thrown = thrown(error)
  }
  if (boundary.caught.length > 0) observation.caught = boundary.caught.map(thrown)
  try {
    if (editor) editor.unmount()
  } catch (error) {
    observation.thrownOnUnmount = thrown(error)
  }
  return observation
}

const all = cases({ large: false })
for (let index = Number(first); index < all.length; index += 1) {
  process.send({ starting: index })
  const observation = observe(all[index])
  fs.appendFileSync(out, `${written({ id: all[index].id, observation })}\n`)
}
process.send({ done: true })
process.exit(0)
