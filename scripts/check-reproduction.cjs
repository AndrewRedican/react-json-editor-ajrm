#!/usr/bin/env node
/*
 * Does today's toolchain still build a published release from its own source?
 *
 *   node scripts/check-reproduction.cjs              the release 2.5.14
 *   node scripts/check-reproduction.cjs --tag 2.5.12 another release that has a tag
 *   node scripts/check-reproduction.cjs --keep       leave the work folder and print its path
 *
 * The tree at the release's tag is exported into a temporary folder. Over it go the parts of
 * this checkout that make up the toolchain: `node_modules`, `babel.config.js`, `scripts/` and
 * the three build commands of `package.json`. The result is compared with the tarball the
 * registry serves, file list first, then contents with carriage returns left out: 2.5.14 was
 * built from a checkout with Windows line endings.
 *
 * Exit code 0 when they are equal. Anything else means the toolchain has drifted: a dependency
 * that builds, the Babel configuration or a build command now makes other bytes from the same
 * source, and a release would carry changes nobody wrote.
 */
'use strict'

const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { spawnSync } = require('node:child_process')

const root = path.join(__dirname, '..')
const packageName = 'react-json-editor-ajrm'
const buildSteps = ['build:commonjs', 'build:es', 'build:copy-files']
const toolchainFiles = ['babel.config.js', 'scripts']

function fail(message) {
  console.error(`reproduction: ${message}`)
  process.exit(2)
}

function parseArguments(argv) {
  const options = { tag: '2.5.14', keep: false }
  for (let index = 0; index < argv.length; index += 1) {
    if (argv[index] === '--keep') options.keep = true
    else if (argv[index] === '--tag') {
      options.tag = argv[index + 1]
      index += 1
    } else fail(`unknown argument ${argv[index]}`)
  }
  if (!/^\d+\.\d+\.\d+$/.test(options.tag || '')) fail('--tag takes a version, such as 2.5.14')
  return options
}

function run(command, args, options) {
  const result = spawnSync(command, args, { encoding: 'utf8', maxBuffer: 64 * 2 ** 20, ...options })
  if (result.status !== 0) fail(`${command} ${args.join(' ')} failed\n${result.stdout || ''}\n${result.stderr || ''}`)
  return result.stdout
}

/** Every file under a folder, as paths relative to it, sorted. */
function filesOf(folder) {
  const found = []
  const visit = (relative) => {
    for (const entry of fs.readdirSync(path.join(folder, relative), { withFileTypes: true })) {
      const next = path.join(relative, entry.name)
      if (entry.isDirectory()) visit(next)
      else found.push(next)
    }
  }
  visit('')
  return found.sort()
}

const withoutCarriageReturns = (buffer) => Buffer.from(buffer.filter((byte) => byte !== 13))

function main() {
  const options = parseArguments(process.argv.slice(2))
  if (!fs.existsSync(path.join(root, 'node_modules', '.bin', 'babel')))
    fail('the dependencies are not installed; run npm ci --ignore-scripts')
  const tagged = spawnSync('git', ['rev-parse', '--verify', '--quiet', `refs/tags/${options.tag}^{commit}`], {
    cwd: root,
    encoding: 'utf8',
  })
  if (tagged.status !== 0) fail(`no tag ${options.tag} in this clone; fetch it with: git fetch origin tag ${options.tag} --no-tags`)

  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'reproduction-'))
  const source = path.join(work, 'source')
  const published = path.join(work, 'published')
  fs.mkdirSync(source)
  fs.mkdirSync(published)

  // The source as it was released.
  const archive = path.join(work, 'source.tar')
  run('git', ['archive', '--format=tar', '--output', archive, options.tag], { cwd: root })
  run('tar', ['-xf', archive, '-C', source])

  // Today's toolchain over it.
  for (const name of toolchainFiles) {
    fs.rmSync(path.join(source, name), { recursive: true, force: true })
    fs.cpSync(path.join(root, name), path.join(source, name), { recursive: true })
  }
  fs.symlinkSync(path.join(root, 'node_modules'), path.join(source, 'node_modules'), 'dir')
  const { scripts } = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))
  // The build is given nothing of the caller's environment but the way to its programs.
  const env = { PATH: `${path.join(root, 'node_modules', '.bin')}${path.delimiter}${process.env.PATH}`, HOME: work }
  for (const step of buildSteps) {
    if (!scripts[step]) fail(`package.json has no script ${step}`)
    run('sh', ['-c', scripts[step]], { cwd: source, env })
  }

  // What the registry serves.
  run('npm', ['pack', `${packageName}@${options.tag}`, '--silent', '--pack-destination', published], { cwd: work })
  const [tarball] = fs.readdirSync(published).filter((name) => name.endsWith('.tgz'))
  run('tar', ['-xzf', path.join(published, tarball), '-C', published])

  const built = path.join(source, 'dist')
  const served = path.join(published, 'package')
  const [builtFiles, servedFiles] = [filesOf(built), filesOf(served)]
  const onlyBuilt = builtFiles.filter((file) => !servedFiles.includes(file))
  const onlyServed = servedFiles.filter((file) => !builtFiles.includes(file))
  const identical = []
  const lineEndings = []
  const different = []
  for (const file of builtFiles.filter((name) => servedFiles.includes(name))) {
    const [ours, theirs] = [fs.readFileSync(path.join(built, file)), fs.readFileSync(path.join(served, file))]
    if (ours.equals(theirs)) identical.push(file)
    else if (withoutCarriageReturns(ours).equals(withoutCarriageReturns(theirs))) lineEndings.push(file)
    else different.push(file)
  }

  const commit = run('git', ['rev-parse', '--short', `refs/tags/${options.tag}^{commit}`], { cwd: root }).trim()
  console.log(`reproduction: ${packageName} ${options.tag}, source at ${commit}, built with Node ${process.versions.node}`)
  console.log(`  ${servedFiles.length} files published, ${builtFiles.length} built`)
  console.log(`  ${identical.length} identical, ${lineEndings.length} differing in carriage returns only`)
  for (const file of onlyBuilt) console.log(`  built and not published: ${file}`)
  for (const file of onlyServed) console.log(`  published and not built: ${file}`)
  for (const file of different) console.log(`  different: ${file}`)

  const reproduced = onlyBuilt.length + onlyServed.length + different.length === 0
  if (options.keep || !reproduced) console.log(`  work folder: ${work} (built in source/dist, published in published/package)`)
  else fs.rmSync(work, { recursive: true, force: true })
  console.log(reproduced ? 'reproduction: equal' : 'reproduction: NOT EQUAL; the toolchain no longer builds this release')
  process.exit(reproduced ? 0 : 1)
}

main()
