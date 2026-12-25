# Contract suite

Checks one build of `react-json-editor-ajrm` against what its consumers depend on: the import
paths and their shapes, the manifest, the component's properties, the values passed to
`onChange`, the rendered DOM, the instance and its `state`, the locale objects, the syntax
level of the files, and how the editor behaves under StrictMode, Suspense, hydration and
server rendering.

The suite never loads `src/`. It installs a tarball into a small consumer project, beside one
version of React, and tests what is installed. So it runs the same way on a version from the
registry and on a candidate packed from this repository.

## Run it

Against a published version:

```
npm run contract -- --package 2.5.14
```

Against a candidate. Only `dist/` is ever packed, never the repository root:

```
npm run build:commonjs && npm run build:es && npm run build:copy-files
npm pack ./dist --pack-destination /tmp
npm run contract -- --package /tmp/react-json-editor-ajrm-2.5.14.tgz
```

| Option | Meaning |
| --- | --- |
| `--package <version or tarball>` | Required. What to test |
| `--react 16.2,18` | The Reacts to run on: a major, or `16.2` for the floor. Default: all five |
| `--mode development` | `development`, `production` or `both`. Default: both |
| `--only paths` | Only the test files whose name contains this text |
| `--reuse` | Skip the installs and test what is already in the environments |

Each run ends with a table, one row per React and mode, and exits 1 if any row failed. A full
run is eight rows. With npm's cache warm it takes about half a minute, most of it installing.

## What is here

| Path | What it is |
| --- | --- |
| `run.cjs` | The runner: installs, then starts `node --test` once per React and mode |
| `react16/` to `react19/` | One consumer project per React, each with its own lockfile: React 16.14, 17.0, 18.3 and 19.3, with jsdom and a parser |
| `react16.2/` | The floor: React 16.2.0 and `@babel/runtime` 7.0.0-rc.0 exactly, the oldest versions the manifest admits. Tests of StrictMode and Suspense are skipped there: that React has neither |
| `lib/harness.cjs` | Loads the package as a consumer does, mounts the editor, sends keys and pastes |
| `lib/defects.cjs` | The defects of the published package that a test demonstrates |
| `tests/*.test.cjs` | The tests, one file per section of the contract |

## Known defects

A test states what a consumer is entitled to. Where the published package does not deliver
it, the test names the defect:

```js
test('an edit still reaches onChange', { expectFailure: knownDefect('strict-mode-stops-updates') }, …)
```

While the defect is in the package under test, the test is expected to fail, and the report
shows it as passed with `# EXPECTED FAILURE`. The last column of the table counts them.

When a change fixes the defect, that test starts to pass and the run fails, on purpose: the
fix and the registry change together. The commit that fixes a defect sets its `fixedIn` in
`lib/defects.cjs` to the version that will carry the fix. From then on a candidate must pass
the test, and so must that version and every later one from the registry, while older
published versions are still expected to fail it.

## Adding a test

- Write what a consumer can observe, through the installed package only.
- Run it against the published version first. If it fails there, either the expectation is
  wrong or it is a defect: add the defect to `lib/defects.cjs` and mark the test.
- Mount with `mountEditor`, and once per entry of `roots` when the way of mounting matters:
  React 18 is tested with both `ReactDOM.render` and `createRoot`.
- jsdom is not a browser. It does not edit text, move a caret or paste. A test here can show
  which handler ran and what the component did with the content it was given. Anything about
  typing, the caret, selection, undo or timing needs a real browser and is not tested here.
- A new React major is a new `react<major>/` folder with its own `package.json` and lockfile.
