/*
 * Which combinations a run is made of. The configuration makes its projects from these, and
 * a baseline says with them what a measurement was taken on.
 */
'use strict'

/** The ways a React can mount a tree. The last one is what a new application would use. */
const rootsOf = (major) => (Number(major) >= 19 ? ['concurrent'] : Number(major) === 18 ? ['legacy', 'concurrent'] : ['legacy'])

/**
 * The tests run on every React; a measurement is taken once in each browser, on React 18
 * with `createRoot` where that is built.
 *
 * @param {{ major: string, version: string }[]} reacts The Reacts a page was built for.
 * @returns {{ major: string, react: string, root: string }}
 */
function measuredOn(reacts) {
  const { major, version } = reacts.find((react) => react.major === '18') || reacts[reacts.length - 1]
  return { major, react: version, root: rootsOf(major).slice(-1)[0] }
}

module.exports = { measuredOn, rootsOf }
