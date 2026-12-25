/*
 * What run.cjs built before it started Playwright: which package is under test, and for which
 * React majors there is a page. The configuration and the tests read it from here.
 */
'use strict'

const fs = require('node:fs')
const path = require('node:path')

const folder = path.join(__dirname, '..', 'build')
const file = path.join(folder, 'pages.json')

if (!fs.existsSync(file)) throw new Error('The browser suite is started by e2e/browser/run.cjs, which builds its pages.')

/** `{ target: { version, kind }, reacts: [{ major, version }], entry }` */
module.exports = { folder, ...JSON.parse(fs.readFileSync(file, 'utf8')) }
