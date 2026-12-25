import { BROWSER_AND_NODE_GLOBALS, CODE, CODE_RULES, JAVASCRIPT, REACT_RULES } from '@hyperfrontend/linter'

/**
 * What `npx hf run editor:lint` checks: hyperfrontend's recommended rules for code and for
 * React, on the sources, the tests and the tooling.
 *
 * The blocks after the first two switch rules off, each for a stated reason. A rule switched
 * off for `src/` is a debt of the 2018 code: Babel prints what the source says, so making the
 * source satisfy the rule changes a published file. Each goes back on with the change that
 * rewrites the lines that break it.
 */
export default [
  {
    // The conformance files are other people's JSON, kept byte for byte, some of it malformed on
    // purpose; one nests 100,000 arrays, which the linter's JSON parser cannot survive.
    ignores: [
      'dist/',
      'coverage/',
      '**/node_modules/',
      '_/',
      '.hf/',
      'compat/corpus/conformance/',
      'e2e/packaging/fixtures/',
      'e2e/browser/build/',
      'e2e/browser/results/',
      'example/',
    ],
  },
  { files: CODE, rules: { ...CODE_RULES, ...REACT_RULES } },
  { files: JAVASCRIPT, language: { globals: BROWSER_AND_NODE_GLOBALS } },
  {
    // why: `var` and `let` reach es/ as written, comments are published with their irregular
    // spaces, and the tokeniser's switch falls through and declares in its cases on purpose
    files: ['src/**'],
    rules: {
      'no-var': 'off',
      'prefer-const': 'off',
      'no-irregular-whitespace': 'off',
      'no-case-declarations': 'off',
      'no-fallthrough': 'off',
      'no-useless-escape': 'off',
      'no-constant-binary-expression': 'off',
      'typescript/no-unused-expressions': 'off',
    },
  },
  {
    // why: the suites mount the editor the way each React from 16 to 19 is used, deprecated
    // calls included, and Playwright's `use` and the consumer helper are not React hooks
    files: ['e2e/**', 'compat/**'],
    rules: { 'react/no-deprecated': 'off', 'react/no-render-return-value': 'off', 'react-hooks/rules-of-hooks': 'off' },
  },
  {
    // why: a Playwright fixture that takes no other fixture is written `({}, use)`
    files: ['e2e/browser/lib/suite.cjs'],
    rules: { 'no-empty-pattern': 'off', 'typescript/no-empty-function': 'off' },
  },
  {
    // why: the runner removes terminal colour codes from a bundler's output
    files: ['e2e/packaging/run.cjs'],
    rules: { 'no-control-regex': 'off' },
  },
]
