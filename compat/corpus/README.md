# Test corpus

The inputs the editor's engines are run over. A suite that compares two versions of the
package, or two engines, takes its inputs from here, so that "the same on every input" always
means the same inputs.

```js
const { cases } = require('./compat/corpus/index.cjs')
for (const { id, kind, input } of cases()) …
```

A case is an input and nothing else. What a version of the package does with it is for the
suite that reads the corpus to record; nothing here says what the right answer is, except the
conformance files, which say what strict JSON does.

| Kind | `input` is |
| --- | --- |
| `text` | The content as a user leaves it, typed or pasted |
| `value` | A value passed as `placeholder` |

## The three sources

| Source | Cases | What it is |
| --- | --- | --- |
| `issues.cjs` | 48 | What the reporters of this repository's issues typed, pasted or passed, each with the numbers of its issues |
| `conformance/` | 318 | The parsing tests of JSONTestSuite: 95 texts a JSON parser must accept, 188 it must reject, 35 it may do either with |
| `generate.cjs` | 1,000 | 250 values made from a fixed seed; each as a value, as compact JSON, as indented JSON, and as one of those texts with one thing wrong |

`index.cjs` describes the fields each source adds. Two conformance texts are longer than
10,000 characters (deeply nested brackets); `cases({ large: false })` leaves them out, for an
engine that cannot take them in a reasonable time.

## Where the conformance files come from

`conformance/test_parsing/` is the folder of the same name from
[JSONTestSuite](https://github.com/nst/JSONTestSuite) by Nicolas Seriot, at commit
`1ef36fa01286573e846ac449e8683f8833c5b26a`, unchanged. It is under the MIT licence, which is
kept beside it in `conformance/LICENSE`. `conformance/SHA256SUMS` lists every file with its
checksum, and `.gitattributes` keeps Git from touching their line endings: several are not
valid text, on purpose.

To take a later commit of the suite, replace the folder, write the checksums again with
`sha256sum`, and correct the commit above and the counts in `corpus.test.cjs`.

## Adding a case

- From an issue: add it to `issues.cjs` with the issue's number, as the reporter gave it.
  Give a `value` case where the report passed a `placeholder` and a `text` case where the
  reporter typed or pasted.
- Do not change the seed or the generator's lists to add a case: every generated case
  after the change would be a different one, and every recorded result with it. A change to
  the generator is a new corpus; say so in the commit.

`npm run test:corpus` checks the checksums, the counts, that the generated cases are the same
on every run, and that every case has an id of its own.
