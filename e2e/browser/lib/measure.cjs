/*
 * What the measurements of measure/ share: where a result is written, the documents of the
 * reference sizes, and the machine the numbers were taken on.
 */
'use strict'

const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

/** The sizes every measurement of cost is taken at, in lines of displayed content. */
const referenceSizes = [100, 1000, 10000, 50000]

/**
 * A value that the editor displays in exactly this many lines: a list of small records, with
 * single values in front to make up the count.
 */
function documentOfLines(lines) {
  // Four lines frame the list (`{`, `items: [`, `]`, `}`), and each record takes five.
  const records = Math.floor((lines - 4) / 5)
  const document = {}
  for (let index = 0; index < lines - 4 - 5 * records; index += 1) document[`pad${index}`] = index
  document.items = Array.from({ length: records }, (_, id) => ({ id, name: `item ${id}`, ok: true }))
  return document
}

/** A text inside the document of a size, about half way down, to put the caret after. */
const middleOf = (lines) => `'item ${Math.floor((lines - 4) / 10)}`

const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b)
  const half = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 1 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2
}

const round = (value) => Math.round(value * 10) / 10

/** The machine, for the head of a result: numbers of cost mean nothing without it. */
const machine = () => ({
  cpu: os.cpus()[0].model.trim(),
  cores: os.cpus().length,
  memoryGb: Math.round(os.totalmem() / 2 ** 30),
  platform: `${os.type()} ${os.release()}`,
})

/** Write one measurement's result where run.cjs gathers them from. */
function write(browserName, name, result) {
  const folder = path.join(__dirname, '..', 'results', 'measurements', browserName)
  fs.mkdirSync(folder, { recursive: true })
  fs.writeFileSync(path.join(folder, `${name}.json`), `${JSON.stringify(result, null, 2)}\n`)
}

module.exports = { documentOfLines, machine, median, middleOf, referenceSizes, round, write }
