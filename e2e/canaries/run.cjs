#!/usr/bin/env node
/*
 * Build one real project that depends on react-json-editor-ajrm, with one build of the
 * package put in place of the version its lockfile names.
 *
 *   node e2e/canaries/run.cjs --canary predator-ui --package ./candidate.tgz --work /tmp/canary
 *
 *   --canary <name>     a name from canaries.json
 *   --package <tarball> the packed build to test: a candidate, or a release fetched with npm pack
 *   --work <folder>     an empty folder outside any repository, where the project is cloned
 *   --no-build          stop once the package is installed in the project and checked
 *
 * THIS RUNS OTHER PEOPLE'S BUILD SCRIPTS. It is meant for the canaries workflow, whose job
 * holds no credential and can write nowhere. Do not run it on a machine that holds a token,
 * a key or anything private.
 *
 * It is written in the syntax of Node 12, because that is what the oldest canary builds on.
 *
 * Exit code 0 when the project builds and the editor is in what it built; 1 when it does
 * not; 2 when the run could not be made.
 */
'use strict'

const childProcess = require('child_process')
const crypto = require('crypto')
const fs = require('fs')
const path = require('path')

const packageName = 'react-json-editor-ajrm'
// Two string literals of the editor that a minifier keeps. Both must be in what was built.
const marks = ['-outer-box', '-warning-box']

function stop(code, message) {
  console.error('canary: ' + message)
  process.exit(code)
}

function argumentsOf(argv) {
  const options = { build: argv.indexOf('--no-build') === -1 }
  argv = argv.filter(function (one) {
    return one !== '--no-build'
  })
  for (let index = 0; index < argv.length; index += 2) {
    if (['--canary', '--package', '--work'].indexOf(argv[index]) === -1 || argv[index + 1] === undefined)
      stop(2, 'unknown or incomplete argument ' + argv[index])
    options[argv[index].slice(2)] = argv[index + 1]
  }
  if (!options.canary || !options.package || !options.work) stop(2, '--canary, --package and --work are all required')
  return options
}

/** Run a command line; the project gets PATH and HOME and what its own entry names, no more. */
function run(line, cwd, extra) {
  console.log('\n$ ' + line + '   (in ' + cwd + ')')
  const env = Object.assign({ PATH: process.env.PATH, HOME: process.env.HOME, CI: 'true' }, extra || {})
  return childProcess.spawnSync(line, { cwd: cwd, env: env, shell: true, stdio: 'inherit' }).status === 0
}

function sha256(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')
}

function filesUnder(folder) {
  let found = []
  fs.readdirSync(folder).forEach(function (name) {
    const full = path.join(folder, name)
    if (fs.statSync(full).isDirectory()) found = found.concat(filesUnder(full))
    else found.push(full)
  })
  return found
}

/** Every folder named node_modules/react-json-editor-ajrm under the project, nested ones too. */
function installedCopies(folder) {
  let found = []
  const modules = path.join(folder, 'node_modules')
  if (!fs.existsSync(modules)) return found
  fs.readdirSync(modules).forEach(function (name) {
    const names =
      name.charAt(0) === '@'
        ? fs.readdirSync(path.join(modules, name)).map(function (inner) {
            return path.join(name, inner)
          })
        : [name]
    names.forEach(function (one) {
      const full = path.join(modules, one)
      if (one === packageName) found.push(full)
      else if (fs.existsSync(path.join(full, 'node_modules'))) found = found.concat(installedCopies(full))
    })
  })
  return found
}

function main() {
  const options = argumentsOf(process.argv.slice(2))
  const canary = JSON.parse(fs.readFileSync(path.join(__dirname, 'canaries.json'), 'utf8')).filter(function (one) {
    return one.name === options.canary
  })[0]
  if (!canary) stop(2, 'no canary is named ' + options.canary)
  const tarball = path.resolve(options.package)
  if (!fs.existsSync(tarball)) stop(2, 'no tarball at ' + tarball)
  const work = path.resolve(options.work)
  for (let above = work; above !== path.dirname(above); above = path.dirname(above)) {
    if (fs.existsSync(path.join(above, 'node_modules')) || fs.existsSync(path.join(above, '.git')))
      stop(2, work + ' is inside a repository or under a node_modules (' + above + ')')
  }
  fs.mkdirSync(work, { recursive: true })
  if (fs.readdirSync(work).length > 0) stop(2, work + ' is not empty')

  // The package as it must end up in the project: unpacked once, to compare with.
  const reference = path.join(work, 'reference')
  fs.mkdirSync(reference)
  if (!run('tar -xzf ' + JSON.stringify(tarball) + ' -C ' + JSON.stringify(reference), work)) stop(2, 'could not unpack the tarball')
  const wanted = {}
  filesUnder(path.join(reference, 'package')).forEach(function (file) {
    wanted[path.relative(path.join(reference, 'package'), file)] = sha256(file)
  })

  const clone = path.join(work, 'project')
  const cloned = run(
    'git init -q project && git -C project fetch -q --depth 1 ' +
      canary.repository +
      ' ' +
      canary.commit +
      ' && git -C project checkout -q FETCH_HEAD',
    work
  )
  if (!cloned) stop(2, 'could not fetch ' + canary.repository + ' at ' + canary.commit)
  const project = path.join(clone, canary.folder)

  if (canary.inject === 'npm-overrides') {
    // npm 8 and later: the override reaches the package wherever it sits in the tree. A
    // direct dependency has to name the same thing, or npm refuses the override.
    const manifestFile = path.join(project, 'package.json')
    const manifest = JSON.parse(fs.readFileSync(manifestFile, 'utf8'))
    const spec = 'file:' + tarball
    manifest.overrides = Object.assign({}, manifest.overrides)
    manifest.overrides[packageName] = spec
    ;['dependencies', 'devDependencies'].forEach(function (field) {
      if (manifest[field] && manifest[field][packageName]) manifest[field][packageName] = spec
    })
    fs.writeFileSync(manifestFile, JSON.stringify(manifest, null, 2) + '\n')
  }
  if (!run(canary.install, project)) stop(1, 'the project does not install')
  if (canary.inject === 'npm-no-save' && !run('npm install --no-save --no-audit ' + JSON.stringify(tarball), project))
    stop(1, 'the package does not install into the project')

  // A green build proves nothing if the lockfile's version was built. Every copy of the
  // package in the project must be this tarball, file for file.
  const copies = installedCopies(project).concat(project === clone ? [] : installedCopies(clone))
  if (copies.length === 0) stop(1, 'the project has no ' + packageName + ' installed')
  copies.forEach(function (copy) {
    Object.keys(wanted).forEach(function (file) {
      const installed = path.join(copy, file)
      if (file === 'package.json') return // npm writes its own fields into it
      if (!fs.existsSync(installed) || sha256(installed) !== wanted[file])
        stop(1, path.relative(work, copy) + ' is not the package under test: ' + file + ' differs')
    })
    console.log('canary: ' + path.relative(work, copy) + ' is the package under test')
  })

  if (!options.build) return console.log('\ncanary: ' + canary.name + ' installs with the package under test; not built')
  if (!run(canary.build, project, canary.environment)) stop(1, 'the project does not build')

  const output = path.join(project, canary.output)
  if (!fs.existsSync(output)) stop(1, 'the build left nothing at ' + canary.output)
  const scripts = filesUnder(output).filter(function (file) {
    return /\.(js|mjs|cjs)$/.test(file)
  })
  const holding = scripts.filter(function (file) {
    const text = fs.readFileSync(file, 'utf8')
    return marks.every(function (mark) {
      return text.indexOf(mark) !== -1
    })
  })
  if (holding.length === 0) stop(1, 'the project builds, and none of its ' + scripts.length + ' built scripts holds the editor')
  console.log(
    '\ncanary: ' +
      canary.name +
      ' builds, and the editor is in ' +
      holding
        .map(function (file) {
          return path.relative(project, file)
        })
        .join(', ')
  )
}

main()
