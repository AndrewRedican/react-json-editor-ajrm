---
name: commit-messages
description: Write conventional commits for react-json-editor-ajrm, with its types, closed scope list, one-line subjects, atomic commits and what only a release may touch. Use when committing, splitting work into commits, choosing a commit scope/type, or asked about commit format.
---

# Commit Messages

Format: `type(scope): subject`, one line, lowercase subject, no period, imperative mood, at most 72 characters.

## Paths

| Role                     | Where                                                                      |
| ------------------------ | -------------------------------------------------------------------------- |
| Types, scopes, rules     | `commit.config.cjs` (after a change: `npm run test:commit-msg`)            |
| Message check            | `.githooks/commit-msg` (the `commit-msg` step of `hooks.config.ts`)        |
| Guided prompt            | `npm run cz` (`scripts/cz.cjs`)                                            |
| Hooks                    | `hooks.config.ts` (pre-commit format, commit-msg, pre-push audit + checks) |
| Ledger of output changes | `compat/intentional-deltas.json` (see `coding` skill)                      |

## Types

`feat` `fix` `security` `docs` `style` `refactor` `perf` `test` `build` `ci` `chore` `revert`

Version impact: `feat` → minor · `fix`/`security`/`perf`/`revert` → patch. Other types never release. **No breaking change in 2.x**: the hook refuses `!` and a footer.

**Unreleased code**: a correction to code that no release has shipped is never `fix`, since no consumer met the bug: type it `refactor`, `chore` or whatever else fits (`test`, `docs`, `ci`); the subject may still say it fixes something.

## Scopes

A closed list; the hook refuses any other.

| Scope     | Covers                                                                       |
| --------- | ---------------------------------------------------------------------------- |
| `editor`  | Anything in the published package: `src/`, what `dist/` ships, and its tests |
| `repo`    | Repository documents, templates, hooks, workspace configuration              |
| `ci`      | Workflows and the scripts only they run                                      |
| `deps`    | Dependency changes                                                           |
| `release` | The release workflow, its guard, and the `chore(release)` commit             |

✓ `fix(editor): read each text node of a pasted text once` `ci(release): measure the bundle of the documented imports`
✗ `fix(src): …` `test(e2e): …` `chore: …` (directory names, no scope)

## Subject

- Concise one-liner stating **what**, not why. Lower case, except a name written as the code writes it (`onChange`, `JSONInput`).
- No body, ever. The why goes in the pull request (see `pr-description` skill).
- No AI attribution lines, no co-author trailers.

## Atomic

Each commit is self-contained: it builds, its tests pass, and it makes one logical change, with its test. Split by concern, order foundation → dependent. Never reformat and change in the same commit.

## Committing

- `git commit -m "type(scope): subject"` or `npm run cz`.
- **`--no-verify` is forbidden**, and so are `HF_HOOKS=0` and `HF_HOOKS_SKIP`, which are the same thing. Hooks are the contract. No `.git/hooks/commit-msg`? Run `npx hf generate hooks` first.
- A pushed commit is corrected with a new commit: never amend, rebase or force-push.
- Work goes on a branch and reaches `main` through a pull request (see `create-pr` skill).

## Never commit by hand

Only the single `chore(release)` commit that a release is made of touches these:

- `CHANGELOG.md`
- `version` in `package.json`
- Git tags

## Checklist

- [ ] Scope is one of the five
- [ ] Type matches the change; `fix` only for a bug a release shipped
- [ ] One line, imperative, lowercase, no period, no body, at most 72 characters
- [ ] Commit is atomic and carries its test
- [ ] No version, changelog or tag change staged
- [ ] No `--no-verify`
