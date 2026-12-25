/*
 * Does what a fixture built hold a working editor?
 *
 *   bundle   a script for the browser: it is run in a jsdom window that has the element the
 *            fixture mounts into, and the editor must show its first token there
 *   html     a page a server rendered: it must hold the editor's outer element
 *
 * A bundler that builds without complaint has proved little: the package may have been left
 * out, or may throw when it runs. So the check is always that the editor is there.
 */
'use strict'

const fs = require('node:fs')
const path = require('node:path')

/** The one file a pattern with at most one `*` in its last part names, or null. */
function resolveFile(folder, pattern) {
  const directory = path.join(folder, path.dirname(pattern))
  const [before, after] = path.basename(pattern).split('*')
  if (after === undefined) return fs.existsSync(path.join(folder, pattern)) ? path.join(folder, pattern) : null
  if (!fs.existsSync(directory)) return null
  const found = fs.readdirSync(directory).filter((name) => name.startsWith(before) && name.endsWith(after))
  return found.length === 1 ? path.join(directory, found[0]) : null
}

const firstLine = (text) =>
  String(text)
    .split('\n')
    .find((line) => line.trim() !== '') || ''

/**
 * Run a built script in a window and wait for the editor.
 *
 * @param {string} folder The fixture.
 * @param {{ bundle: string, globals?: Record<string, string> }} fixture `globals` are scripts
 *   of the fixture's own dependencies to run first, for a bundle that leaves React to the page.
 * @returns {Promise<{ ok: boolean, detail: string }>}
 */
async function checkBundle(folder, fixture) {
  const { JSDOM, VirtualConsole } = require('jsdom')
  const file = resolveFile(folder, fixture.bundle)
  if (!file) return { ok: false, detail: `the build left no file at ${fixture.bundle}` }

  const errors = []
  const virtualConsole = new VirtualConsole()
  virtualConsole.on('jsdomError', (error) => errors.push(firstLine(error.detail || error.message)))
  const dom = new JSDOM('<!doctype html><html><body><div id="app"></div></body></html>', {
    runScripts: 'outside-only',
    pretendToBeVisual: true,
    virtualConsole,
  })
  dom.window.addEventListener('error', (event) => errors.push(firstLine(event.error ? event.error.message : event.message)))
  try {
    for (const script of Object.values(fixture.globals || {}))
      dom.window.eval(fs.readFileSync(path.join(folder, 'node_modules', script), 'utf8'))
    dom.window.eval(fs.readFileSync(file, 'utf8'))
  } catch (error) {
    dom.window.close()
    return { ok: false, detail: `the bundle throws when it runs: ${firstLine(error.message)}` }
  }
  const token = () => dom.window.document.querySelector('#editor span[type="key"]')
  for (let waited = 0; waited < 3000 && !token() && errors.length === 0; waited += 50)
    await new Promise((resolve) => setTimeout(resolve, 50))
  const found = token()
  const result =
    found && found.textContent === 'a'
      ? { ok: true, detail: 'the editor mounts and shows its content' }
      : { ok: false, detail: errors.length > 0 ? `the bundle throws when it runs: ${errors[0]}` : 'the bundle runs and no editor appears' }
  dom.window.close()
  return result
}

/** Look for the editor in a page that a server rendered. */
function checkHtml(folder, fixture) {
  const file = resolveFile(folder, fixture.html)
  if (!file) return { ok: false, detail: `the build left no file at ${fixture.html}` }
  return fs.readFileSync(file, 'utf8').includes(fixture.contains)
    ? { ok: true, detail: 'the server renders the editor into the page' }
    : { ok: false, detail: 'the page the server rendered does not hold the editor' }
}

module.exports = { checkBundle, checkHtml, firstLine }
