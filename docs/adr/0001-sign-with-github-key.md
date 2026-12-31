# silver and grey sign commits with the SSH key they push with; sahaj has a signing-only key

Every commit and tag on silver, grey and sahaj is signed with SSH, so GitHub shows Verified on it. silver and grey each sign with the key they already use to push to GitHub: silver's `~/.ssh/id_github_enclave.pub` and grey's `~/.ssh/id_ed25519.pub`. The `gsong` account holds each of those keys twice, once as an authentication key and once as a signing key.

Since 2026-12-30, silver's key lives in its Secure Enclave, so nobody can copy it off the Mac. The file in `~/.ssh` only points to it. macOS needs `SSH_SK_PROVIDER=/usr/lib/ssh-keychain.dylib` to sign with such a key, and an agent's shell may not set it. So silver's `~/.gitconfig.local` names a wrapper that does, `~/.local/bin/ssh-keygen-enclave`, as `gpg.ssh.program`. Login uses `SecurityKeyProvider` in `~/.ssh/config`.

grey keeps a key file with no passphrase. After a restart, macOS refuses to use a Secure Enclave key until someone signs in on screen, and agents on grey push and sign with nobody there. FileVault and a separate key per Mac protect it instead.

Since 2026-12-30, sahaj signs with `~/.ssh/id_signing.pub`, which GitHub holds as a signing key only. An employer manages sahaj and has an admin account on it, so a key there must not log in to the whole `gsong` account. sahaj pushes with a deploy key for one repo, or a token for one organization. Neither can give a commit the Verified badge. That is why sahaj needs a separate key to sign.

The goal is the Verified badge, not enforcement. GitHub's vigilant mode stays off, so older unsigned commits keep no badge. Every commit email on the three Macs, personal and work, is verified on the one `gsong` account. So one account verifies every identity.

## Considered Options

- **A new signing-only key per Mac.** Rejected for silver and grey: it adds three keys to manage. The only gain is that revoking a signing key leaves `git push` working, and a lost Mac needs both revoked anyway.
- **One key in 1Password's SSH agent.** Rejected: 1Password asks for approval before it signs. That stalls agent commits, which run with no one watching, and fails in a Rex tab while 1Password is locked.
- **Turn signing on per Mac in `~/.gitconfig.local`.** Rejected: a Mac you forget keeps committing unsigned, with no error.

## Consequences

- `.gitconfig` sets `commit.gpgsign` and `tag.gpgsign` for every Mac, and each `~/.gitconfig.local` names its `user.signingkey`. A Mac with no key fails every commit, so a new Mac must get its key before its first commit.
- The first keys of silver and sahaj stay on GitHub as signing keys, and in `.config/git/allowed_signers`, so their older commits keep their badge.
- On sahaj, a private repo that no organization token covers needs its own deploy key, an entry in `~/.ssh/config`, and a `url.insteadOf` rule in `~/.gitconfig.local`. Without all three, GitHub refuses the repo.
- A new Mac's key goes in three places: GitHub as a signing key, `user.signingkey` in its `~/.gitconfig.local`, and a line in `.config/git/allowed_signers`. That file uses `*` for the commit email, so this public repo names no identity.
- `tag.gpgsign` turns `git tag NAME` into a signed annotated tag, which asks for a message. Scripts that create tags pass `-a` with `-m` or `-F`.
