/*
 * Contract, sections 1 and 2: the import paths of the package, the shape of what each returns,
 * the files of the tarball and the fields of its manifest.
 *
 * This file installs no DOM: every path must load where `window` does not exist.
 */
'use strict'

const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const { describe, test } = require('node:test')

const { consumer, environment, knownDefect, load, manifest, packageName, packageRoot, reactMajor } = require('../lib/harness.cjs')

const acorn = consumer('acorn')

const languages = ['de', 'en', 'es', 'fr', 'hin', 'id', 'jpn', 'pt', 'ru', 'ta', 'zh-cn']

const mitsuketaFunctions = [
  'getType',
  'sameType',
  'sameStructure',
  'identical',
  'isIterable',
  'containsKeys',
  'trim',
  'locate',
  'deepGet',
  'locateAll',
  'deepFilter',
  'exists',
  'onlyExisting',
  'onlyMissing',
  'length',
  'isFalsy',
  'isTruthy',
  'foundTruthy',
  'onlyTruthy',
  'foundFalsy',
  'onlyFalsy',
  'countMatches',
  'matchDepth',
  'maxDepth',
  'locate_Key',
  'deepGet_Key',
  'locateAll_Key',
  'deepFilter_Key',
  'deepClone',
  'renameKey',
  'renameKeys',
  'deepRemove_Key',
  'deepRemoveAll_Key',
]

const errFunctions = [
  'getCaller',
  'throwError',
  'isUndefined',
  'isFalsy',
  'isNoneOf',
  'isAnyOf',
  'isNotType',
  'isAnyTypeOf',
  'missingKey',
  'missingAnyKeys',
  'containsUndefined',
  'isInvalidPath',
  'isInvalidWriteData',
]

/** The three spellings a consumer can write for a file: bare, and with `.js`. */
const spellings = (subpath) => [subpath, `${subpath}.js`]

const parseModule = (file) => acorn.parse(fs.readFileSync(file, 'utf8'), { ecmaVersion: 2015, sourceType: 'module' })
const hasDefaultExport = (file) => parseModule(file).body.some((node) => node.type === 'ExportDefaultDeclaration')

describe('the module loads without a DOM', () => {
  test('window does not exist in this process', () => {
    assert.equal(typeof window, 'undefined')
    assert.equal(typeof document, 'undefined')
  })

  test('requiring the main entry touches no DOM', () => {
    assert.equal(typeof load().default, 'function')
  })
})

describe('the main entry', () => {
  test('require returns { __esModule, default } and never the component itself', () => {
    const entry = load()
    assert.equal(typeof entry, 'object')
    assert.equal(entry.__esModule, true)
    assert.deepEqual(Object.keys(entry), ['default'])
    assert.equal(typeof entry.default, 'function')
  })

  test('the default export is a class component named JSONInput', () => {
    const React = consumer('react')
    const JSONInput = load().default
    assert.equal(JSONInput.name, 'JSONInput')
    assert.ok(JSONInput.prototype instanceof React.Component)
    assert.equal(typeof JSONInput.prototype.render, 'function')
  })

  for (const subpath of ['/index', '/index.js']) {
    test(`${packageName}${subpath} is the same module`, () => {
      assert.equal(load(subpath), load())
    })
  }
})

describe('the locale entries', () => {
  for (const language of languages) {
    for (const subpath of spellings(`/locale/${language}`)) {
      test(`${packageName}${subpath} returns { __esModule, default: object }`, () => {
        const entry = load(subpath)
        assert.equal(entry.__esModule, true)
        assert.deepEqual(Object.keys(entry), ['default'])
        assert.equal(typeof entry.default, 'object')
        assert.equal(typeof entry.default.format, 'string')
      })
    }
  }

  for (const subpath of ['/locale', '/locale/index', '/locale/index.js']) {
    test(`${packageName}${subpath} returns { format }`, () => {
      const entry = load(subpath)
      assert.deepEqual(Object.keys(entry), ['format'])
      assert.equal(typeof entry.format, 'function')
    })
  }
})

describe('the other CommonJS entries', () => {
  for (const subpath of spellings('/themes')) {
    test(`${packageName}${subpath} returns { default: { dark_vscode_tribute, light_mitsuketa_tribute } }`, () => {
      const entry = load(subpath)
      assert.deepEqual(Object.keys(entry), ['default'])
      assert.deepEqual(Object.keys(entry.default), ['dark_vscode_tribute', 'light_mitsuketa_tribute'])
    })
  }

  for (const subpath of spellings('/err')) {
    test(`${packageName}${subpath} returns { default: err }`, () => {
      const entry = load(subpath)
      assert.deepEqual(Object.keys(entry), ['default'])
      assert.deepEqual(Object.keys(entry.default), errFunctions)
      for (const name of errFunctions) assert.equal(typeof entry.default[name], 'function')
    })
  }

  for (const subpath of ['/mitsuketa', '/mitsuketa/index', '/mitsuketa/index.js']) {
    test(`${packageName}${subpath} returns a plain object of 33 functions`, () => {
      const entry = load(subpath)
      assert.equal(entry.__esModule, undefined)
      assert.deepEqual(Object.keys(entry), mitsuketaFunctions)
      for (const name of mitsuketaFunctions) assert.equal(typeof entry[name], 'function')
    })
  }

  for (const subpath of ['/package.json', '/package']) {
    test(`${packageName}${subpath} returns the manifest`, () => {
      assert.deepEqual(load(subpath), manifest)
    })
  }
})

describe('the es entries', () => {
  const resolves = (subpath) =>
    path
      .relative(packageRoot, consumer.resolve(packageName + subpath))
      .split(path.sep)
      .join('/')

  test(`${packageName}/es resolves to es/index.js, an ES module with a default export`, () => {
    assert.equal(resolves('/es'), 'es/index.js')
    assert.equal(resolves('/es/index'), 'es/index.js')
    assert.equal(resolves('/es/index.js'), 'es/index.js')
    assert.ok(hasDefaultExport(path.join(packageRoot, 'es/index.js')))
  })

  for (const language of languages) {
    test(`${packageName}/es/locale/${language} resolves to an ES module with a default export`, () => {
      for (const subpath of spellings(`/es/locale/${language}`)) assert.equal(resolves(subpath), `es/locale/${language}.js`)
      assert.ok(hasDefaultExport(path.join(packageRoot, `es/locale/${language}.js`)))
    })
  }

  for (const name of ['themes', 'err']) {
    test(`${packageName}/es/${name} resolves to an ES module with a default export`, () => {
      for (const subpath of spellings(`/es/${name}`)) assert.equal(resolves(subpath), `es/${name}.js`)
      assert.ok(hasDefaultExport(path.join(packageRoot, `es/${name}.js`)))
    })
  }

  test(`${packageName}/es/locale resolves to an ES module that exports format`, () => {
    for (const subpath of ['/es/locale', '/es/locale/index', '/es/locale/index.js']) assert.equal(resolves(subpath), 'es/locale/index.js')
    const names = parseModule(path.join(packageRoot, 'es/locale/index.js'))
      .body.filter((node) => node.type === 'ExportNamedDeclaration')
      .flatMap((node) => node.specifiers.map((specifier) => specifier.exported.name))
    assert.deepEqual(names, ['format'])
  })

  test(`${packageName}/es/mitsuketa resolves`, () => {
    for (const subpath of ['/es/mitsuketa', '/es/mitsuketa/index', '/es/mitsuketa/index.js'])
      assert.equal(resolves(subpath), 'es/mitsuketa/index.js')
  })

  test(
    'every file that es/index.js loads is an ES module, imported by its full file name',
    { expectFailure: knownDefect('es-tree-not-es-modules') },
    () => {
      const problems = []
      const seen = new Set()
      const visit = (file) => {
        if (seen.has(file)) return
        seen.add(file)
        const relative = path.relative(packageRoot, file).split(path.sep).join('/')
        const source = fs.readFileSync(file, 'utf8')
        if (/\bmodule\.exports\b/.test(source)) problems.push(`${relative} is CommonJS`)
        for (const node of parseModule(file).body) {
          if (node.type !== 'ImportDeclaration' || !node.source.value.startsWith('.')) continue
          const imported = path.resolve(path.dirname(file), node.source.value)
          if (!fs.existsSync(imported) || !fs.statSync(imported).isFile()) {
            problems.push(`${relative} imports "${node.source.value}", which is not a file name`)
            continue
          }
          visit(imported)
        }
      }
      visit(path.join(packageRoot, 'es/index.js'))
      assert.deepEqual(problems, [])
    }
  )
})

describe('entries share their objects', () => {
  test('the themes entry is the object the component reads', () => {
    const React = consumer('react')
    const { renderToStaticMarkup } = consumer('react-dom/server')
    const themes = load('/themes').default
    themes.contract_test_theme = { ...themes.dark_vscode_tribute, background: 'rgb(1, 2, 3)' }
    try {
      const html = renderToStaticMarkup(
        React.createElement(load().default, { locale: load('/locale/en').default, theme: 'contract_test_theme' })
      )
      assert.match(html, /background-color:\s*rgb\(1, ?2, ?3\)/)
    } finally {
      delete themes.contract_test_theme
    }
  })

  test('the English locale entry is the object the component falls back to', () => {
    const React = consumer('react')
    const { renderToStaticMarkup } = consumer('react-dom/server')
    const english = load('/locale/en').default
    const original = english.format
    english.format = 'changed by the consumer: {reason}'
    try {
      const html = renderToStaticMarkup(React.createElement(load().default, { error: { reason: 'r', line: 1 } }))
      assert.match(html, /changed by the consumer: r/)
    } finally {
      english.format = original
    }
  })
})

describe('Node as an ES module consumer', () => {
  /** Import each specifier from an ES module in the consumer project and describe what came back. */
  const importAll = (specifiers) => {
    const script = `
      const out = {}
      for (const specifier of ${JSON.stringify(specifiers)}) {
        try {
          const namespace = await import(specifier)
          const value = namespace.default
          out[specifier] = { keys: Object.keys(namespace), type: typeof value, defaultKeys: value && typeof value === 'object' ? Object.keys(value) : null, inner: value && typeof value.default }
        } catch (error) {
          out[specifier] = { failed: String(error.code || error.message) }
        }
      }
      console.log(JSON.stringify(out))
    `
    const result = spawnSync(process.execPath, ['--input-type=module', '--eval', script], { cwd: environment, encoding: 'utf8' })
    assert.equal(result.status, 0, result.stderr)
    return JSON.parse(result.stdout)
  }

  test('importing the main entry gives the CommonJS exports, so the component is .default.default', () => {
    const { [packageName]: main } = importAll([packageName])
    assert.deepEqual(main.defaultKeys, ['default'])
    assert.equal(main.inner, 'function')
  })

  // why: React 16 assigns its exports as one object, which Node cannot name, so the es entry's
  // `import { Component } from 'react'` fails there whatever the package does
  test(
    'importing es/index.js gives the component as the default export',
    { skip: reactMajor < 17 && 'React 16 has no named exports for Node', expectFailure: knownDefect('es-tree-not-es-modules') },
    () => {
      const specifier = `${packageName}/es/index.js`
      const { [specifier]: entry } = importAll([specifier])
      assert.equal(entry.failed, undefined, entry.failed)
      assert.deepEqual(entry.keys, ['default'])
      assert.equal(entry.type, 'function')
    }
  )

  test('deep CommonJS paths written with .js import, with the same shape as under require', () => {
    const specifiers = [
      `${packageName}/index.js`,
      `${packageName}/themes.js`,
      `${packageName}/err.js`,
      `${packageName}/locale/index.js`,
      `${packageName}/mitsuketa/index.js`,
      ...languages.map((language) => `${packageName}/locale/${language}.js`),
    ]
    const imported = importAll(specifiers)
    for (const specifier of specifiers) {
      assert.equal(imported[specifier].failed, undefined, `${specifier}: ${imported[specifier].failed}`)
      const required = load(specifier.slice(packageName.length))
      assert.deepEqual(imported[specifier].defaultKeys, Object.keys(required), specifier)
    }
  })
})

describe('the tarball', () => {
  const walk = (folder) =>
    fs.readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
      const full = path.join(folder, entry.name)
      if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : walk(full)
      return [path.relative(packageRoot, full).split(path.sep).join('/')]
    })

  test('holds exactly the entry files, their es mirrors, the manifest and three documents', () => {
    const entries = [
      'err.js',
      'index.js',
      'themes.js',
      'locale/index.js',
      'mitsuketa/index.js',
      ...languages.map((language) => `locale/${language}.js`),
    ]
    const expected = [...entries, ...entries.map((file) => `es/${file}`), 'package.json', 'README.md', 'CHANGELOG.md', 'LICENSE.md']
    assert.deepEqual(walk(packageRoot).sort(), expected.sort())
  })

  test('each CommonJS file requires only its own files and declared dependencies', () => {
    const declared = new Set([...Object.keys(manifest.dependencies || {}), ...Object.keys(manifest.peerDependencies || {})])
    const undeclared = []
    for (const file of walk(packageRoot).filter((name) => name.endsWith('.js') && !name.startsWith('es/'))) {
      const source = fs.readFileSync(path.join(packageRoot, file), 'utf8')
      for (const [, specifier] of source.matchAll(/\brequire\(\s*["']([^"']+)["']\s*\)/g)) {
        if (specifier.startsWith('.')) {
          assert.doesNotThrow(() => require.resolve(path.join(packageRoot, path.dirname(file), specifier)), `${file} requires ${specifier}`)
          continue
        }
        const name = specifier.startsWith('@') ? specifier.split('/').slice(0, 2).join('/') : specifier.split('/')[0]
        if (!declared.has(name)) undeclared.push(`${file} requires ${specifier}`)
        else assert.doesNotThrow(() => consumer.resolve(specifier), `${file} requires ${specifier}`)
      }
    }
    assert.deepEqual(undeclared, [])
  })

  // The build writes the paths of the @babel/runtime helpers into the files, and the manifest
  // admits every 7.x of it: the oldest is in the react16.2 environment, the newest in the others.
  test('each es file imports only its own files and declared dependencies', () => {
    const declared = new Set([...Object.keys(manifest.dependencies || {}), ...Object.keys(manifest.peerDependencies || {})])
    const problems = []
    for (const file of walk(packageRoot).filter((name) => name.endsWith('.js') && name.startsWith('es/'))) {
      const sources = parseModule(path.join(packageRoot, file))
        .body.filter((node) => /^(Import|ExportNamed|ExportAll)Declaration$/.test(node.type) && node.source)
        .map((node) => node.source.value)
      for (const specifier of sources) {
        const name = specifier.startsWith('@') ? specifier.split('/').slice(0, 2).join('/') : specifier.split('/')[0]
        const resolve = () =>
          specifier.startsWith('.') ? require.resolve(path.join(packageRoot, path.dirname(file), specifier)) : consumer.resolve(specifier)
        if (!specifier.startsWith('.') && !declared.has(name))
          problems.push(`${file} imports ${specifier}, which the manifest does not declare`)
        else
          try {
            resolve()
          } catch {
            problems.push(`${file} imports ${specifier}, which does not resolve`)
          }
      }
    }
    assert.deepEqual(problems, [])
  })
})

describe('the manifest', () => {
  test('name', () => assert.equal(manifest.name, packageName))

  test('main is ./index.js and module is ./es/index.js', () => {
    assert.equal(manifest.main, './index.js')
    assert.equal(manifest.module, './es/index.js')
  })

  test('react and react-dom are peer dependencies from 16.2.0', () => {
    assert.deepEqual(manifest.peerDependencies, { react: '>=16.2.0', 'react-dom': '>=16.2.0' })
  })

  test('sideEffects is false', () => assert.equal(manifest.sideEffects, false))

  test('there is no engines field', () => assert.equal('engines' in manifest, false))

  test('there is no exports map', () => assert.equal('exports' in manifest, false))

  test('there is no types field and no declaration file', () => {
    assert.equal('types' in manifest, false)
    assert.equal('typings' in manifest, false)
    assert.equal(fs.existsSync(path.join(packageRoot, 'index.d.ts')), false)
  })

  test('files is ["*"]', () => assert.deepEqual(manifest.files, ['*']))

  test('the licence is MIT', () => assert.equal(manifest.license, 'MIT'))

  // npm compares a provenance statement with this address, and the statement names the
  // repository by its HTTPS address.
  test('the repository is given by its HTTPS address', { expectFailure: knownDefect('repository-not-https') }, () => {
    assert.deepEqual(manifest.repository, { type: 'git', url: 'git+https://github.com/AndrewRedican/react-json-editor-ajrm.git' })
  })
})
