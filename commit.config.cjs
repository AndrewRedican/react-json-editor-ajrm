// The lists and limits that cl, from @hyperfrontend/versioning, checks in the commit-msg hook
// (.githooks/commit-msg). The hook checks the shape of the message itself.
//
// A mistake in this file does not fail: cl skips a rule it cannot read. After any change run
//   npm run test:commit-msg
const { conventionalPreset } = require('@hyperfrontend/versioning');

// editor is anything in the published package; the others are everything around it.
const scopes = ['editor', 'repo', 'ci', 'deps', 'release'];

module.exports = {
  validateRuleset: {
    // The preset supplies the twelve types, and a warning for a subject not in the imperative.
    ...conventionalPreset,
    'scope-enum': ['error', { scopes }],
    'subject-case': ['error', { cases: ['lower-case'] }],
    'header-max-length': ['error', { maxLength: 72 }],
  },
};
