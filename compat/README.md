# Compatibility

What keeps a release of the 2.x line from changing behaviour that nobody decided to change.

| Path | What it is |
| --- | --- |
| `corpus/` | The inputs: those of the repository's issues, a public JSON conformance suite, and generated cases. See its `README.md` |
| `intentional-deltas.json` | The ledger: every place where a release answers an input differently from 2.5.14, the last version published before the restoration |
| `INTENTIONAL-DELTAS.md` | The ledger as a reader is given it. Written from the JSON file; not edited |
| `differential/` | The differential test: it observes 2.5.14 and a candidate over the corpus and holds every difference against the ledger |

## The differential test

```
npm run build:commonjs && npm run build:es && npm run build:copy-files
npm pack ./dist --pack-destination /tmp
npm run differential -- --candidate /tmp/react-json-editor-ajrm-2.5.14.tgz
```

Only `dist/` is ever packed, never the repository root. The test installs 2.5.14 from the
registry and then the candidate into the React 18 environment of the contract suite
(`e2e/contract/react18/`), and in jsdom records for each case what a consumer can observe:

- for a value, what is rendered when it is passed as `placeholder`, the instance's `state`,
  and what `onChange` receives after one update;
- for a text, what `onChange` receives when the content holds that text and is updated, and
  what is rendered afterwards;
- anything thrown on the way, and a case the engine never returns from.

It then fails, with exit code 1, on either of two things:

- **a difference that no entry of the ledger claims.** It is a regression until someone
  decides otherwise;
- **an entry that claims a case which does not differ.** The ledger says more than is true.

It takes about forty seconds. `--save <folder>` keeps both sets of observations and a
`differences.json` with the two observations of every case that differs, which is what to
read before writing an entry. jsdom is not a browser: this test compares what the engine
makes of an input, not typing, the caret or a paste, which the browser suite covers.

## An intentional change

A fix that changes what the component gives back for some input is recorded, not slipped in.
In the commit that makes the fix:

1. Run the differential test with `--save` and read the differences. Every one of them must
   be the change that was meant.
2. Add an entry to `intentional-deltas.json`:

   | Field | Content |
   | --- | --- |
   | `id` | A stable name |
   | `input` | The property values or the text that show the difference, for a reader |
   | `before` | What 2.5.14 does with it |
   | `after` | What the release does with it |
   | `reason` | Why the old behaviour was wrong |
   | `issues` | The numbers of the issues it answers |
   | `release` | The first version with the new behaviour |
   | `test` | The file of the test that pins the new behaviour |
   | `cases` | The ids of the corpus cases that differ because of it. A case belongs to one entry. Empty when the corpus cannot show the change |
   | `pins` | Optional, and required when `cases` is empty: the tests that failed before the change and pass since, each as `contract:<id>` or `browser:<id>`. The id is a key of that suite's `lib/defects.cjs`, whose `fixedIn` the same commit sets to the entry's `release`. A test belongs to one entry |

3. `npm run differential -- --render` writes `INTENTIONAL-DELTAS.md` again.
4. If the corpus has no case that shows the change, add one to `corpus/issues.cjs` first.
5. If the corpus cannot show it, because it is about typing, the caret, a paste, a mount or
   timing, leave `cases` empty and name in `pins` the contract or browser test that does.

`npm run test:ledger` checks that the ledger is well formed, that it names only cases the
corpus has and only tests the suites have, each fixed in the release of its entry, and that
the Markdown view is the one it renders to.
