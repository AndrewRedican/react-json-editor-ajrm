/*
 * Generated cases: values made from a seed, each written out the ways a user might hold it,
 * and damaged copies of those texts for the paths that report an error.
 *
 * The same seed gives the same cases on every machine and every Node: the only source of
 * chance is the generator below, and nothing depends on the order of object keys beyond
 * insertion order.
 */
'use strict'

/** A small seeded generator of numbers in [0, 1): mulberry32. */
function random(seed) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let mixed = state
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1)
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61)
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
  }
}

// What strings and keys are made of: words, and the characters that have a meaning to a
// lexer of JSON or of JavaScript object syntax.
const words = ['a', 'id', 'name', 'value', 'item', 'true', 'false', 'null', '0', '42', 'été', '日本', 'key 1', 'x-y', 'under_score', '$ref']
const marks = [' ', '  ', '"', "'", '\\', '/', ':', ',', '{', '}', '[', ']', '\n', '\t', '-', '.', 'e', '\u00e9', '\u2028', '😀']
const numbers = [0, 1, -1, 42, 0.5, -0.25, 1e3, 1.5e-7, 123456789, 2 ** 53, -(2 ** 31), 3.141592653589793, 1e21, 5e-324]

function generator(seed) {
  const next = random(seed)
  const below = (limit) => Math.floor(next() * limit)
  const pick = (list) => list[below(list.length)]

  const text = () => {
    let made = ''
    for (let parts = below(4); parts >= 0; parts -= 1) made += next() < 0.7 ? pick(words) : pick(marks)
    return made
  }
  const key = () => (next() < 0.8 ? pick(words) : text())

  const value = (depth) => {
    const kind = depth >= 4 ? below(5) : below(8)
    if (kind === 0) return text()
    if (kind === 1) return pick(numbers)
    if (kind === 2) return next() < 0.5
    if (kind === 3) return null
    if (kind === 4) return ''
    if (kind <= 6) {
      const made = {}
      for (let count = below(5); count > 0; count -= 1) made[key()] = value(depth + 1)
      return made
    }
    return Array.from({ length: below(5) }, () => value(depth + 1))
  }

  /** The root is an object or an array, as a `placeholder` is. */
  const root = () => {
    if (next() < 0.75) {
      const made = {}
      for (let count = 1 + below(5); count > 0; count -= 1) made[key()] = value(1)
      return made
    }
    return Array.from({ length: 1 + below(5) }, () => value(1))
  }

  /** A text with one thing wrong with it: a character gone, doubled, or put in. */
  const damage = (source) => {
    const at = below(source.length)
    const how = below(4)
    if (how === 0) return source.slice(0, at) + source.slice(at + 1)
    if (how === 1) return source.slice(0, at) + source[at] + source.slice(at)
    if (how === 2) return source.slice(0, at) + pick(['{', '}', '[', ']', ',', ':', '"', "'", '\\', '-', '1', 'x', ' ']) + source.slice(at)
    return source.slice(0, at)
  }

  return { root, damage }
}

/**
 * The generated cases.
 *
 * @param {object} [options]
 * @param {number} [options.seed] The seed; the default is the one the corpus is read with.
 * @param {number} [options.values] How many values to make. Each gives four cases.
 * @returns {object[]} Cases shaped like those of `issues.cjs`, with ids `generated-<n>-<form>`.
 */
function generate({ seed = 20261225, values = 250 } = {}) {
  const { root, damage } = generator(seed)
  const cases = []
  for (let index = 0; index < values; index += 1) {
    const made = root()
    const id = `generated-${String(index).padStart(3, '0')}`
    const compact = JSON.stringify(made)
    const spaced = JSON.stringify(made, null, 2)
    cases.push({ id: `${id}-value`, kind: 'value', input: made })
    cases.push({ id: `${id}-compact`, kind: 'text', input: compact })
    cases.push({ id: `${id}-spaced`, kind: 'text', input: spaced })
    cases.push({ id: `${id}-damaged`, kind: 'text', input: damage(index % 2 === 0 ? compact : spaced) })
  }
  return cases
}

module.exports = { generate }
