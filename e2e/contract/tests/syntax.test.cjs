/*
 * Contract, section 8: the syntax level of the published files. A consumer's bundler does not
 * transpile node_modules, so the CommonJS files must parse as ES5 and the es/ files as ES2015.
 */
'use strict'

const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { describe, test } = require('node:test')

const { consumer, packageRoot } = require('../lib/harness.cjs')

const acorn = consumer('acorn')

/** Every .js file of the package, as a path from its root with forward slashes. */
function scripts(folder = packageRoot) {
  return fs.readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(folder, entry.name)
    if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : scripts(full)
    return entry.name.endsWith('.js') ? [path.relative(packageRoot, full).split(path.sep).join('/')] : []
  })
}

const files = scripts().sort()
const parse = (file, options) => acorn.parse(fs.readFileSync(path.join(packageRoot, file), 'utf8'), options)

describe('the CommonJS files parse as ES5', () => {
  const commonjs = files.filter((file) => !file.startsWith('es/'))

  test('there are files to check', () => {
    assert.ok(commonjs.includes('index.js'))
    assert.ok(commonjs.includes('locale/en.js'))
  })

  for (const file of commonjs) {
    test(file, () => {
      parse(file, { ecmaVersion: 5, sourceType: 'script' })
    })
  }
})

describe('the es/ files parse as ES2015 modules', () => {
  const modules = files.filter((file) => file.startsWith('es/'))

  test('there are files to check', () => {
    assert.ok(modules.includes('es/index.js'))
    assert.ok(modules.includes('es/locale/en.js'))
  })

  for (const file of modules) {
    test(file, () => {
      parse(file, { ecmaVersion: 2015, sourceType: 'module' })
    })
  }
})
