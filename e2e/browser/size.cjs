#!/usr/bin/env node
/*
 * Measure what the documented imports of react-json-editor-ajrm cost a consumer, and hold a
 * candidate to the record: the package is installed from a tarball into an environment of
 * the contract suite, and the two imports of the README are bundled and minified from there
 * with React left out. See lib/size.cjs.
 *
 *   node e2e/browser/size.cjs --package ./candidate.tgz     a packed candidate, held to size.json
 *   node e2e/browser/size.cjs --package 2.5.14 --record     write size.json from a published version
 *
 *   --react 18     the environment to install into; React itself is not bundled
 *   --reuse        keep what is installed; do not reinstall the environment
 *
 * esbuild is the browser suite's own: cd e2e/browser && npm ci --ignore-scripts
 *
 * Exit code 0 when the bundle is within the record's tolerance, 1 when it is over.
 */
'use strict'

const fs = require('node:fs')
const path = require('node:path')

const environments = require('../contract/lib/environments.cjs')
const { measure, verdict } = require('./lib/size.cjs')

const recordFile = path.join(__dirname, 'size.json')
const { packageName } = environments

function fail(message) {
  console.error(`bundle size: ${message}`)
  process.exit(2)
}

function parseArguments(argv) {
  const options = { package: null, react: '18', reuse: false, record: false }
  for (let index = 0; index < argv.length; index += 1) {
    const name = argv[index]
    if (name === '--reuse' || name === '--record') options[name.slice(2)] = true
    else if (name === '--package' || name === '--react') {
      options[name.slice(2)] = argv[index + 1]
      index += 1
    } else fail(`unknown argument ${name}`)
  }
  if (!options.package) fail('--package is required: a published version or the path of a packed tarball')
  return options
}

const installed = (environment, name) =>
  JSON.parse(fs.readFileSync(path.join(environment, 'node_modules', name, 'package.json'), 'utf8')).version

async function main() {
  const options = parseArguments(process.argv.slice(2))
  const { spec, kind } = environments.resolveTarget(options.package)
  if (!environments.available().includes(options.react)) fail(`no environment for React ${options.react}`)
  if (options.record && kind !== 'published') fail('the record is made from a published version, never from a candidate')
  if (!fs.existsSync(path.join(__dirname, 'node_modules', 'esbuild')))
    fail('esbuild is not installed; see the head of e2e/browser/size.cjs')

  const environment = environments.environment(options.react)
  if (!options.reuse) {
    try {
      environments.install(options.react, spec)
    } catch (error) {
      fail(error.message)
    }
  }
  const version = environments.installedVersion(options.react)
  if (!version) fail(`${packageName} is not installed in react${options.react}; run without --reuse`)

  const measured = await measure(environment)
  const tools = {
    esbuild: installed(__dirname, 'esbuild'),
    '@babel/runtime': installed(environment, '@babel/runtime'),
    node: process.versions.node,
  }

  if (options.record) {
    const tolerance = fs.existsSync(recordFile) ? JSON.parse(fs.readFileSync(recordFile, 'utf8')).tolerance : 0.05
    fs.writeFileSync(recordFile, `${JSON.stringify({ package: version, ...measured, tolerance, with: tools }, null, 2)}\n`)
    console.log(`bundle size: recorded ${packageName} ${version}: ${measured.minified} bytes minified, ${measured.gzip} gzipped`)
    return
  }

  const record = JSON.parse(fs.readFileSync(recordFile, 'utf8'))
  const { limits, over } = verdict(measured, record)
  console.log(`### The bundle of the documented imports, ${packageName} ${version} (${kind})\n`)
  console.log(`| | ${record.package} | Allowed | This build |`)
  console.log('| --- | --- | --- | --- |')
  console.log(`| Minified, bytes | ${record.minified} | ${limits.minified} | ${measured.minified} |`)
  console.log(`| Minified and gzipped, bytes | ${record.gzip} | ${limits.gzip} | ${measured.gzip} |`)
  console.log(`\nesbuild ${tools.esbuild}, @babel/runtime ${tools['@babel/runtime']}, Node ${tools.node}; React is not bundled.`)
  for (const sentence of over) console.error(`bundle size: ${sentence}`)
  process.exit(over.length === 0 ? 0 : 1)
}

main().catch((error) => fail(error.message))
