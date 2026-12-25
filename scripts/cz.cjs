#!/usr/bin/env node
// The guided commit prompt, `npm run cz`. It is cz from @hyperfrontend/versioning with two
// changes: the scope step offers the scopes commit.config.cjs allows (cz 0.14 offers only the
// names of the projects the staged files belong to, which here is one), and the body,
// breaking-change and issue steps are left out, because this repository's messages are one line.
'use strict'

const path = require('node:path')

// The first scope whose pattern matches every staged file is the one the prompt opens on.
const GUESSES = [
  ['ci', /^\.github\//],
  ['deps', /^(package-lock\.json|e2e\/[^/]+\/package-lock\.json)$/],
  ['release', /^CHANGELOG\.md$/],
  ['editor', /^(src|test|compat|e2e|benchmarks)\//],
]

/**
 * The scope the prompt opens on for a set of staged files.
 *
 * @param {string[]} files Paths relative to the repository root, with forward slashes.
 * @returns {string} A scope of commit.config.cjs; `repo` when no single scope covers them all.
 */
const guess = (files) => {
  const found = GUESSES.find(([, pattern]) => files.every((file) => pattern.test(file)))
  return found ? found[0] : 'repo'
}

/**
 * The scopes a message may carry.
 *
 * @param {object} config What commit.config.cjs exports.
 * @returns {string[]} The list under `scope-enum`.
 */
const scopesOf = (config) => {
  const rule = (config.validateRuleset || {})['scope-enum']
  const scopes = (rule && rule[1] && rule[1].scopes) || []
  if (scopes.length === 0) throw new Error('cz: commit.config.cjs lists no scopes under scope-enum')
  return scopes
}

async function main() {
  const author = require('@hyperfrontend/versioning/commits/author')
  const cwd = process.cwd()
  const { config } = await author.loadCommitConfig({ cwd })
  const scopes = scopesOf(config)

  const scopesFromConfig = {
    id: 'resolve-scope',
    async run(context) {
      const staged = context.config.stagedPathsProvider({ cwd: context.config.cwd })
      if (staged.length === 0) return author.cancelled(new Error(author.EMPTY_STAGING_MESSAGE))
      context.candidateScopes = scopes
      context.defaultScope = guess(staged.map((file) => path.relative(cwd, file).split(path.sep).join('/')))
      return author.done()
    },
  }

  const steps = [scopesFromConfig, author.typeStep, author.scopeStep, author.subjectStep, author.previewStep, author.commitStep]
  const outcome = await author.runAuthorSession(author.createAuthorSession({ steps, config: { ...config, cwd } }))
  if (outcome.status === 'committed') return 0
  if (outcome.error) process.stderr.write(`${outcome.error.message}\n`)
  return outcome.error ? 1 : 130
}

if (require.main === module) {
  main().then(
    (code) => process.exit(code),
    (error) => {
      process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`)
      process.exit(1)
    }
  )
}

module.exports = { guess, scopesOf }
