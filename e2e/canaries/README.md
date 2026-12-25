# Canaries

Real projects that depend on `react-json-editor-ajrm`, built with one build of the package in
place of the version their lockfiles name. They are the last check before a release: the
fixtures of `e2e/packaging/` are consumers written here, and these were written by other
people, with toolchains and habits nobody here chose.

| Canary | What it stands for |
| --- | --- |
| `open-feature-playground` | webpack 5 through Nx, React 17, TypeScript. Takes the locale with `require` and reads `.default` |
| `intelowl-frontend` | Create React App 5, React 17. The editor arrives through a published library, with a caret range, as most installs do |
| `predator-ui` | webpack 4, React 16, npm 6, Node 12. A frozen old consumer |

Each is pinned to a commit in `canaries.json`, with its own Node, its install command and
its build command.

## Run it

**Only in the `canaries` workflow** (Actions, "canaries", "Run workflow"). It builds them
with the candidate packed from the chosen commit, or with a published version when one is
given.

`run.cjs` runs other people's build scripts, with install scripts on where a project needs
them. The workflow's job has no permission, no secret and no checkout of this repository. A
developer's machine has tokens and keys; do not run a canary's build there. What may be run
anywhere is the part that executes nothing of the project's:

```
node e2e/canaries/run.cjs --canary open-feature-playground --package /tmp/react-json-editor-ajrm-2.5.14.tgz --work /tmp/canary --no-build
```

for a canary whose install command has `--ignore-scripts`.

## What a pass means

1. The project is fetched at its pinned commit and installs.
2. Every copy of the package in the project is the tarball under test, file for file. A
   lockfile names a registry version, and a build of that would be green and prove nothing.
3. The project's own build command succeeds, on the project's own Node.
4. A built script holds the editor: two of its string literals are searched for.

A canary that fails with the last release, for reasons of its own, is of no use; build them
with the published version first (the workflow's `version` input) when adding or re-pinning
one.

## Changing the list

A canary must really import the package (many repositories list it and never do), build
without secrets, and be pinned to a commit. To move a pin, change `commit`, run the workflow
with the last release, and read the run.
