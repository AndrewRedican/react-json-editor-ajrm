/*
 * Bundle the page of the browser suite: one folder per React and build mode, holding
 *
 *   bundle.js     React, the package under test and page/harness.js
 *   index.html    the page with an empty host
 *   hydrate.html  the page with the markup a server rendered into the host
 *
 * React and the package are resolved from a consumer project (an environment of the contract
 * suite, where the runner installed the package from a tarball), and bundled as a consumer's
 * bundler would: the `module` field is honoured and nothing in node_modules is transpiled.
 */
'use strict'

const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const esbuild = require('esbuild')

const packageName = 'react-json-editor-ajrm'
const pageFolder = path.join(__dirname, '..', 'page')

const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'))

const html = ({ title, host }) => `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>${title}</title>
  </head>
  <body>
    <button id="before" type="button">before the editor</button>
    <button id="open-window" type="button">open a window</button>
    <p id="outside">text outside the editor</p>
    <div id="app">${host}</div>
    <button id="after" type="button">after the editor</button>
    <textarea id="clipboard" rows="2" cols="40" aria-label="clipboard reader"></textarea>
    <script src="bundle.js"></script>
  </body>
</html>
`

/**
 * Build the page for one React and one build mode.
 *
 * @param {object} options
 * @param {string} options.environment The consumer project that holds React and the package.
 * @param {'development' | 'production'} options.mode Which build of React the page loads.
 * @param {string} options.out The folder to write into.
 * @returns {Promise<{ react: string, package: string, entry: string, bytes: number }>}
 */
async function buildPage({ environment, mode, out }) {
  const modules = path.join(environment, 'node_modules')
  const versions = {
    react: readJson(path.join(modules, 'react', 'package.json')).version,
    package: readJson(path.join(modules, packageName, 'package.json')).version,
    mode,
  }
  const hasClient = Number(versions.react.split('.')[0]) >= 18

  // The entry is resolved from the consumer project, so `react` and the package are the ones
  // installed there and never the ones this repository builds with.
  const entry = `
    import React from 'react'
    import * as ReactDOM from 'react-dom'
    ${hasClient ? "import * as ReactDOMClient from 'react-dom/client'" : 'const ReactDOMClient = null'}
    import JSONInput from '${packageName}'
    import locale from '${packageName}/locale/en'
    import { start } from ${JSON.stringify(path.join(pageFolder, 'harness.js'))}
    start({ React, ReactDOM, ReactDOMClient, JSONInput, locale, versions: ${JSON.stringify(versions)} })
  `
  fs.mkdirSync(out, { recursive: true })
  const result = await esbuild.build({
    stdin: { contents: entry, resolveDir: environment, sourcefile: 'entry.js' },
    bundle: true,
    format: 'iife',
    platform: 'browser',
    define: { 'process.env.NODE_ENV': JSON.stringify(mode) },
    outfile: path.join(out, 'bundle.js'),
    metafile: true,
    legalComments: 'none',
    logLevel: 'silent',
  })

  // Everything bundled from node_modules must come from the consumer project.
  const inputs = Object.keys(result.metafile.inputs).map((input) => path.resolve(input))
  const foreign = inputs.filter((input) => input.includes(`${path.sep}node_modules${path.sep}`) && !input.startsWith(modules + path.sep))
  if (foreign.length > 0) throw new Error(`The page bundled files from outside ${modules}:\n${foreign.join('\n')}`)
  const packageFiles = inputs.filter((input) => input.startsWith(path.join(modules, packageName) + path.sep))
  const packageEntry = packageFiles.find(
    (input) => /[\\/]index\.js$/.test(input) && !input.includes('mitsuketa') && !input.includes('locale')
  )

  const title = `${packageName} ${versions.package}, React ${versions.react}, ${mode}`
  fs.writeFileSync(path.join(out, 'index.html'), html({ title, host: '' }))
  fs.writeFileSync(path.join(out, 'hydrate.html'), html({ title, host: renderOnServer({ environment, mode }) }))

  return {
    ...versions,
    entry: path.relative(path.join(modules, packageName), packageEntry),
    bytes: fs.statSync(path.join(out, 'bundle.js')).size,
  }
}

/**
 * The markup a server sends for the editor. Rendered in a process of its own, because every
 * render on the server leaves the component's interval running.
 */
function renderOnServer({ environment, mode }) {
  const script = path.join(__dirname, 'render-on-server.cjs')
  const result = spawnSync(process.execPath, [script, environment, path.join(pageFolder, 'hydration.json')], {
    env: { ...process.env, NODE_ENV: mode },
    encoding: 'utf8',
  })
  if (result.status !== 0) throw new Error(`Rendering on the server failed:\n${result.stderr}`)
  return result.stdout
}

module.exports = { buildPage }
