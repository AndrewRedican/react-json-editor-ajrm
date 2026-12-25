/*
 * The test corpus: the inputs every engine of the editor is run over, so that two engines,
 * or two versions, can be compared input by input.
 *
 *   const { cases } = require('./compat/corpus/index.cjs')
 *   for (const { id, kind, input } of cases()) …
 *
 * A case is `{ id, source, kind, input }`:
 *
 *   kind 'text'   `input` is the content as a user leaves it, typed or pasted
 *   kind 'value'  `input` is a value passed as `placeholder`
 *
 * and, by source:
 *
 *   'issues'       `issues`, the numbers of the issues the input comes from
 *   'conformance'  `file`, `bytes` (the file as it is) and `expectation`: what a parser of
 *                  strict JSON does with it, `accept`, `reject` or `either`; `wellFormed` is
 *                  false where the bytes are not UTF-8 and `input` holds replacement characters
 *   'generated'    nothing more
 *
 * `large` is true on a text of more than 10,000 characters. An engine whose cost grows with
 * the square of the input can be asked to leave those: `cases({ large: false })`.
 */
'use strict'

const fs = require('node:fs')
const path = require('node:path')

const { generate } = require('./generate.cjs')
const issues = require('./issues.cjs')

const conformanceFolder = path.join(__dirname, 'conformance', 'test_parsing')
const expectations = { y: 'accept', n: 'reject', i: 'either' }
const largeFrom = 10000

function conformance() {
  const strict = new TextDecoder('utf-8', { fatal: true })
  const lenient = new TextDecoder('utf-8')
  return fs
    .readdirSync(conformanceFolder)
    .sort()
    .map((file) => {
      const bytes = fs.readFileSync(path.join(conformanceFolder, file))
      let wellFormed = true
      try {
        strict.decode(bytes)
      } catch {
        wellFormed = false
      }
      return {
        id: `conformance-${path.basename(file, '.json')}`,
        source: 'conformance',
        kind: 'text',
        input: lenient.decode(bytes),
        file,
        bytes,
        expectation: expectations[file[0]],
        wellFormed,
      }
    })
}

/**
 * Every case of the corpus: the issues first, then the conformance files, then the generated
 * cases. The order and the ids are stable.
 *
 * @param {object} [options]
 * @param {boolean} [options.large] False to leave out the texts of more than 10,000 characters.
 * @returns {object[]}
 */
function cases({ large = true } = {}) {
  const all = [
    ...issues.map((one) => ({ ...one, source: 'issues' })),
    ...conformance(),
    ...generate().map((one) => ({ ...one, source: 'generated' })),
  ].map((one) => ({ ...one, large: one.kind === 'text' && one.input.length > largeFrom }))
  return large ? all : all.filter((one) => !one.large)
}

module.exports = { cases, conformanceFolder }
