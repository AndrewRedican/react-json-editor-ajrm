#!/usr/bin/env node
/*
 * Run the contract suite against one build of react-json-editor-ajrm, installed the way a
 * consumer installs it: from a tarball, beside one version of React.
 *
 *   node e2e/contract/run.cjs --package 2.5.14              a published version, from npm
 *   node e2e/contract/run.cjs --package ./candidate.tgz     a packed candidate
 *
 *   --react 16,18        the React majors to run on; default: every react<major> folder
 *   --mode development   development, production, or both (the default)
 *   --only paths         run only the test files whose name contains this text
 *   --reuse              keep what is installed; do not reinstall the environments
 *
 * The suite never loads src/. A candidate is built and packed first:
 *
 *   npm run build:commonjs && npm run build:es && npm run build:copy-files
 *   npm pack ./dist --pack-destination <folder>
 *
 * Exit code 0 when every run passes. A test marked as a known defect passes while the defect
 * is there and fails once it is gone; see lib/defects.cjs.
 */
'use strict'

const fs = require('node:fs')
const path = require('node:path')
const { spawn, spawnSync } = require('node:child_process')

const here = __dirname
const packageName = 'react-json-editor-ajrm'

function parseArguments(argv) {
  const options = { package: null, react: null, mode: 'both', only: null, reuse: false }
  for (let index = 0; index < argv.length; index += 1) {
    const name = argv[index]
    if (name === '--reuse') options.reuse = true
    else if (name === '--package' || name === '--react' || name === '--mode' || name === '--only') {
      options[name.slice(2)] = argv[index + 1]
      index += 1
    } else fail(`unknown argument ${name}`)
  }
  if (!options.package) fail('--package is required: a published version or the path of a packed tarball')
  return options
}

function fail(message) {
  console.error(`contract: ${message}`)
  process.exit(2)
}

function npm(args, cwd) {
  const result = spawnSync('npm', args, { cwd, encoding: 'utf8' })
  if (result.status !== 0) {
    console.error(result.stdout)
    console.error(result.stderr)
    fail(`npm ${args.join(' ')} failed in ${path.relative(process.cwd(), cwd) || '.'}`)
  }
}

function runTests(files, env) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, ['--test', '--test-timeout=60000', '--test-reporter=spec', ...files], {
      env: { ...process.env, ...env },
      stdio: ['ignore', 'pipe', 'inherit'],
    })
    // A test file that never exits would otherwise hold the run for ever.
    const watchdog = setTimeout(() => {
      console.error('contract: the run did not finish within five minutes and was stopped')
      child.kill('SIGKILL')
    }, 5 * 60 * 1000)
    let output = ''
    child.stdout.on('data', (chunk) => {
      output += chunk
      process.stdout.write(chunk)
    })
    child.on('close', (status) => {
      clearTimeout(watchdog)
      const count = (label) => Number((output.match(new RegExp(`^ℹ ${label} (\\d+)$`, 'm')) || [0, 0])[1])
      resolve({
        status,
        tests: count('tests'),
        passed: count('pass'),
        failed: count('fail'),
        skipped: count('skipped'),
        knownDefects: (output.match(/^\s*✔ .*# EXPECTED FAILURE/gm) || []).length,
      })
    })
  })
}

async function main() {
  const options = parseArguments(process.argv.slice(2))

  const asPath = path.resolve(options.package)
  const isTarball = fs.existsSync(asPath) && fs.statSync(asPath).isFile()
  const spec = isTarball ? asPath : `${packageName}@${options.package}`
  const kind = isTarball ? 'candidate' : 'published'

  const available = fs
    .readdirSync(here)
    .filter((name) => /^react\d+$/.test(name))
    .map((name) => name.slice('react'.length))
    .sort((a, b) => Number(a) - Number(b))
  const majors = options.react ? options.react.split(',') : available
  for (const major of majors) if (!available.includes(major)) fail(`no environment for React ${major}`)

  const modes = options.mode === 'both' ? ['development', 'production'] : [options.mode]
  for (const mode of modes) if (!['development', 'production'].includes(mode)) fail(`unknown mode ${mode}`)

  const files = fs
    .readdirSync(path.join(here, 'tests'))
    .filter((name) => name.endsWith('.test.cjs') && (!options.only || name.includes(options.only)))
    .sort()
    .map((name) => path.join(here, 'tests', name))
  if (files.length === 0) fail('no test file matches')

  const rows = []
  for (const major of majors) {
    const environment = path.join(here, `react${major}`)
    if (!options.reuse) {
      npm(['ci', '--ignore-scripts', '--no-audit', '--no-fund'], environment)
      npm(['install', '--no-save', '--ignore-scripts', '--no-audit', '--no-fund', spec], environment)
    }
    const installed = path.join(environment, 'node_modules', packageName, 'package.json')
    if (!fs.existsSync(installed)) fail(`${packageName} is not installed in react${major}; run without --reuse`)
    const version = JSON.parse(fs.readFileSync(installed, 'utf8')).version

    for (const mode of modes) {
      console.log(`\n=== ${packageName} ${version} (${kind}), React ${major}, ${mode} ===\n`)
      const result = await runTests(files, { CONTRACT_ENV: environment, CONTRACT_KIND: kind, NODE_ENV: mode })
      rows.push({ major, mode, version, ...result })
    }
  }

  console.log(`\n=== contract suite: ${packageName} ${rows[0].version} (${kind}) ===\n`)
  console.log('React  mode         tests  pass  fail  skipped  known defects')
  for (const row of rows) {
    const cells = [row.major.padEnd(5), row.mode.padEnd(11), String(row.tests).padStart(5), String(row.passed).padStart(4)]
    cells.push(String(row.failed).padStart(4), String(row.skipped).padStart(7), String(row.knownDefects).padStart(13))
    console.log(cells.join('  '))
  }
  const failed = rows.filter((row) => row.status !== 0)
  console.log(failed.length === 0 ? '\ncontract: every run passed' : `\ncontract: ${failed.length} of ${rows.length} runs failed`)
  process.exit(failed.length === 0 ? 0 : 1)
}

main()
