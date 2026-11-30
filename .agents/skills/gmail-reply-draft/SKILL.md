---
name: gmail-reply-draft
description: Saves a reply-all Gmail draft in a thread through gwscli, with Gmail's Reply all recipients. Use when asked to draft, write, or prepare a reply to an email thread for the person to send.
---

# Reply-all draft

Run `scripts/gmail-reply-draft` instead of building recipients by hand:

```bash
scripts/gmail-reply-draft <threadId> <body-file> [--gwscli gwscli-personal] [--me <address>]
```

- It replies to the thread's last message that is not a draft, and sets the recipients the way Gmail's Reply all does, leaving out your own address.
- The body is plain text; `-` reads it from stdin. gwscli appends the quoted original below it.
- It prints the draft id, then each recipient's name and address. Read those back to the person before you tell them the draft is ready, and point out any address that does not match its name.

## Revising a draft

gwscli cannot update or delete a draft. To revise, run the script again for a new draft, and tell the person to delete the old one in Gmail.
