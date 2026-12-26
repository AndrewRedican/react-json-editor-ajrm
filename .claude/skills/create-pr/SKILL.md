---
name: create-pr
description: Push the current branch and open its pull request against main with hf push. Use when asked to create a PR, open or raise a pull request, or push the branch and open a PR.
---

# Create PR

## Before

Stop and report, changing nothing, when any of these holds:

```bash
git status --porcelain                                # anything listed but PR.md: uncommitted work
git branch --show-current                             # empty or main: no branch to open a PR from
```

## Steps

1. Run the `pr-description` skill. It writes the body to `PR.md` and prints the title.
2. Push and open, with the title step 1 printed:

```bash
npx hf push --set-upstream origin "$(git branch --show-current)" --title="Foreign Elements Read as Text and Blocks Kept on Their Lines" --body-file=PR.md
```

3. Read the last line `hf push` printed:
   - `hf push: change request <url>`: the pull request was opened with that title and `PR.md` as its body.
   - `hf push: change request <url> (already open)`: the branch already had one, and `hf push` left its body as it was. Apply `PR.md` to it:

```bash
gh pr edit --body-file PR.md
```

4. Print the PR's URL.

## When a step fails

Report its output and stop. **Never** force-push, pass `--no-verify`, switch a hook step off, or amend, rebase or add a commit to get past it.

A line starting `hf push: pushed;` means the branch was pushed and no pull request was opened or found: report the line as it is. When it says there is no token, `GH_TOKEN` or Git's credential helper for `https://github.com` needs one, which is the user's to give (`gh auth login`, then `gh auth setup-git`).
