import { defineHooks } from '@hyperfrontend/workspace/git-hooks'

/**
 * The Git hooks of this repository: per hook, named steps that run in order, the first failure
 * ending the hook. `npx hf generate hooks` installs the stubs into .git/hooks (installs here use
 * --ignore-scripts, so no `prepare` script does it; the devcontainer runs it), and
 * `npx hf hooks run pre-push` rehearses a push without pushing.
 */
export default defineHooks({
  'pre-commit': [{ name: 'format', run: ['hf', 'format', '--write'], stageFixed: true }],
  'commit-msg': [
    {
      name: 'commitlint',
      // why: the script strips what `git commit -v` adds, lets Git's own merge messages through and
      // refuses a body, a trailer, a "!" and a full stop, none of which cl 0.14 has a rule for; it
      // then runs cl with commit.config.cjs on the message as Git will record it
      run: ['sh', '.githooks/commit-msg'],
      passArgs: true,
      failText: 'The message must read "type(scope): subject": one line, at most 72 characters, no body and no trailers.',
    },
  ],
  'pre-push': [
    // why: the script prints what to do about an advisory itself
    { name: 'audit', run: ['sh', '.githooks/pre-push'] },
    {
      name: 'checks',
      run: ['hf', 'run-many', '-t', 'typecheck', '-t', 'lint', '--all'],
      failText: 'The type check or the linter failed, so nothing was pushed. Read the output above.',
    },
  ],
  // why: work reaches main through a pull request, so `npx hf push` opens the one of the branch it
  // pushed, or names the one already open
  changeRequests: { open: true },
})
