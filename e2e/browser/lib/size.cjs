/*
 * What the documented imports cost a consumer: the two lines of the README, bundled and
 * minified by esbuild as an application's bundler would, with React left out.
 *
 * The record, ../size.json, is the size with the last release before the restoration. A
 * candidate may be larger by the record's `tolerance` and no more; a fix that needs more
 * raises the tolerance in its own commit, where it is seen.
 */
'use strict'

const zlib = require('node:zlib')

const packageName = 'react-json-editor-ajrm'

/** The module a consumer writes, as the README shows it. */
const entry = [
  `import JSONInput from '${packageName}'`,
  `import locale from '${packageName}/locale/en'`,
  'export { JSONInput, locale }',
  '',
].join('\n')

/**
 * Bundle the documented imports from a consumer project and measure the result.
 *
 * @param {string} environment A consumer project in which the package is installed.
 * @returns {Promise<{ minified: number, gzip: number }>} Bytes, and bytes after gzip at level 9.
 */
async function measure(environment) {
  // Loaded here, so that the verdict can be tested where esbuild is not installed.
  const esbuild = require('esbuild')
  const result = await esbuild.build({
    stdin: { contents: entry, resolveDir: environment, sourcefile: 'consumer.js' },
    bundle: true,
    minify: true,
    format: 'esm',
    platform: 'browser',
    external: ['react', 'react-dom'],
    write: false,
    logLevel: 'silent',
  })
  const bytes = Buffer.from(result.outputFiles[0].contents)
  return { minified: bytes.length, gzip: zlib.gzipSync(bytes, { level: 9 }).length }
}

/**
 * Hold a measurement against the record.
 *
 * @param {{ minified: number, gzip: number }} measured
 * @param {{ minified: number, gzip: number, tolerance: number }} record The sizes with the
 *   recorded version, and the part of them a candidate may add: 0.05 is five in a hundred.
 * @returns {{ limits: { minified: number, gzip: number }, over: string[] }} The most a
 *   candidate may weigh, and a sentence for each size that is over it.
 */
function verdict(measured, record) {
  const limits = {
    minified: Math.floor(record.minified * (1 + record.tolerance)),
    gzip: Math.floor(record.gzip * (1 + record.tolerance)),
  }
  const over = []
  for (const [kind, label] of [
    ['minified', 'minified'],
    ['gzip', 'minified and gzipped'],
  ])
    if (measured[kind] > limits[kind])
      over.push(`${label}, the bundle is ${measured[kind]} bytes: ${measured[kind] - limits[kind]} over the ${limits[kind]} allowed`)
  return { limits, over }
}

module.exports = { entry, measure, verdict }
