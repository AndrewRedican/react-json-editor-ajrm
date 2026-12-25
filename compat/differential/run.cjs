#!/usr/bin/env node
/*
 * The differential test: run the oracle and a candidate over the corpus and hold every
 * difference against the intentional-delta ledger.
 *
 *   node compat/differential/run.cjs --candidate ./candidate.tgz
 *
 *   --candidate <tarball or version>  what to compare; a tarball packed from dist/
 *   --oracle <version>                what to compare it with; default: the ledger's oracle
 *   --react 18                        the React environment to observe in; default 18
 *   --save <folder>                   keep both sets of observations and the differences there
 *   --render                          write INTENTIONAL-DELTAS.md from the ledger, and stop
 *
 * Both packages are installed, one after the other, into an environment of the contract
 * suite, and observed there by observe.cjs. Exit code 0 when every difference is in the
 * ledger and every entry of the ledger is borne out by a difference; 1 otherwise.
 */
'use strict'

const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { fork } = require('node:child_process')

const environments = require('../../e2e/contract/lib/environments.cjs')
const { cases } = require('../corpus/index.cjs')
const ledgers = require('./ledger.cjs')

// An engine that has not come back from one case by then is taken not to come back.
const patienceSeconds = 20

function fail(message) {
  console.error(`differential: ${message}`)
  process.exit(2)
}

function parseArguments(argv) {
  const options = { candidate: null, oracle: null, react: '18', save: null, render: false }
  for (let index = 0; index < argv.length; index += 1) {
    const name = argv[index]
    if (name === '--render') options.render = true
    else if (['--candidate', '--oracle', '--react', '--save'].includes(name)) {
      options[name.slice(2)] = argv[index + 1]
      index += 1
    } else fail(`unknown argument ${name}`)
  }
  return options
}

/** Observe the package installed in an environment over the whole corpus. */
function observe(environment, kind, out, total) {
  fs.writeFileSync(out, '')
  const hung = []
  return new Promise((resolve, reject) => {
    const start = (first) => {
      const child = fork(path.join(__dirname, 'observe.cjs'), [out, String(first)], {
        env: { ...process.env, CONTRACT_ENV: environment, CONTRACT_KIND: kind, NODE_ENV: 'production' },
        stdio: ['ignore', 'ignore', 'inherit', 'ipc'],
      })
      let current = first
      let finished = false
      let watchdog = null
      const giveUp = () => {
        finished = true
        child.kill('SIGKILL')
        hung.push(current)
        fs.appendFileSync(out, `${JSON.stringify({ index: current, observation: { neverReturned: true } })}\n`)
        if (current + 1 < total) start(current + 1)
        else resolve(hung)
      }
      child.on('message', (message) => {
        clearTimeout(watchdog)
        if (message.done) {
          finished = true
          resolve(hung)
          return
        }
        current = message.starting
        watchdog = setTimeout(giveUp, patienceSeconds * 1000)
      })
      child.on('exit', (status) => {
        clearTimeout(watchdog)
        if (!finished) reject(new Error(`the observer stopped at case ${current} with status ${status}`))
      })
    }
    start(0)
  })
}

/** The observations of a file, by case id, in the order of the corpus. */
function readObservations(file, ids) {
  const byId = new Map()
  for (const line of fs.readFileSync(file, 'utf8').split('\n').filter(Boolean)) {
    const { id, index, observation } = JSON.parse(line)
    byId.set(id === undefined ? ids[index] : id, observation)
  }
  return byId
}

/** The fields of two observations that are not equal, as dotted paths. */
function fieldsThatDiffer(before, after, prefix = '') {
  if (JSON.stringify(before) === JSON.stringify(after)) return []
  const plain = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
  if (!plain(before) || !plain(after)) return [prefix || 'observation']
  const keys = Array.from(new Set([...Object.keys(before), ...Object.keys(after)]))
  return keys.flatMap((key) => fieldsThatDiffer(before[key], after[key], prefix ? `${prefix}.${key}` : key))
}

async function main() {
  const options = parseArguments(process.argv.slice(2))
  const ledger = ledgers.read()

  if (options.render) {
    fs.writeFileSync(ledgers.viewFile, ledgers.render(ledger))
    console.log(`differential: wrote ${path.relative(process.cwd(), ledgers.viewFile)}`)
    return
  }
  if (!options.candidate) fail('--candidate is required: the path of a tarball packed from dist/')
  if (!environments.available().includes(options.react)) fail(`no environment for React ${options.react}`)

  const all = cases({ large: false })
  const ids = all.map(({ id }) => id)
  const unknown = ledger.deltas.flatMap((entry) => entry.cases.filter((id) => !ids.includes(id)).map((id) => `"${id}" in "${entry.id}"`))
  if (unknown.length > 0) fail(`the ledger names cases the corpus does not have: ${unknown.join(', ')}`)

  const folder = options.save ? path.resolve(options.save) : fs.mkdtempSync(path.join(os.tmpdir(), 'differential-'))
  fs.mkdirSync(folder, { recursive: true })
  const environment = environments.environment(options.react)

  const sides = {}
  for (const [side, value] of [
    ['oracle', options.oracle || ledger.oracle],
    ['candidate', options.candidate],
  ]) {
    const { spec, kind } = environments.resolveTarget(value)
    try {
      environments.install(options.react, spec)
    } catch (error) {
      fail(error.message)
    }
    const version = environments.installedVersion(options.react)
    const out = path.join(folder, `${side}.jsonl`)
    const hung = await observe(environment, kind, out, all.length)
    sides[side] = { version, kind, observations: readObservations(out, ids), hung }
    console.log(
      `differential: observed ${side} ${version} (${kind}) over ${all.length} cases${hung.length > 0 ? `; ${hung.length} never returned` : ''}`
    )
  }

  const differences = []
  for (const id of ids) {
    const [before, after] = [sides.oracle.observations.get(id), sides.candidate.observations.get(id)]
    if (before === undefined || after === undefined) fail(`no observation of ${id}`)
    const fields = fieldsThatDiffer(before, after)
    if (fields.length > 0) differences.push({ id, fields, before, after })
  }
  const { listed, unlisted, stale } = ledgers.check(
    differences.map(({ id }) => id),
    ledger
  )
  if (options.save) fs.writeFileSync(path.join(folder, 'differences.json'), `${JSON.stringify(differences, null, 2)}\n`)
  else fs.rmSync(folder, { recursive: true, force: true })

  console.log(
    `\n=== differential: ${sides.candidate.version} (${sides.candidate.kind}) against ${sides.oracle.version}, React ${options.react} ===\n`
  )
  console.log(`  ${all.length} cases; ${all.length - differences.length} the same, ${differences.length} different`)
  console.log(`  ${listed.length} of the differences are in the ledger (${ledger.deltas.length} entries), ${unlisted.length} are not`)
  for (const { id, fields } of differences.filter((one) => unlisted.includes(one.id)).slice(0, 25))
    console.log(`    not in the ledger: ${id} (${fields.join(', ')})`)
  if (unlisted.length > 25) console.log(`    … and ${unlisted.length - 25} more`)
  for (const { entry, cases: gone } of stale)
    console.log(
      `  the entry "${entry}" claims ${gone.length} case(s) that no longer differ: ${gone.slice(0, 10).join(', ')}${gone.length > 10 ? ', …' : ''}`
    )
  if (unlisted.length > 0 && !options.save) console.log('\n  run again with --save <folder> to read each difference in differences.json')
  const ok = unlisted.length === 0 && stale.length === 0
  if (ok) console.log('\ndifferential: every difference is in the ledger, and every entry of the ledger is borne out')
  if (unlisted.length > 0)
    console.log('\ndifferential: FAILED; a difference is a regression until compat/intentional-deltas.json has an entry for it')
  if (stale.length > 0)
    console.log('\ndifferential: FAILED; an entry that no difference bears out must leave compat/intentional-deltas.json')
  process.exit(ok ? 0 : 1)
}

main().catch((error) => fail(error.stack || String(error)))
