/*
 * The consumer projects a suite installs the package under test into: the react<major> folders
 * beside lib/, one per React, each with its own lockfile. The contract suite tests what is
 * installed there; the browser suite bundles its page from the same projects.
 *
 * react16.2 is the floor: React 16.2.0 and @babel/runtime 7.0.0-rc.0 exactly, the oldest
 * versions the manifest admits. Only the contract suite runs there.
 */
'use strict'

const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')

const packageName = 'react-json-editor-ajrm'
const folder = path.join(__dirname, '..')

/** The Reacts that have an environment, lowest first, as strings: the majors, and 16.2 for the floor. */
function available() {
  return fs
    .readdirSync(folder)
    .filter((name) => /^react\d+(\.\d+)?$/.test(name))
    .map((name) => name.slice('react'.length))
    .sort((a, b) => Number(a) - Number(b))
}

/** The folder of the environment for one React. */
const environment = (major) => path.join(folder, `react${major}`)

/**
 * What a `--package` argument names.
 *
 * @param {string} value A published version, or the path of a packed tarball.
 * @returns {{ spec: string, kind: 'candidate' | 'published' }} What to hand to `npm install`,
 *   and whether it is a tarball packed from this repository or a version from the registry.
 */
function resolveTarget(value) {
  const asPath = path.resolve(value)
  const isTarball = fs.existsSync(asPath) && fs.statSync(asPath).isFile()
  return isTarball ? { spec: asPath, kind: 'candidate' } : { spec: `${packageName}@${value}`, kind: 'published' }
}

function npm(args, cwd) {
  const result = spawnSync('npm', args, { cwd, encoding: 'utf8' })
  if (result.status === 0) return
  const where = path.relative(process.cwd(), cwd) || '.'
  throw new Error(`npm ${args.join(' ')} failed in ${where}\n${result.stdout}\n${result.stderr}`)
}

/**
 * Install an environment from its lockfile, then the package under test beside it, the way a
 * consumer installs both. Install scripts stay off.
 */
function install(major, spec) {
  npm(['ci', '--ignore-scripts', '--no-audit', '--no-fund'], environment(major))
  npm(['install', '--no-save', '--ignore-scripts', '--no-audit', '--no-fund', spec], environment(major))
}

/** The version of the package installed in an environment, or null when it is not there. */
function installedVersion(major) {
  const manifest = path.join(environment(major), 'node_modules', packageName, 'package.json')
  return fs.existsSync(manifest) ? JSON.parse(fs.readFileSync(manifest, 'utf8')).version : null
}

module.exports = { available, environment, install, installedVersion, packageName, resolveTarget }
