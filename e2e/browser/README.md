# Browser suite

Checks one build of `react-json-editor-ajrm` in Chromium, Firefox and WebKit: what a user's
keys do, where the caret is after the editor renders, undo, the clipboard, a drop, an editor
in another window, hydration, a page with a content policy, and the line numbers.

The contract suite beside it runs in jsdom, which does not edit text, move a caret or paste.
Everything of that kind is tested here, with real key presses in real browsers.

Like the contract suite, this one never loads `src/`. It installs a tarball beside each React
in `e2e/contract/react16/` to `react19/`, bundles a page from each as a consumer's bundler
would, and drives that page. So it runs the same way on a version from the registry and on a
candidate packed from this repository.

## Run it

Once, install Playwright and its browsers. The suite keeps its own `package.json`, so that
nothing of it reaches the root's dependencies:

```
cd e2e/browser
npm ci --ignore-scripts
npx playwright install --with-deps chromium firefox webkit
```

Against a published version:

```
npm run browser -- --package 2.5.14
```

Against a candidate. Only `dist/` is ever packed, never the repository root:

```
npm run build:commonjs && npm run build:es && npm run build:copy-files
npm pack ./dist --pack-destination /tmp
npm run browser -- --package /tmp/react-json-editor-ajrm-2.5.14.tgz
```

| Option | Meaning |
| --- | --- |
| `--package <version or tarball>` | Required. What to test |
| `--react 16,18` | The React majors to run on. Default: all four |
| `--browser chromium` | The browsers to run in. Default: `chromium,firefox,webkit` |
| `--only caret` | Only the files whose name contains this text |
| `--measure` | Take the measurements of `measure/` in place of running the tests |
| `--record <folder>` | Write what was observed into this folder; see "Baselines" |
| `--reuse` | Skip the installs and use what is already in the environments |

Each run ends with a table, one row per project, and exits 1 if any row failed. A project is
a browser, a React and a way of mounting: `chromium-react18-concurrent` is Chromium with
React 18 on a root made by `createRoot`, and `legacy` is `ReactDOM.render`. A full run is 15
projects and takes about six minutes on four cores.

When a test fails, Playwright keeps a trace of it under `results/output/`:
`npx playwright show-trace <the trace.zip>` from this folder shows each step and the page at
that step.

## What is here

| Path | What it is |
| --- | --- |
| `run.cjs` | The runner: installs, builds the pages, starts Playwright, prints the table |
| `playwright.config.cjs` | The projects, and the server that serves the pages |
| `page/harness.js` | What runs in the page beside the editor: mounts it, records each `onChange`, reads the caret and the nodes of the content |
| `lib/build.cjs` | Bundles a page for one React, in its development and its production build |
| `lib/server.cjs` | Serves the pages, with a content policy when the address asks for one |
| `lib/suite.cjs` | The fixtures and the `editor` object the tests are written with |
| `lib/defects.cjs` | The defects of the published package that a test demonstrates |
| `lib/report.cjs`, `lib/render.cjs` | Read Playwright's report and write a baseline folder |
| `tests/*.spec.cjs` | The tests, one file per subject |
| `measure/*.spec.cjs` | The measurements: time, memory, what each browser leaves in the content, accessibility |

`build/` and `results/` are made by a run and are not committed.

## Known defects

A test states what a user is entitled to. Where the published package does not deliver it,
the test names the defect just before the assertion the defect breaks:

```js
defect('caret-lost-on-update', root === 'concurrent')
expect(solid((await editor.caret()).before)).toBe("{name:'valuX")
```

The second argument says where the defect shows; left out, it shows everywhere. While the
defect is in the package under test, the test is expected to fail there, and the last column
of the table counts it. A test that was expected to fail and passes fails the run, on
purpose: either the defect is fixed, and its `fixedIn` in `lib/defects.cjs` is set to the
version that will carry the fix, or the place it shows was stated too widely.

`fixedIn` means what it means in the contract suite: from that version on, a candidate and
every later published version must pass the test, while older published versions are still
expected to fail it.

## Baselines

`--record <folder>` writes what a run observed, in a form that can be committed and compared:

```
npm run browser -- --package 2.5.14 --record benchmarks/baselines/2.5.14
npm run browser -- --package 2.5.14 --reuse --measure --record benchmarks/baselines/2.5.14
```

The first writes `behaviour.json`: every test, and in each project whether what it states
holds or which defect it demonstrates. The second writes `measurements.<browser>.json`. Both
write `RESULTS.md` from the JSON files, as tables for a reader.

The measurements run one at a time, on React 18 with `createRoot`. At 50,000 lines one update
of the published editor holds the page for minutes, so a measurement that has no result in
five minutes is recorded as unfinished. They are not run in CI, because a shared machine gives
no time that can be compared.

## Adding a test

- Write what a user can observe, with real keys: `page.keyboard`, the `editor` object of
  `lib/suite.cjs`, and the clipboard through `editor.copy` and a real paste shortcut. Do not
  dispatch events from a script; a browser treats them differently from a user's.
- An update happens when the wait after the last key is over. `editor.change(action)` does
  the action and waits for the `onChange` that follows; `editor.attempt(action)` is for when
  none may come; `editor.settle()` waits long enough for one to have come.
- Compare content with `plain()` when white space is not the point, and name a place in the
  content with `solid()`, the text before it with the white space taken out: the editor
  indents the content again on every update.
- Run it against the published version first, in all three browsers. If it fails there,
  either the expectation is wrong or it is a defect: add the defect to `lib/defects.cjs` and
  mark the test, as narrowly as it shows.
- A test runs on every React and way of mounting. When one of them differs, say so with the
  `react` and `root` fixtures rather than leaving it out.
- A composition by an input method can only be driven in Chromium, through its debugging
  protocol. Such a test skips itself elsewhere and says why.

## The size of the bundle

What the two imports of the README cost a consumer is measured on the same tarball: they are
bundled and minified by this suite's esbuild from an environment of the contract suite, with
React left out. No browser is needed.

```
npm run bundle-size -- --package /tmp/react-json-editor-ajrm-2.5.14.tgz
```

`size.json` is the record: the size with 2.5.14, minified and after gzip, and the part of it a
candidate may add (`tolerance`). The run fails when either size is over that. A fix that needs
more room raises the tolerance in its own commit; the record itself is written again only
from a published version, with `--package <version> --record`. `npm run test:bundle-size`
tests the verdict.
