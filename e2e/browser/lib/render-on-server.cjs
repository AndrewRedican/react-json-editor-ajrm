/*
 * Print the markup a server sends for the editor: `renderToString` with the React and the
 * package of one consumer project, loaded with `require` as a server loads them.
 *
 *   node render-on-server.cjs <consumer project> <properties.json>
 */
'use strict'

const fs = require('node:fs')
const path = require('node:path')
const { createRequire } = require('node:module')

const [environment, propertiesFile] = process.argv.slice(2)
const consumer = createRequire(path.join(environment, 'package.json'))

const React = consumer('react')
const { renderToString } = consumer('react-dom/server')
const JSONInput = consumer('react-json-editor-ajrm').default
const locale = consumer('react-json-editor-ajrm/locale/en').default
const properties = JSON.parse(fs.readFileSync(propertiesFile, 'utf8'))

// The same element page/harness.js hydrates, without the callbacks, which leave no markup.
const markup = renderToString(React.createElement(JSONInput, { id: 'editor', locale, ...properties }))

// The render has left an interval running; leave without waiting for it.
process.stdout.write(markup, () => process.exit(0))
