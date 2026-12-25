/*
 * The verdict on a measured bundle, and the record it is held to.
 *
 *   node --test e2e/browser/lib/size.test.cjs
 */
'use strict'

const assert = require('node:assert/strict')
const { test } = require('node:test')

const record = require('../size.json')
const { entry, verdict } = require('./size.cjs')

const before = { minified: 50000, gzip: 14000, tolerance: 0.05 }

test('a bundle no larger than the record is within it', () => {
  assert.deepEqual(verdict({ minified: 50000, gzip: 14000 }, before).over, [])
  assert.deepEqual(verdict({ minified: 41000, gzip: 12000 }, before).over, [])
})

test('a bundle may be larger by the tolerance and not by a byte more', () => {
  assert.deepEqual(verdict({ minified: 52500, gzip: 14700 }, before), { limits: { minified: 52500, gzip: 14700 }, over: [] })
  assert.match(verdict({ minified: 52501, gzip: 14700 }, before).over[0], /^minified, the bundle is 52501 bytes: 1 over the 52500 allowed$/)
  assert.match(verdict({ minified: 52500, gzip: 14701 }, before).over[0], /^minified and gzipped, the bundle is 14701 bytes: 1 over/)
})

test('each size that is over is named', () => {
  assert.equal(verdict({ minified: 60000, gzip: 20000 }, before).over.length, 2)
})

test('the record is the size with a published version, and its tolerance is a small part of it', () => {
  assert.match(record.package, /^\d+\.\d+\.\d+$/)
  assert.ok(Number.isInteger(record.minified) && record.minified > 0)
  assert.ok(Number.isInteger(record.gzip) && record.gzip > 0 && record.gzip < record.minified)
  assert.ok(record.tolerance >= 0 && record.tolerance <= 0.1)
})

test('what is measured is the two imports the README documents', () => {
  assert.match(entry, /^import JSONInput from 'react-json-editor-ajrm'$/m)
  assert.match(entry, /^import locale from 'react-json-editor-ajrm\/locale\/en'$/m)
})
