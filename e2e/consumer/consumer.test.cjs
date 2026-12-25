/*
 * The tarball as a consumer gets it. It is installed on its own into an empty project in the
 * system temporary directory, where nothing of this repository can be resolved, and every
 * entry is loaded under plain Node with `require` and with `import`, each in a process of its
 * own.
 *
 * The manifest has no `exports` map, so every `.js` file of the tarball is an entry. The
 * helper's own `entries()` reads only an `exports` map and would load the bare name alone,
 * so each file is loaded here through `run`.
 *
 * The helper installs under the system's temporary directory, or under TMPDIR. Never point
 * that inside this repository: a module the package fails to declare would then be found in
 * the repository's own node_modules. The first test refuses such a place.
 *
 *   npm pack ./dist
 *   PACKAGE_TARBALL="$PWD/react-json-editor-ajrm-2.5.14.tgz" npm run consumer
 */
'use strict'

const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { describe, test } = require('node:test')
const { usePackedConsumer } = require('@hyperfrontend/testing/consumer')

const environments = require('../contract/lib/environments.cjs')

// The consumer is installed with npm, which reads this. Install scripts stay off.
process.env.npm_config_ignore_scripts = 'true'

/** React as the newest environment of the contract suite pins it. */
function peers() {
  const newest = environments.available().pop()
  const { dependencies } = require(`${environments.environment(newest)}/package.json`)
  return ['react', 'react-dom'].map((name) => `${name}@${dependencies[name]}`)
}

/**
 * The files of `es/` that only a bundler can load: each imports a neighbour without its
 * extension, which Node's ES module resolution refuses. They are what 2.5.14 published.
 */
const bundlerOnly = [
  { specifier: 'react-json-editor-ajrm/es/err.js', code: 'ERR_UNSUPPORTED_DIR_IMPORT' },
  { specifier: 'react-json-editor-ajrm/es/index.js', code: 'ERR_MODULE_NOT_FOUND' },
]

const consumer = usePackedConsumer({ tarball: process.env.PACKAGE_TARBALL, peers: peers() })

/** Every `.js` file of the installed package, as the specifier a consumer writes for it. */
function files() {
  const name = consumer.packageName
  return consumer
    .listFiles(`node_modules/${name}`)
    .filter((file) => file.endsWith('.js'))
    .map((file) => `${name}/${file}`)
}

/** Load one specifier in a child process, and say how it went. */
function load(specifier, kind) {
  try {
    if (kind === 'require') consumer.run((args) => void require(args.specifier), { kind, args: { specifier } })
    else consumer.run((args) => import(args.specifier).then(() => undefined), { kind, args: { specifier } })
    return { specifier, kind, ok: true, message: '' }
  } catch (error) {
    return { specifier, kind, ok: false, message: String(error.message) }
  }
}

/** The loads that failed, the bare name first, each with the code of Node's error. */
function failures(kind) {
  return [consumer.packageName, ...files()]
    .map((specifier) => load(specifier, kind))
    .filter((entry) => !entry.ok)
    .map((entry) => ({
      specifier: entry.specifier,
      code: (/\b(?:ERR_[A-Z_]+|MODULE_NOT_FOUND)\b/.exec(entry.message) || [entry.message])[0],
    }))
}

describe('the tarball, installed into an empty project', () => {
  test('no folder above the project has a node_modules to fall back on', () => {
    const above = []
    for (let folder = path.dirname(consumer.path); folder !== path.dirname(folder); folder = path.dirname(folder)) above.push(folder)
    assert.deepEqual(
      above.filter((folder) => fs.existsSync(path.join(folder, 'node_modules'))),
      []
    )
  })

  test('the project holds the package, its dependency and React, and nothing else', () => {
    const installed = consumer.listFiles('node_modules').filter((file) => file.endsWith('/package.json'))
    const top = installed.filter((file) => file.split('/').length === (file.startsWith('@') ? 3 : 2))
    assert.deepEqual(top.map((file) => file.slice(0, -'/package.json'.length)).sort(), [
      '@babel/runtime',
      'react',
      'react-dom',
      'react-json-editor-ajrm',
      'scheduler',
    ])
  })

  test('there are 32 files to load', () => {
    assert.equal(files().length, 32)
  })

  test('require loads every entry but the two only a bundler can load', () => {
    assert.deepEqual(failures('require'), bundlerOnly)
  })

  test('import loads every entry but the two only a bundler can load', () => {
    assert.deepEqual(failures('import'), bundlerOnly)
  })
})

describe('the package, called from the empty project', () => {
  const expected = { entry: ['default'], component: 'JSONInput', isComponent: true, format: 'string' }

  test('require reaches the component and a locale', () => {
    const found = consumer.run(
      () => {
        const React = require('react')
        const entry = require('react-json-editor-ajrm')
        const locale = require('react-json-editor-ajrm/locale/en')
        return {
          entry: Object.keys(entry),
          component: entry.default.name,
          isComponent: entry.default.prototype instanceof React.Component,
          format: typeof locale.default.format,
        }
      },
      { kind: 'require' }
    )
    assert.deepEqual(found, expected)
  })

  // Node gives an ES module the CommonJS exports object as its default import.
  test('import reaches the component and a locale', () => {
    const found = consumer.run(async () => {
      const React = (await import('react')).default
      const entry = (await import('react-json-editor-ajrm')).default
      const locale = (await import('react-json-editor-ajrm/locale/en.js')).default
      return {
        entry: Object.keys(entry),
        component: entry.default.name,
        isComponent: entry.default.prototype instanceof React.Component,
        format: typeof locale.default.format,
      }
    })
    assert.deepEqual(found, expected)
  })
})
