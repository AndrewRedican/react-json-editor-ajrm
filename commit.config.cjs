// What cl and cz, from @hyperfrontend/versioning, read: cl checks a message in the commit-msg
// hook (.githooks/commit-msg, which checks the shape of the message itself), and cz, through
// scripts/cz.cjs, offers these types and scopes in its prompt.
//
// The rules are hyperfrontend's own commit.config.js, with two additions: the scopes are a
// closed list, and a header over 72 characters is refused, not warned about.
//
// A mistake in this file does not fail: cl skips a rule it cannot read. After any change run
//   npm run test:commit-msg
const types = [
  { name: 'feat', description: 'A new feature' },
  { name: 'fix', description: 'A bug fix' },
  { name: 'security', description: 'A dependency or code change made for a security reason' },
  { name: 'docs', description: 'Documentation only changes' },
  { name: 'style', description: 'Changes that do not affect code meaning (whitespace, formatting)' },
  { name: 'refactor', description: 'A code change that neither fixes a bug nor adds a feature' },
  { name: 'perf', description: 'A code change that improves performance' },
  { name: 'test', description: 'Adding missing tests or correcting existing tests' },
  { name: 'build', description: 'Changes that affect the build system or external dependencies' },
  { name: 'ci', description: 'Changes to CI configuration files and scripts' },
  { name: 'chore', description: 'Other changes that do not modify src or test files' },
  { name: 'revert', description: 'Reverts a previous commit' },
];

// editor is the one project of the workspace (project.json): anything in the published
// package. The others are everything around it.
const scopes = ['editor', 'repo', 'ci', 'deps', 'release'];

module.exports = {
  types,
  scopeOptional: false,
  scopeMulti: false,
  headerMaxLength: 72,
  validateRuleset: {
    'type-enum': ['error', { types: types.map((type) => type.name) }],
    'scope-enum': ['error', { scopes }],
    'subject-empty': ['error'],
    // Lower case by convention, as in hyperfrontend, so that a subject can name onChange.
    'subject-case': ['off'],
    'header-max-length': ['error', { maxLength: 72 }],
    'imperative-mood': ['warn'],
  },
};
