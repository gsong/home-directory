---
name: gh-stack-notes
description: Local gh stack gotchas that add to the gh-stack skill. Load with it when planning several stacks, submitting or merging a stack, waiting for a stack's CI, or rebasing stack branches from agents or worktrees.
---

# gh-stack notes

Lessons from real runs that the upstream `gh-stack` skill does not cover. Load `gh-stack` too: this file only adds to it.

## Planning several stacks

Separate stacks all branch from trunk, so a file two stacks both change conflicts when the second stack merges. Before choosing separate stacks, list the files each planned stack will touch, including shared READMEs and skill files, and intersect the lists.

- Overlapping file sets go in one stack.
- Disjoint file sets can be separate stacks.

Two layers that each add an entry point, such as a `main()` or a subcommand, to the same script overlap even when the rest of the file differs. If an implementer reports such a clash, settle it in the plan before stacking.

## Submitting

Submit with `gh stack submit --auto --open`. Without `--open`, new PRs open as drafts, and George wants them ready for review. A Bash guard hook blocks a submit without `--open`. Prefix `GH_DRAFT=1` only when George asks for a draft.

## Merging

- A one-layer stack has no stacked PR on GitHub, so `gh stack merge` refuses it with "not a stack number or a stacked pull request". Merge it with `gh pr merge <n> --rebase`, or the repo's own merge method.
- Wait for CI with `gh pr checks <n> --watch --fail-fast` on each PR. A run still in progress has an empty-string `conclusion`, so a hand-rolled poll on that field reads it as finished.
- Marking a draft ready can start a second CI run. Wait for that one too.
- Once one stack merges, run `gh stack rebase` from the next stack's bottom branch. Expect conflicts in files both stacks touched.

## Rebasing

George's global git config sets `rebase.updateRefs=true`. A plain `git rebase` then also moves every other local branch that points into the rebased commits, such as scratch `wip/*` copies. Run plain rebases as `git -c rebase.updateRefs=false rebase ...` whenever other branches share those commits.

## Agents and worktrees

`gh stack rebase` refuses to update a worktree that holds a stack branch and is dirty. Untracked files alone count, so the main checkout with a `.claude/worktrees/` folder blocks it.

- Each agent runs stack commands inside its own worktree.
- Each agent finishes with `git switch --detach`, so no worktree keeps a stack branch checked out.
- `gh stack checkout <branch> --print-path` locates a branch without moving the main checkout.
