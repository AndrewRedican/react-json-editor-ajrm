/*
 * Serve the built pages to the browsers under test.
 *
 *   node lib/server.cjs <folder> <port>
 *
 * A page asked for with `?policy=<name>` is sent with a content policy in its headers, so that the
 * same bundle can be tried under the restrictions an application may run with:
 *
 *   styles         no inline style: a `style` attribute in markup is refused, while a style
 *                  set through an element's `style` object is not
 *   trusted-types  a string may not be assigned to `innerHTML` and its like
 *   both           the two together
 */
'use strict'

const fs = require('node:fs')
const http = require('node:http')
const path = require('node:path')

const [folder, port] = process.argv.slice(2)
const root = path.resolve(folder)

const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json' }

const styles = "default-src 'none'; script-src 'self'; style-src 'self'"
const trustedTypes = "require-trusted-types-for 'script'"
const policies = { styles, 'trusted-types': trustedTypes, both: `${styles}; ${trustedTypes}` }

http
  .createServer((request, response) => {
    const url = new URL(request.url, 'http://localhost')
    const file = path.join(root, decodeURIComponent(url.pathname))
    if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
      response.writeHead(404).end('not found')
      return
    }
    const headers = { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' }
    const policy = policies[url.searchParams.get('policy')]
    if (policy) headers['Content-Security-Policy'] = policy
    response.writeHead(200, headers).end(fs.readFileSync(file))
  })
  .listen(Number(port), '127.0.0.1')
