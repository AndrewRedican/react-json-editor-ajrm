#!/usr/bin/env node
/*
 * Run the browser suite against one build of react-json-editor-ajrm: the package is installed
 * from a tarball beside each React, bundled into a page as a consumer's bundler would, and
 * driven in Chromium, Firefox and WebKit through Playwright.
 *
 *   node e2e/browser/run.cjs --package 2.5.14              a published version, from npm
 *   node e2e/browser/run.cjs --package ./candidate.tgz     a packed candidate
 *
 *   --react 18,19          the React majors to run on; default: every environment
 *   --browser chromium     the browsers to run in; default: chromium,firefox,webkit
 *   --only caret           run only the files whose name contains this text
 *   --measure              take the measurements of measure/ in place of running the tests
 *   --record <folder>      write what was observed into this folder; see lib/report.cjs
 *   --reuse                keep what is installed; do not reinstall the environments
 *
 * The browsers themselves are installed once, with Playwright's own command:
 *
 *   cd e2e/browser && npm ci --ignore-scripts && npx playwright install --with-deps chromium firefox webkit
 *
 * Exit code 0 when every test passes. A test that demonstrates a known defect passes while the
 * defect is there and fails once it is gone; see lib/defects.cjs.
 */
'use strict'

const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')

const environments = require('../contract/lib/environments.cjs')

const here = __dirname
const { packageName } = environments

function fail(message) {
  console.error(`browser: ${message}`)
  process.exit(2)
}

function parseArguments(argv) {
  const options = { package: null, react: null, browser: 'chromium,firefox,webkit', only: null, record: null, measure: false, reuse: false }
  for (let index = 0; index < argv.length; index += 1) {
    const name = argv[index]
    if (name === '--reuse' || name === '--measure') options[name.slice(2)] = true
    else if (['--package', '--react', '--browser', '--only', '--record'].includes(name)) {
      options[name.slice(2)] = argv[index + 1]
      index += 1
    } else fail(`unknown argument ${name}`)
  }
  if (!options.package) fail('--package is required: a published version or the path of a packed tarball')
  return options
}

async function main() {
  const options = parseArguments(process.argv.slice(2))
  const { spec, kind } = environments.resolveTarget(options.package)

  // The floor environment, react16.2, is the contract suite's alone.
  const available = environments.available().filter((name) => /^\d+$/.test(name))
  const majors = options.react ? options.react.split(',') : available
  for (const major of majors) if (!available.includes(major)) fail(`no environment for React ${major}`)

  const browsers = options.browser.split(',')
  for (const browser of browsers) if (!['chromium', 'firefox', 'webkit'].includes(browser)) fail(`unknown browser ${browser}`)

  if (!fs.existsSync(path.join(here, 'node_modules', '@playwright', 'test'))) {
    fail('Playwright is not installed; see the head of e2e/browser/run.cjs for the two commands')
  }
  const { buildPage } = require('./lib/build.cjs')
  const report = require('./lib/report.cjs')

  // Install the package beside each React, then bundle a page from each, for both builds of React.
  const build = path.join(here, 'build')
  fs.rmSync(build, { recursive: true, force: true })
  const reacts = []
  let version = null
  let entry = null
  for (const major of majors) {
    if (!options.reuse) {
      try {
        environments.install(major, spec)
      } catch (error) {
        fail(error.message)
      }
    }
    version = environments.installedVersion(major)
    if (!version) fail(`${packageName} is not installed in react${major}; run without --reuse`)
    for (const mode of ['development', 'production']) {
      const built = await buildPage({ environment: environments.environment(major), mode, out: path.join(build, `react${major}-${mode}`) })
      if (mode === 'production') reacts.push({ major, version: built.react })
      entry = built.entry
    }
  }
  const built = { target: { version, kind }, reacts, entry }
  fs.writeFileSync(path.join(build, 'pages.json'), `${JSON.stringify(built, null, 2)}\n`)

  const results = path.join(here, 'results')
  fs.rmSync(results, { recursive: true, force: true })

  console.log(`\n=== ${packageName} ${version} (${kind}), ${options.measure ? 'measurements' : 'browser suite'} ===\n`)
  const args = ['test', '--config', path.join(here, 'playwright.config.cjs')]
  if (options.only) args.push(options.only)
  const run = spawnSync(path.join(here, 'node_modules', '.bin', 'playwright'), args, {
    cwd: here,
    stdio: 'inherit',
    env: { ...process.env, BROWSER_NAMES: browsers.join(','), BROWSER_MEASURE: options.measure ? '1' : '0' },
  })

  const reportFile = path.join(results, 'report.json')
  if (!fs.existsSync(reportFile)) fail('Playwright wrote no report')
  const outcome = report.read(reportFile)

  console.log(`\n=== ${options.measure ? 'measurements' : 'browser suite'}: ${packageName} ${version} (${kind}) ===\n`)
  console.log(report.table(outcome))
  if (options.record) {
    const written = options.measure
      ? report.recordMeasurements({ built, browsers, fragments: path.join(results, 'measurements'), folder: path.resolve(options.record) })
      : report.recordBehaviour({ built, outcome, folder: path.resolve(options.record) })
    console.log(`\nbrowser: wrote ${written.map((file) => path.relative(process.cwd(), file)).join(', ')}`)
  }
  const failed = outcome.projects.filter((project) => project.failed > 0)
  const clean = run.status === 0 && failed.length === 0
  console.log(clean ? '\nbrowser: every project passed' : `\nbrowser: ${failed.length} of ${outcome.projects.length} projects failed`)
  process.exit(clean ? 0 : 1)
}

main()
