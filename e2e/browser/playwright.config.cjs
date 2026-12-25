/*
 * Playwright's configuration for the browser suite. Started by run.cjs, which has installed
 * the package under test and built the pages before this file is read.
 *
 * One project per browser, React and way of mounting: `chromium-react18-concurrent` is
 * Chromium with React 18 on a root made by `createRoot`; `legacy` is `ReactDOM.render`.
 */
'use strict'

const { defineConfig } = require('@playwright/test')

const { reacts } = require('./lib/built.cjs')
const { measuredOn, rootsOf } = require('./lib/projects.cjs')

const port = Number(process.env.BROWSER_PORT || 4173)
const measuring = process.env.BROWSER_MEASURE === '1'
const browsers = (process.env.BROWSER_NAMES || 'chromium,firefox,webkit').split(',')

// The tests run on every React and way of mounting; a measurement is taken once in each browser.
const measured = measuredOn(reacts)
const projects = []
for (const browserName of browsers) {
  for (const { major } of reacts) {
    if (measuring && major !== measured.major) continue
    for (const root of measuring ? [measured.root] : rootsOf(major)) {
      projects.push({ name: `${browserName}-react${major}-${root}`, use: { browserName, react: major, root } })
    }
  }
}

module.exports = defineConfig({
  testDir: measuring ? './measure' : './tests',
  outputDir: './results/output',
  projects,
  fullyParallel: !measuring,
  // A measurement has the machine to itself; a test shares it.
  workers: measuring ? 1 : undefined,
  // A test that passes only sometimes is a finding, not something to try again.
  retries: 0,
  forbidOnly: Boolean(process.env.CI),
  timeout: measuring ? 30 * 60 * 1000 : 30 * 1000,
  reporter: [[process.env.CI ? 'github' : 'list'], ['json', { outputFile: './results/report.json' }]],
  use: {
    baseURL: `http://127.0.0.1:${port}/`,
    trace: 'retain-on-failure',
  },
  webServer: {
    command: `node lib/server.cjs build ${port}`,
    url: `http://127.0.0.1:${port}/pages.json`,
    reuseExistingServer: false,
  },
})
