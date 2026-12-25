/*
 * Read what a run of Playwright reported, print it as the table a run ends with, and write
 * what was observed into a folder that can be committed as a baseline:
 *
 *   behaviour.json               every test, and in each project whether what it states holds
 *                                or which known defect it demonstrates
 *   measurements.<browser>.json  what measure/ measured in that browser
 *   RESULTS.md                   the two above as tables, for a reader
 */
'use strict'

const fs = require('node:fs')
const path = require('node:path')

const defects = require('./defects.cjs')
const { measuredOn } = require('./projects.cjs')
const render = require('./render.cjs')

// Playwright does not export this file; it is read where it lies.
const playwrightBrowsers = JSON.parse(
  fs.readFileSync(path.join(__dirname, '..', 'node_modules', 'playwright-core', 'browsers.json'), 'utf8')
).browsers

/** The version of each browser this Playwright drives. */
const browserVersions = (names) =>
  Object.fromEntries(
    names.map((name) => [name, (playwrightBrowsers.find((browser) => browser.name === name) || {}).browserVersion || 'unknown'])
  )

const writeJson = (file, value) => fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`)

/**
 * Flatten Playwright's JSON report.
 *
 * @returns {{ projects: object[], tests: object[] }} A count for each project, and each test
 *   in each project with its outcome: `holds`, `defect`, `failed` or `skipped`.
 */
function read(reportFile) {
  const report = JSON.parse(fs.readFileSync(reportFile, 'utf8'))
  const tests = []
  const visit = (suite, titles) => {
    for (const spec of suite.specs || []) {
      for (const test of spec.tests) {
        const annotations = [...(test.annotations || []), ...test.results.flatMap((result) => result.annotations || [])]
        const named = Array.from(
          new Set(annotations.filter((annotation) => annotation.type === 'defect').map((annotation) => annotation.description))
        )
        let outcome = 'failed'
        if (test.status === 'skipped') outcome = 'skipped'
        else if (test.status === 'expected') outcome = test.expectedStatus === 'failed' ? 'defect' : 'holds'
        const skipped = annotations.find((annotation) => annotation.type === 'skip')
        tests.push({
          file: path.basename(spec.file),
          title: [...titles, spec.title].join(': '),
          project: test.projectName,
          outcome,
          defects: outcome === 'defect' ? named : [],
          reason: outcome === 'skipped' && skipped ? skipped.description : undefined,
        })
      }
    }
    for (const child of suite.suites || []) visit(child, child.file === child.title ? titles : [...titles, child.title])
  }
  for (const suite of report.suites || []) visit(suite, [])

  const projects = []
  for (const name of (report.config.projects || []).map((project) => project.name)) {
    const own = tests.filter((test) => test.project === name)
    if (own.length === 0) continue
    const count = (outcome) => own.filter((test) => test.outcome === outcome).length
    projects.push({
      name,
      tests: own.length,
      passed: count('holds') + count('defect'),
      failed: count('failed'),
      skipped: count('skipped'),
      knownDefects: count('defect'),
    })
  }
  return { projects, tests }
}

/** The table a run ends with, one row per project. */
function table({ projects }) {
  const width = Math.max(7, ...projects.map((project) => project.name.length))
  const lines = [`${'project'.padEnd(width)}  tests  pass  fail  skipped  known defects`]
  for (const project of projects) {
    const cells = [project.name.padEnd(width), String(project.tests).padStart(5), String(project.passed).padStart(4)]
    cells.push(String(project.failed).padStart(4), String(project.skipped).padStart(7), String(project.knownDefects).padStart(13))
    lines.push(cells.join('  '))
  }
  return lines.join('\n')
}

const header = (built, browsers) => ({
  package: built.target.version,
  kind: built.target.kind,
  entry: built.entry,
  react: Object.fromEntries(built.reacts.map(({ major, version }) => [major, version])),
  browsers: browserVersions(browsers),
})

/** Write behaviour.json and RESULTS.md. Returns the files written. */
function recordBehaviour({ built, outcome, folder }) {
  fs.mkdirSync(folder, { recursive: true })
  const projects = outcome.projects.map((project) => project.name)
  const browsers = Array.from(new Set(projects.map((name) => name.split('-')[0])))
  const byTest = new Map()
  for (const test of outcome.tests) {
    const key = `${test.file}\n${test.title}`
    if (!byTest.has(key)) byTest.set(key, { file: test.file, title: test.title, results: {} })
    let result = test.outcome
    if (test.outcome === 'defect') result = `defect: ${test.defects.join(', ')}`
    if (test.outcome === 'skipped' && test.reason) result = `skipped: ${test.reason}`
    byTest.get(key).results[test.project] = result
  }
  const used = Array.from(new Set(outcome.tests.flatMap((test) => test.defects))).sort()
  const file = path.join(folder, 'behaviour.json')
  writeJson(file, {
    ...header(built, browsers),
    projects,
    defects: Object.fromEntries(used.map((id) => [id, { summary: defects[id].summary, issues: defects[id].issues }])),
    tests: Array.from(byTest.values()),
  })
  return [file, render.write(folder)]
}

/** Gather what each measurement wrote into one file per browser, and write RESULTS.md. */
function recordMeasurements({ built, browsers, fragments, folder }) {
  fs.mkdirSync(folder, { recursive: true })
  const written = []
  for (const browser of browsers) {
    const own = path.join(fragments, browser)
    if (!fs.existsSync(own)) continue
    const measurements = {}
    for (const name of fs.readdirSync(own).sort())
      measurements[path.basename(name, '.json')] = JSON.parse(fs.readFileSync(path.join(own, name), 'utf8'))
    const file = path.join(folder, `measurements.${browser}.json`)
    writeJson(file, { ...header(built, [browser]), measuredOn: measuredOn(built.reacts), measurements })
    written.push(file)
  }
  return [...written, render.write(folder)]
}

module.exports = { read, recordBehaviour, recordMeasurements, table }
