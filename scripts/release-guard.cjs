#!/usr/bin/env node
/*
 * What the release workflows ask before and after they build. Four commands:
 *
 *   decide   --version <v> --tag <t> [--equals <prerelease | none>] [--rehearsal] [--changelog CHANGELOG.md]
 *            Refuse a release that must not happen: no dist-tag, a version package.json
 *            does not carry, a version the registry has, a prerelease on a stable tag, a
 *            stable version on a prerelease tag, a stable version that names no prerelease
 *            it is identical to, a stable version the changelog has no section for. With
 *            --rehearsal, for a run that submits nothing, the version need not be the one
 *            package.json carries, nor have its section.
 *   stamp    --commit <sha> [--version <v>] [--dist dist]
 *            Write the commit into the built manifest as gitHead. npm records it for a
 *            folder it publishes and not for a tarball, and the tarball is what is published.
 *            With --version, for a rehearsal, write that version there too.
 *   compare  --candidate <tgz> --with <tgz> [--identical]
 *            Print, as Markdown, how two tarballs differ: files added, removed and changed,
 *            and fields of the manifest. With --identical, fail unless they differ only in
 *            `version` and `gitHead` of the manifest and in the version that the build
 *            writes into the licence line at the head of the two entry files. With
 *            --exact, fail unless no file differs at all.
 *   notes    --version <v> [--changelog CHANGELOG.md]
 *            Print the changelog's section for a version, as the text of its GitHub
 *            release. A prerelease gets the section of the version it leads to.
 *
 * Exit code 0 when the answer is yes, 1 when it is a refusal or a difference that is not
 * allowed, 2 when the question could not be answered.
 */
'use strict'

const crypto = require('node:crypto')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { execFileSync } = require('node:child_process')

const root = path.resolve(__dirname, '..')
const versionShape = /^\d+\.\d+\.\d+(-[0-9A-Za-z][0-9A-Za-z.-]*)?$/
const tagShape = /^[a-z][a-z0-9.-]*$/

/** `next` and the `next-<line>` tags hold prereleases; every other tag holds stable versions. */
const isPrereleaseTag = (tag) => tag === 'next' || tag.startsWith('next-')
const isPrerelease = (version) => version.includes('-')

/**
 * Why this release must not happen, or null when it may.
 *
 * @param {object} asked
 * @param {string} asked.version The version to release.
 * @param {string} asked.tag The dist-tag it is to go to.
 * @param {string} [asked.equals] For a stable version: the prerelease it must be identical to, or `none`.
 * @param {string} asked.manifestVersion The version package.json carries.
 * @param {string[]} asked.published Every version the registry has.
 * @param {string} [asked.changelog] The whole changelog.
 * @param {boolean} [asked.rehearsal] Nothing will be submitted, so package.json need not carry the version, nor the changelog its section.
 * @returns {string | null}
 */
function refusal({ version, tag, equals, manifestVersion, published, changelog = '', rehearsal = false }) {
  if (!tag)
    return 'no dist-tag was given. A release always names its tag: next for a prerelease, latest for the stable version that follows it'
  if (!tagShape.test(tag)) return `"${tag}" cannot be a dist-tag`
  if (!version || !versionShape.test(version)) return `"${version || ''}" is not a version`
  if (!rehearsal && version !== manifestVersion)
    return `package.json is at ${manifestVersion}. The chore(release) commit sets ${version} first, and the workflow is started from that commit`
  if (published.includes(version)) return `${version} is on the registry already`
  if (isPrerelease(version)) {
    if (!isPrereleaseTag(tag))
      return `${version} is a prerelease and ${tag} is a tag for stable versions. A prerelease goes to next or to a next-<line> tag`
    if (equals) return `${version} is a prerelease, and only a stable version is compared with the prerelease before it`
    return null
  }
  if (isPrereleaseTag(tag)) return `${version} is a stable version and ${tag} is a prerelease tag`
  if (!equals)
    return `${version} is a stable version: name the prerelease it must be identical to, or "none" for a security fix that had no public prerelease`
  if (equals !== 'none') {
    if (!equals.startsWith(`${version}-`)) return `${equals} is not a prerelease of ${version}`
    if (!published.includes(equals)) return `${equals} is not on the registry, so ${version} cannot be compared with it`
  }
  // The section ships in the tarball and is the text of the GitHub release, which is created
  // after the version is public: too late to find it missing.
  if (!rehearsal && notes(changelog, version) === null)
    return `the changelog has no section for ${version}, or an empty one. The chore(release) commit of its prerelease writes it, under "## [${version}]"`
  return null
}

function stamp(dist, commit, version) {
  if (!/^[0-9a-f]{40}$/.test(commit || '')) throw new Error(`"${commit || ''}" is not a commit`)
  if (version !== undefined && !versionShape.test(version)) throw new Error(`"${version}" is not a version`)
  const file = path.join(dist, 'package.json')
  const manifest = JSON.parse(fs.readFileSync(file, 'utf8'))
  if (version !== undefined) manifest.version = version
  manifest.gitHead = commit
  fs.writeFileSync(file, JSON.stringify(manifest, null, 2))
  return manifest
}

const hashOf = (bytes) => crypto.createHash('sha256').update(bytes).digest('hex')

/**
 * The files of a tarball, by path inside `package/`, each with the hash of its bytes, and
 * with the hash it has once the version is taken out of a licence line at its head.
 */
function contents(tarball) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'release-guard-'))
  try {
    execFileSync('tar', ['-xzf', path.resolve(tarball), '-C', folder])
    const manifest = JSON.parse(fs.readFileSync(path.join(folder, 'package', 'package.json'), 'utf8'))
    const licenceLine = `/** @license ${manifest.name} v${manifest.version}\n`
    const files = {}
    const unversioned = {}
    const walk = (directory) => {
      for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
        const full = path.join(directory, entry.name)
        if (entry.isDirectory()) {
          walk(full)
          continue
        }
        const name = path.relative(path.join(folder, 'package'), full).split(path.sep).join('/')
        const bytes = fs.readFileSync(full)
        files[name] = hashOf(bytes)
        const text = bytes.toString('utf8')
        unversioned[name] = text.startsWith(licenceLine) ? hashOf(text.slice(licenceLine.length)) : files[name]
      }
    }
    walk(path.join(folder, 'package'))
    return { files, unversioned, manifest }
  } finally {
    fs.rmSync(folder, { recursive: true, force: true })
  }
}

/**
 * How two tarballs differ.
 *
 * @returns {{ added: string[], removed: string[], changed: string[], versionOnly: string[], fields: string[], identical: boolean }}
 *   `versionOnly` are the changed files that differ in nothing but the version of their
 *   licence line; `fields` are the manifest's top-level fields whose values differ;
 *   `identical` is true when nothing differs but `version` and `gitHead` there and those
 *   licence lines.
 */
function compare(candidate, other) {
  const [now, before] = [contents(candidate), contents(other)]
  const added = Object.keys(now.files)
    .filter((file) => !(file in before.files))
    .sort()
  const removed = Object.keys(before.files)
    .filter((file) => !(file in now.files))
    .sort()
  const changed = Object.keys(now.files)
    .filter((file) => file in before.files && now.files[file] !== before.files[file])
    .sort()
  const fields = [...new Set([...Object.keys(now.manifest), ...Object.keys(before.manifest)])]
    .filter((field) => JSON.stringify(now.manifest[field]) !== JSON.stringify(before.manifest[field]))
    .sort()
  const versionOnly = changed.filter((file) => now.unversioned[file] === before.unversioned[file])
  const identical =
    added.length === 0 &&
    removed.length === 0 &&
    changed.every((file) => file === 'package.json' || versionOnly.includes(file)) &&
    fields.every((field) => field === 'version' || field === 'gitHead')
  return { added, removed, changed, versionOnly, fields, identical, now: now.manifest, before: before.manifest }
}

function render(result, names) {
  const list = (title, items) =>
    items.length === 0 ? [`**${title}:** none`] : [`**${title}:** ${items.length}`, '', ...items.map((item) => `- \`${item}\``)]
  const lines = [`### ${names.candidate} compared with ${names.other}`, '']
  lines.push(
    ...list('Files added', result.added),
    '',
    ...list('Files removed', result.removed),
    '',
    ...list('Files whose bytes differ', result.changed),
    ''
  )
  if (result.versionOnly.length > 0)
    lines.push(
      `Of those, ${result.versionOnly.map((file) => `\`${file}\``).join(' and ')} differ only in the version of the licence line at their head.`,
      ''
    )
  if (result.fields.length === 0) lines.push('**Manifest fields that differ:** none')
  else {
    lines.push('**Manifest fields that differ:**', '', '| Field | Before | Now |', '| --- | --- | --- |')
    for (const field of result.fields)
      lines.push(`| \`${field}\` | \`${JSON.stringify(result.before[field])}\` | \`${JSON.stringify(result.now[field])}\` |`)
  }
  lines.push(
    '',
    result.identical
      ? 'The two are identical apart from `version` and `gitHead` in the manifest and the version in a licence line.'
      : 'The two differ in more than `version`, `gitHead` and the version in a licence line.'
  )
  return `${lines.join('\n')}\n`
}

/**
 * The text of a version's GitHub release: its section of the changelog, without the heading.
 *
 * @param {string} changelog The whole changelog.
 * @param {string} version The version, or a prerelease of it.
 * @returns {string | null} Null when a stable version has no section, or an empty one.
 */
function notes(changelog, version) {
  const base = version.split('-')[0]
  const lines = changelog.split(/\r?\n/)
  const start = lines.findIndex((line) => line.startsWith(`## [${base}]`))
  const end = start === -1 ? -1 : lines.findIndex((line, index) => index > start && line.startsWith('## '))
  const section =
    start === -1
      ? ''
      : lines
          .slice(start + 1, end === -1 ? lines.length : end)
          .join('\n')
          .trim()
  if (version === base) return section === '' ? null : `${section}\n`
  const lead = `A prerelease of ${base}, on a prerelease dist-tag: \`npm install ${'react-json-editor-ajrm'}@${version}\`. Nobody receives it without asking for it.`
  return section === '' ? `${lead}\n` : `${lead}\n\nWhat ${base} will carry:\n\n${section}\n`
}

function options(argv) {
  const found = {}
  for (let index = 0; index < argv.length; index += 1) {
    if (!argv[index].startsWith('--')) throw new Error(`unknown argument ${argv[index]}`)
    const name = argv[index].slice(2)
    if (['identical', 'exact', 'rehearsal'].includes(name)) found[name] = true
    else found[name] = argv[(index += 1)]
  }
  return found
}

function main() {
  const [command, ...rest] = process.argv.slice(2)
  const given = options(rest)
  const { name, version: manifestVersion } = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))
  if (command === 'decide') {
    // Every version is asked for, not the one: npm answers a version it does not have and a
    // registry it cannot reach in the same way.
    const published = [].concat(JSON.parse(execFileSync('npm', ['view', name, 'versions', '--json'], { encoding: 'utf8' })))
    const why = refusal({
      version: given.version,
      tag: given.tag,
      equals: given.equals,
      manifestVersion,
      published,
      changelog: fs.readFileSync(path.resolve(given.changelog || path.join(root, 'CHANGELOG.md')), 'utf8'),
      rehearsal: given.rehearsal,
    })
    if (why) {
      console.error(`release refused: ${why}`)
      process.exit(1)
    }
    console.log(
      `${name}@${given.version} may be released to the dist-tag ${given.tag}${given.rehearsal ? ' (a rehearsal: nothing is submitted)' : ''}`
    )
  } else if (command === 'stamp') {
    const manifest = stamp(path.resolve(given.dist || path.join(root, 'dist')), given.commit, given.version)
    console.log(`${manifest.name}@${manifest.version}: gitHead ${manifest.gitHead}`)
  } else if (command === 'compare') {
    const result = compare(given.candidate, given.with)
    process.stdout.write(render(result, { candidate: path.basename(given.candidate), other: path.basename(given.with) }))
    if (given.identical && !result.identical) process.exit(1)
    if (given.exact && result.added.length + result.removed.length + result.changed.length > 0) process.exit(1)
  } else if (command === 'notes') {
    const text = notes(fs.readFileSync(path.resolve(given.changelog || path.join(root, 'CHANGELOG.md')), 'utf8'), given.version || '')
    if (text === null) {
      console.error(`release refused: the changelog has no section for ${given.version}`)
      process.exit(1)
    }
    process.stdout.write(text)
  } else {
    throw new Error('the command is decide, stamp, compare or notes')
  }
}

if (require.main === module) {
  try {
    main()
  } catch (error) {
    console.error(`release-guard: ${error.message}`)
    process.exit(2)
  }
}

module.exports = { compare, notes, refusal, render, stamp }
