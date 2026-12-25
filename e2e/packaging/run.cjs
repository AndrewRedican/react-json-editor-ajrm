#!/usr/bin/env node
/*
 * Run the packaging fixtures against one build of react-json-editor-ajrm: each fixture is a
 * small consumer with its own toolchain and lockfile; the package is installed into it from
 * a tarball, the consumer is built or its tests are run, and the result is checked.
 *
 *   node e2e/packaging/run.cjs --package 2.5.14              a published version, from npm
 *   node e2e/packaging/run.cjs --package ./candidate.tgz     a packed candidate
 *
 *   --only webpack         only the fixtures whose name contains this text
 *   --record <file>        write which fixtures work into this file, and its table beside it
 *   --floor <file>         compare with a recorded file: a fixture that worked there must work
 *   --reuse                keep what is installed in each fixture; install only the package
 *   --work <folder>        where the fixtures are copied to and built; it must be outside this
 *                          repository, and by default is in the system's temporary directory
 *
 * A fixture is never built where it is kept. Inside this repository a module that the
 * package needs and fails to declare would be found in the repository's own node_modules,
 * and a broken tarball would pass.
 *
 * Third-party toolchains run here. Install scripts stay off, nothing is given a credential,
 * and a build's own telemetry is switched off.
 *
 * Exit code 0 when every fixture works, or, with --floor, when every fixture that worked in
 * the recorded file still works.
 */
'use strict'

const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { spawnSync } = require('node:child_process')

const here = __dirname
const fixturesFolder = path.join(here, 'fixtures')
const packageName = 'react-json-editor-ajrm'
const minutes = 60 * 1000
const outputs = ['dist', 'build', '.next']

function fail(message) {
  console.error(`packaging: ${message}`)
  process.exit(2)
}

function parseArguments(argv) {
  const options = {
    package: null,
    only: null,
    record: null,
    floor: null,
    reuse: false,
    work: path.join(os.tmpdir(), `${packageName}-packaging`),
  }
  for (let index = 0; index < argv.length; index += 1) {
    const name = argv[index]
    if (name === '--reuse') options.reuse = true
    else if (['--package', '--only', '--record', '--floor', '--work'].includes(name)) {
      options[name.slice(2)] = argv[index + 1]
      index += 1
    } else fail(`unknown argument ${name}`)
  }
  if (!options.package) fail('--package is required: a published version or the path of a packed tarball')
  options.work = path.resolve(options.work)
  return options
}

/** Refuse a work folder from which Node or a bundler could reach somebody else's node_modules. */
function refuseSharedModules(work) {
  for (let folder = work; ; folder = path.dirname(folder)) {
    if (fs.existsSync(path.join(folder, 'node_modules')))
      fail(
        `${work} is no place to build the fixtures: ${path.join(folder, 'node_modules')} would be found from it. Give another with --work`
      )
    if (folder === path.dirname(folder)) return
  }
}

/** Copy a fixture's own files to the work folder and return where it is now. */
function place(name, options) {
  const from = path.join(fixturesFolder, name)
  const to = path.join(options.work, name)
  if (!options.reuse) fs.rmSync(to, { recursive: true, force: true })
  fs.mkdirSync(to, { recursive: true })
  for (const entry of fs.readdirSync(from)) {
    if (!['node_modules', ...outputs].includes(entry)) fs.cpSync(path.join(from, entry), path.join(to, entry), { recursive: true })
  }
  return to
}

/** What the fixtures' toolchains are given of the caller's environment: no more than they need. */
const environment = () => ({
  PATH: process.env.PATH,
  HOME: process.env.HOME,
  CI: 'true',
  NEXT_TELEMETRY_DISABLED: '1',
  DISABLE_OPENCOLLECTIVE: '1',
  ADBLOCK: '1',
  ...(process.env.npm_config_cache ? { npm_config_cache: process.env.npm_config_cache } : {}),
})

function run(command, args, cwd, timeout) {
  const result = spawnSync(command, args, { cwd, encoding: 'utf8', env: environment(), timeout, maxBuffer: 64 * 2 ** 20 })
  return {
    ok: result.status === 0,
    output: `${result.stdout || ''}\n${result.stderr || ''}`,
    timedOut: result.error && result.error.code === 'ETIMEDOUT',
  }
}

/** The line of a failed command's output that says what went wrong, as well as one line can. */
function reason(output) {
  const lines = output
    .split('\n')
    .map((line) => line.replace(/\u001b\[[0-9;]*m/g, '').trim())
    .filter(Boolean)
  const telling = lines.find(
    (line) =>
      /\b(error|cannot|can't|could not|failed|unexpected|not found|is not)\b/i.test(line) &&
      !/^npm (warn|notice)/i.test(line) &&
      !/^> /.test(line)
  )
  return (telling || lines[lines.length - 1] || 'no output').slice(0, 220)
}

async function runFixture(name, spec, options) {
  const { checkBundle, checkHtml } = require('./lib/check.cjs')
  const folder = place(name, options)
  const manifest = JSON.parse(fs.readFileSync(path.join(folder, 'package.json'), 'utf8'))
  const { fixture } = manifest

  if (!options.reuse || !fs.existsSync(path.join(folder, 'node_modules'))) {
    const installed = run('npm', ['ci', '--ignore-scripts', '--no-audit', '--no-fund'], folder, 15 * minutes)
    if (!installed.ok) return { works: false, stage: 'install of the fixture', detail: reason(installed.output) }
  }
  const added = run('npm', ['install', '--no-save', '--ignore-scripts', '--no-audit', '--no-fund', spec], folder, 10 * minutes)
  if (!added.ok) return { works: false, stage: 'install of the package', detail: reason(added.output) }
  const version = JSON.parse(fs.readFileSync(path.join(folder, 'node_modules', packageName, 'package.json'), 'utf8')).version

  for (const output of outputs) fs.rmSync(path.join(folder, output), { recursive: true, force: true })
  const script = fixture.kind === 'command' ? fixture.command : 'build'
  const built = run('npm', ['run', script], folder, 15 * minutes)
  if (!built.ok)
    return {
      works: false,
      version,
      stage: fixture.kind === 'command' ? 'the tests' : 'build',
      detail: built.timedOut ? 'no result in fifteen minutes' : reason(built.output),
      output: built.output,
    }
  if (fixture.kind === 'command') return { works: true, version, stage: 'the tests', detail: "the consumer's tests pass" }

  const checked = fixture.kind === 'html' ? checkHtml(folder, fixture) : await checkBundle(folder, fixture)
  return { works: checked.ok, version, stage: 'check', detail: checked.detail }
}

const cell = (text) => String(text).replace(/\|/g, '\\|')

function render(recorded) {
  const lines = [`# Which consumers work with react-json-editor-ajrm ${recorded.package}`, '']
  lines.push(
    'Written by `e2e/packaging/run.cjs --record`; do not edit it. One row for each fixture of',
    '`e2e/packaging/fixtures/`: a small consumer with the toolchain its row names.',
    ''
  )
  lines.push('| Fixture | The consumer | Works | What happened |', '| --- | --- | --- | --- |')
  for (const [name, row] of Object.entries(recorded.fixtures))
    lines.push(
      `| \`${name}\` | ${cell(row.consumer)} | ${row.works ? 'yes' : '**no**'} | ${row.works ? cell(row.detail) : `At ${row.stage}: ${cell(row.detail)}`} |`
    )
  return `${lines.join('\n')}\n`
}

async function main() {
  const options = parseArguments(process.argv.slice(2))
  const asPath = path.resolve(options.package)
  const isTarball = fs.existsSync(asPath) && fs.statSync(asPath).isFile()
  const spec = isTarball ? asPath : `${packageName}@${options.package}`

  if (!fs.existsSync(path.join(here, 'node_modules', 'jsdom'))) {
    const installed = run('npm', ['ci', '--ignore-scripts', '--no-audit', '--no-fund'], here, 10 * minutes)
    if (!installed.ok) fail(`could not install the runner's own dependencies\n${installed.output}`)
  }

  const names = fs
    .readdirSync(fixturesFolder)
    .filter((name) => fs.existsSync(path.join(fixturesFolder, name, 'package.json')) && (!options.only || name.includes(options.only)))
    .sort()
  if (names.length === 0) fail('no fixture matches')
  refuseSharedModules(options.work)

  const recorded = { package: null, kind: isTarball ? 'candidate' : 'published', node: process.versions.node, fixtures: {} }
  for (const name of names) {
    process.stdout.write(`packaging: ${name} … `)
    const started = Date.now()
    const result = await runFixture(name, spec, options)
    const { description } = JSON.parse(fs.readFileSync(path.join(fixturesFolder, name, 'package.json'), 'utf8'))
    console.log(`${result.works ? 'works' : `DOES NOT WORK (${result.stage})`} in ${Math.round((Date.now() - started) / 1000)} s`)
    if (!result.works) console.log(`    ${result.detail}`)
    if (result.version) recorded.package = result.version
    recorded.fixtures[name] = { consumer: description, works: result.works, stage: result.stage, detail: result.detail }
    if (result.output && process.env.PACKAGING_VERBOSE) console.log(result.output)
  }

  const width = Math.max(...names.map((name) => name.length))
  console.log(`\n=== packaging fixtures: ${packageName} ${recorded.package} (${recorded.kind}) ===\n`)
  for (const name of names)
    console.log(`${name.padEnd(width)}  ${recorded.fixtures[name].works ? 'works' : 'no   '}  ${recorded.fixtures[name].detail}`)

  if (options.record) {
    const file = path.resolve(options.record)
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, `${JSON.stringify(recorded, null, 2)}\n`)
    const view = file.replace(/\.json$/, '.md')
    fs.writeFileSync(view, render(recorded))
    console.log(`\npackaging: wrote ${path.relative(process.cwd(), file)} and ${path.relative(process.cwd(), view)}`)
  }

  let broken = names.filter((name) => !recorded.fixtures[name].works)
  if (options.floor) {
    const floor = JSON.parse(fs.readFileSync(path.resolve(options.floor), 'utf8'))
    const unknown = names.filter((name) => !floor.fixtures[name])
    if (unknown.length > 0) fail(`the recorded file has no row for ${unknown.join(', ')}; record it again`)
    const gained = names.filter((name) => recorded.fixtures[name].works && !floor.fixtures[name].works)
    broken = broken.filter((name) => floor.fixtures[name].works)
    console.log(`\npackaging: against ${floor.package}: ${broken.length} consumer(s) that worked no longer work`)
    for (const name of broken) console.log(`    ${name}`)
    if (gained.length > 0)
      console.log(
        `packaging: ${gained.length} consumer(s) work that did not: ${gained.join(', ')}. Record the file again to hold on to that`
      )
  } else {
    console.log(`\npackaging: ${names.length - broken.length} of ${names.length} consumers work`)
  }
  process.exit(broken.length === 0 ? 0 : 1)
}

main().catch((error) => fail(error.stack || String(error)))
