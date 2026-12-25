/*
 * Write RESULTS.md from the JSON files of a baseline folder, so that the tables a person reads
 * are never typed by hand. Each section is written only when its file is there.
 */
'use strict'

const fs = require('node:fs')
const path = require('node:path')

const browserNames = { chromium: 'Chromium', firefox: 'Firefox', webkit: 'WebKit' }

const readJson = (file) => (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null)

const row = (cells) => `| ${cells.join(' | ')} |`
const table = (head, rows) => [row(head), row(head.map(() => '---')), ...rows.map(row)].join('\n')

/** `chromium-react18-concurrent` as a reader would say it, without the browser. */
function mounting(project) {
  const [, react, root] = project.split('-')
  const major = react.slice('react'.length)
  if (major !== '18') return `React ${major}`
  return root === 'concurrent' ? 'React 18 with createRoot' : 'React 18 with render'
}

/** One browser's results for one test, as few words as say it. */
function cell(results, projects) {
  const groups = new Map()
  for (const project of projects) {
    const result = results[project]
    if (result === undefined) continue
    if (!groups.has(result)) groups.set(result, [])
    groups.get(result).push(project)
  }
  if (groups.size === 0) return ''
  if (groups.size === 1) return Array.from(groups.keys())[0]
  // The result most projects share is said once; the others are named.
  const sorted = Array.from(groups.entries()).sort((a, b) => b[1].length - a[1].length)
  const [common] = sorted[0]
  const others = sorted.slice(1).map(([result, where]) => `${result} on ${where.map(mounting).join(', ')}`)
  return `${others.join('; ')}; ${common} elsewhere`
}

function behaviourSection(behaviour) {
  const browsers = Object.keys(behaviour.browsers)
  const lines = ['## What holds and what does not', '']
  lines.push(
    'One row for each test of `e2e/browser/tests/`. A test states what a user is entitled to. `holds` means the',
    'package delivers it; `defect:` names the entry of `e2e/browser/lib/defects.cjs` that the test demonstrates.',
    'Each browser was run with every React and each way of mounting; where those agree the result is given once.',
    '',
  )
  const files = Array.from(new Set(behaviour.tests.map((test) => test.file)))
  for (const file of files) {
    const title = path.basename(file, '.spec.cjs')
    lines.push(`### ${title[0].toUpperCase()}${title.slice(1)}`, '')
    const rows = behaviour.tests
      .filter((test) => test.file === file)
      .map((test) => [test.title, ...browsers.map((browser) => cell(test.results, behaviour.projects.filter((project) => project.startsWith(`${browser}-`))))])
    lines.push(table(['Test', ...browsers.map((browser) => browserNames[browser])], rows), '')
  }

  lines.push('## The defects demonstrated', '')
  const rows = Object.entries(behaviour.defects).map(([id, defect]) => {
    const where = browsers.filter((browser) =>
      behaviour.tests.some((test) => Object.entries(test.results).some(([project, result]) => project.startsWith(`${browser}-`) && result.startsWith('defect:') && result.includes(id))),
    )
    return [`\`${id}\``, defect.summary, defect.issues.map((number) => `#${number}`).join(', '), where.map((browser) => browserNames[browser]).join(', ')]
  })
  lines.push(table(['Defect', 'What happens', 'Issues', 'Seen in'], rows), '')
  return lines
}

/** Write RESULTS.md into a baseline folder from the JSON files beside it. Returns its path. */
function write(folder) {
  const behaviour = readJson(path.join(folder, 'behaviour.json'))
  const measurements = Object.fromEntries(
    Object.keys(browserNames)
      .map((browser) => [browser, readJson(path.join(folder, `measurements.${browser}.json`))])
      .filter(([, value]) => value !== null),
  )
  const any = behaviour || Object.values(measurements)[0]
  const browsers = { ...(behaviour ? behaviour.browsers : {}), ...Object.assign({}, ...Object.values(measurements).map((value) => value.browsers)) }

  const lines = [`# Browser results: react-json-editor-ajrm ${any.package}`, '']
  lines.push('Written by `e2e/browser/run.cjs --record` from the JSON files beside it. Do not edit it; run it again.', '')
  lines.push(
    table(
      ['', ''],
      [
        ['Package', `${any.package}, ${any.kind === 'published' ? 'as published on npm' : 'a candidate packed from the repository'}; a bundler takes \`${any.entry}\``],
        ['Browsers', Object.entries(browsers).map(([name, version]) => `${browserNames[name]} ${version}`).join(', ')],
        ['React', Object.values(any.react).join(', ')],
      ],
    ),
    '',
  )
  if (behaviour) lines.push(...behaviourSection(behaviour))

  const file = path.join(folder, 'RESULTS.md')
  fs.writeFileSync(file, `${lines.join('\n').trimEnd()}\n`)
  return file
}

module.exports = { browserNames, table, write }
