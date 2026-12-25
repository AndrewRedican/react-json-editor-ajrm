# react-json-editor-ajrm

A React component for viewing and editing JSON as text, with syntax colouring and localised
error messages. One published package, built from this repository.

## What must never break

Tens of thousands of projects install this package every week, many on old toolchains. In the
2.x line no consumer may have to change code to upgrade.

- Every import path that resolves in the published 2.5.14 tarball keeps resolving, with the
  same shape. `require('react-json-editor-ajrm')` returns `{ default, __esModule }`, never the
  component itself.
- The published manifest keeps `main` and `module`, gains no `exports` map, declares no
  `engines`, and keeps `react` and `react-dom` at `>=16.2.0`.
- `JSONInput` stays a class component. Its `state` keys, its properties and their defaults,
  the element ids and `name` attributes it renders, and the keys of the object passed to
  `onChange` stay as they are.
- New behaviour is a new optional property whose default changes nothing.
- A fix that changes what the component outputs is recorded in
  `compat/intentional-deltas.json` with a test.

If a change would touch any of these, stop and ask.

## Commits

`type(scope): subject`, one line, imperative, no full stop, at most 72 characters. Lower case,
as in hyperfrontend, except a name written as the code writes it (`onChange`, `JSONInput`).
No body. No trailers of any kind, including co-author and tool attribution lines.

- Types: `feat` `fix` `security` `docs` `style` `refactor` `perf` `test` `build` `ci` `chore`
  `revert`.
- Scopes: `editor` for anything in the published package; `repo`, `ci`, `deps`, `release` for
  the rest. The list is in `commit.config.cjs`. `npm run cz` asks for each part in turn.
- `feat` releases a minor; `fix`, `security`, `perf` and `revert` release a patch; nothing else
  releases. A breaking change is not allowed in 2.x.
- A correction to code that no release has shipped is not a `fix`.
- One logical change per commit, with its test. Never reformat and change in the same commit.
- Never use `--no-verify`. Never force-push. Never rewrite history on the default branch.

The hooks are hyperfrontend's: `hooks.config.ts` names their steps, and the `commit-msg` step
refuses a message that breaks the first two paragraphs. A clone has them after
`npx hf generate hooks`; the devcontainer runs that. If `.git/hooks/commit-msg` does not
exist, run it before the first commit. `HF_HOOKS=0` and `HF_HOOKS_SKIP` are `--no-verify` by
another name and are not used.

## Branches

The default branch is `main`, and work is committed directly on it: small, safe, discrete
chunks, one logical change per commit, with `main` releasable after each. Nothing is pushed
unless the owner asks. A commit that has been pushed is corrected with a new commit, never
amended or rebased.

## Releases

Nothing is published from a developer's machine. The release workflow builds, tests, packs,
waits for the owner's approval, and submits the tarball to npm, where the owner approves it
again. A release goes to a prerelease dist-tag first, except a security fix, which is verified
privately and published together with its advisory.

Only `dist/` is ever packed. Never run `npm pack` or `npm publish` at the repository root.

Do not edit `version` in `package.json`, `CHANGELOG.md` or tags, except in the single
`chore(release)` commit that a release is made of.

## Working here

- Do not push, open pull requests, comment on issues, or change settings unless asked. Commit
  only in the way the owner has said they want commits made.
- Never run `git clean` with `-x`.
- Add no runtime dependency. Code from other packages that must run in the browser is bundled.
- The CommonJS output is ES5 and the `es/` output is ES2015. Do not use newer syntax in a way
  the build does not lower.
- The sources are TypeScript, checked in strict mode by `npm run typecheck` and built by
  Babel, which only removes the types. Until the build is replaced, a change that is only
  about types leaves `dist/` byte for byte as it was: build before and after, and compare.
- Types and their comments live in `src/types.ts`, which is not built. Babel carries a comment
  on a type into the published file, so a built file gets no new comment.
- Babel 7.0 reads the TypeScript of 2018. In a built file there is no `import type`,
  `as const`, `satisfies`, `?.` or `??`.
- In a built file a type is a name, a keyword, a union or an array. An inline `{ … }` type
  made Babel rename an unrelated variable in the output; give the shape a name in
  `src/types.ts`.
- jsdom is not a browser. Anything about typing, caret, selection, paste, undo or timing is
  verified in the browser suite before it is called fixed.
