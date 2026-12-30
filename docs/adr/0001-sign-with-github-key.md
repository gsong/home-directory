# Each Mac signs commits with the SSH key it pushes with

Every commit and tag on silver, grey and sahaj is signed with SSH, so GitHub shows Verified on it. Each Mac signs with the key it already uses to push to GitHub: silver's `~/.ssh/id_github.pub`, and grey's and sahaj's `~/.ssh/id_ed25519.pub`. The `gsong` account holds each key twice, once as an authentication key and once as a signing key.

The goal is the Verified badge, not enforcement. GitHub's vigilant mode stays off, so older unsigned commits keep no badge. Every commit email on the three Macs, personal and work, is verified on the one `gsong` account. So one account verifies every identity.

## Considered Options

- **A new signing-only key per Mac.** Rejected: it adds three keys to manage. The only gain is that revoking a signing key leaves `git push` working, and a lost Mac needs both revoked anyway.
- **One key in 1Password's SSH agent.** Rejected: 1Password asks for approval before it signs. That stalls agent commits, which run with no one watching, and fails in a Rex tab while 1Password is locked.
- **Turn signing on per Mac in `~/.gitconfig.local`.** Rejected: a Mac you forget keeps committing unsigned, with no error.

## Consequences

- `.gitconfig` sets `commit.gpgsign` and `tag.gpgsign` for every Mac, and each `~/.gitconfig.local` names its `user.signingkey`. A Mac with no key fails every commit, so a new Mac must get its key before its first commit.
- A new Mac's key goes in three places: GitHub as a signing key, `user.signingkey` in its `~/.gitconfig.local`, and a line in `.config/git/allowed_signers`. That file uses `*` for the commit email, so this public repo names no identity.
- `tag.gpgsign` turns `git tag NAME` into a signed annotated tag, which asks for a message. Scripts that create tags pass `-a` with `-m` or `-F`.
