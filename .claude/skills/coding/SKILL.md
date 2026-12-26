---
name: coding
description: Coding conventions for react-json-editor-ajrm while its legacy Babel build stands, covering what a built source file may contain, the checks to run and the recipe for a fix. Use when refactoring, adding features, fixing bugs, or writing any code or test for the published package.
---

# Coding Skill

Tens of thousands of projects install this package every week. In 2.x no consumer changes code to upgrade.

## Reference Locations

| What                                   | Where                                                                           |
| -------------------------------------- | ------------------------------------------------------------------------------- |
| Published sources (built, unformatted) | `src/index.tsx`, `src/err.ts`, `src/themes.ts`, `src/locale/`, `src/mitsuketa/` |
| Types and their comments (not built)   | `src/types.ts`                                                                  |
| Legacy tests                           | `test/`                                                                         |
| Contract suite (jsdom, React 16.2–19)  | `e2e/contract/`                                                                 |
| Browser suite (Playwright)             | `e2e/browser/`                                                                  |
| Corpus and differential test           | `compat/`                                                                       |
| Known defects                          | `e2e/contract/lib/defects.cjs`, `e2e/browser/lib/defects.cjs`                   |
| Ledger of output changes               | `compat/intentional-deltas.json` → `compat/INTENTIONAL-DELTAS.md`               |

## Gate

Stop and ask before a change touches any of these:

- An import path that resolves in the published tarball, or its shape (`require('react-json-editor-ajrm')` returns `{ default, __esModule }`).
- The manifest: `main` and `module`, no `exports`, no `engines`, `react` and `react-dom` at `>=16.2.0`.
- `JSONInput` as a class component: its `state` keys, properties and defaults, element ids and `name` attributes, the keys passed to `onChange`.
- A runtime dependency (none is added).

New behaviour is a new optional property whose default changes nothing.

## Built Files

Babel 7.0 only removes the types, and prints the rest as the source has it.

```typescript
// ❌ syntax newer than the TypeScript of 2018
import type { Foo } from './types'
const a = b?.c ?? d
const list = ['x'] as const
// ✅
import { Foo } from './types'
const a = b && b.c !== undefined ? b.c : d

// ❌ inline object type (Babel renamed an unrelated variable in the output)
const add = (token: { string: string; type: string }) => {}
// ✅ name the shape in src/types.ts
const add = (token: RawToken) => {}
```

- **No new comment** in a built file: Babel carries it into the published file. Comments go on the type in `src/types.ts`.
- **No new built source file**: the contract suite pins the tarball's file list. Helpers go into `src/index.tsx`.
- **No new console message.**
- `src/` is not formatted; `src/mitsuketa/` stays as it is.
- A change that is only about types leaves `dist/` byte for byte as it was: build before and after, and compare.

## Validation Workflow

```bash
npm run typecheck
npm run lint                    # zero errors, no new warning
npm run format:check
npm run build                   # also runs the legacy tests
npm pack ./dist --pack-destination /tmp/pack      # never pack the repository root
npm run contract -- --package /tmp/pack/react-json-editor-ajrm-2.5.14.tgz
npm run differential -- --candidate /tmp/pack/react-json-editor-ajrm-2.5.14.tgz
npm run browser -- --package /tmp/pack/react-json-editor-ajrm-2.5.14.tgz --browser chromium,firefox,webkit
npm run bundle-size -- --package /tmp/pack/react-json-editor-ajrm-2.5.14.tgz
```

**jsdom is not a browser.** Typing, caret, selection, paste, drop, undo and timing are proven in the browser suite, in all three browsers, before they are called fixed.

## Fixing a Bug

One commit holds all of it:

1. The failing test, in the contract suite, the browser suite or both. It must fail on the published version: `npm run contract -- --package 2.5.14 --only <file>`.
2. The defect in the suite's `defects.cjs` with `fixedIn` set to the release that will carry it. A fixed defect left open fails the run.
3. The fix in `src/`, with the casts and `!` that held the defect in place removed.
4. When a consumer or a user can observe the change: an entry in `compat/intentional-deltas.json`, citing corpus `cases` or, with `cases: []`, `pins` (`contract:<defect>`, `browser:<defect>`); then `npm run differential -- --render` and `npm run test:ledger`.

## Checklist

- [ ] Nothing under Gate touched without the owner's answer
- [ ] No new syntax, comment, file or console message in what is built
- [ ] Test fails on the published version and passes on the candidate
- [ ] Defect record and ledger entry in the same commit as the fix
- [ ] Contract suite on every React, both modes; browser suite in three browsers
- [ ] Differential test: every difference is in the ledger
