# Packaging fixtures

Twelve small consumers, each with its own toolchain and lockfile: bundlers, frameworks and
test runners that projects really use this package with. One build of
`react-json-editor-ajrm` is installed into each from a tarball, the consumer is built or its
tests are run, and the result is checked for a working editor.

They answer one question about a candidate: does every consumer that works with the last
release still work? `floor.json` is the record of which ones work with 2.5.14, and
`floor.md` is the same as a table.

## Run it

Against a published version:

```
npm run packaging -- --package 2.5.14
```

Against a candidate, held to the record. Only `dist/` is ever packed, never the repository
root:

```
npm run build:commonjs && npm run build:es && npm run build:copy-files
npm pack ./dist --pack-destination /tmp
npm run packaging -- --package /tmp/react-json-editor-ajrm-2.5.14.tgz --floor e2e/packaging/floor.json
```

| Option | Meaning |
| --- | --- |
| `--package <version or tarball>` | Required. What to test |
| `--floor <file>` | Compare with a recorded file. Exit 1 only if a consumer that works there no longer works |
| `--record <file.json>` | Write which consumers work, and the table beside it |
| `--only webpack` | Only the fixtures whose name contains this text |
| `--reuse` | Keep what an earlier run installed in each fixture; install only the package |
| `--work <folder>` | Where the fixtures are copied to and built. Default: a folder in the system's temporary directory |

Without `--floor` the run exits 1 if any consumer does not work, which is so for 2.5.14
itself: two of the twelve never worked. The first run downloads about 1.5 GB of toolchains
and takes several minutes; with npm's cache warm a run takes about a minute.

A fixture is never built where it is kept. Inside this repository a module that the package
needs and fails to declare would be found in the repository's own `node_modules`, and a
broken tarball would pass. The runner refuses a `--work` folder that has a `node_modules`
anywhere above it.

Third-party toolchains run here. They are installed from their lockfiles with install
scripts off, they are given `PATH` and `HOME` and nothing else of the caller's environment,
and their telemetry is switched off.

## What is checked

A bundler that builds without complaint has proved little: the package may have been left
out, or may throw when it runs. So a build is never the check.

| Kind of fixture | The check |
| --- | --- |
| A bundle for the browser | The built script is run in a jsdom window, and the editor must show its first token there |
| A page rendered on a server | The page that Next.js wrote must hold the editor's outer element |
| A test runner | The consumer's own tests must pass. They mount the editor, type into it and drive the wait after a key with fake timers |

jsdom is enough to tell whether a bundle loads and mounts. What a user's keys, caret and
clipboard do is the browser suite's business (`e2e/browser/`).

## The fixtures

| Fixture | The consumer |
| --- | --- |
| `webpack4-react16` | webpack 4 in production mode, `node_modules` not transpiled, React 16. The one that breaks first if the `es/` files gain syntax newer than ES2015 |
| `webpack5-react17` | webpack 5 in production mode, React 17 |
| `vite-react18` | Vite, an application built from `index.html`, React 18 |
| `rollup-commonjs-react18` | Rollup with the node-resolve and commonjs plugins, React 18 |
| `rollup-no-commonjs-documented-paths-react18` | Rollup with no commonjs plugin, the locale from its documented path |
| `rollup-no-commonjs-es-paths-react18` | Rollup with no commonjs plugin, the locale from the `es/` tree |
| `esbuild-react19` | esbuild, bundled and minified, React 19 |
| `next-pages-react19` | Next.js, pages router, built and rendered on the server, React 19 |
| `next-app-react19` | Next.js, app router, the editor in a client component, React 19 |
| `cra5-react18` | Create React App 5, React 18 |
| `jest-react18` | Jest with jsdom, CommonJS and no transform, React 18 |
| `vitest-react19` | Vitest with jsdom, ES module imports, React 19 |

Neither Rollup fixture without the commonjs plugin works with 2.5.14, whichever path the
locale is taken from: `es/err.js` imports a name from `es/mitsuketa/index.js`, which is a
CommonJS file inside the `es/` tree. They are kept so that the day they start to work is
noticed; the run says so and asks for the record to be written again.

## Changing things

- **A new fixture** is a folder under `fixtures/` with a `package.json` that has a
  `description`, a `fixture` block (`kind`: `bundle`, `html` or `command`, and what goes with
  it; see the others), exact versions, and a lockfile. It must not name
  `react-json-editor-ajrm` as a dependency: the runner installs it. Then record again.
- **Recording again**: `npm run packaging -- --package 2.5.14 --record e2e/packaging/floor.json`.
  The record is made from a published version, never from a candidate. A row may go from
  "no" to "yes" there only when a release has made it so.
- **Updating a toolchain** in a fixture is a change to that fixture's `package.json` and
  lockfile alone, checked by a run against 2.5.14 that gives the same table.

## The same tarball under plain Node

`e2e/consumer/consumer.test.cjs` is the other half: it installs the tarball on its own into
an empty project outside the repository and loads every file of it with `require` and with
`import`, each in a process of its own.

```
PACKAGE_TARBALL=/tmp/react-json-editor-ajrm-2.5.14.tgz npm run consumer
```
