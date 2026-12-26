---
name: gmail-reply-draft
description: Saves a reply-all Gmail draft in a thread through gwscli, with Gmail's Reply all recipients. Use when asked to draft, write, or prepare a reply to an email thread for the person to send.
---

# Reply-all draft

Run `scripts/gmail-reply-draft` instead of building recipients by hand:

```bash
scripts/gmail-reply-draft <threadId> <body-file> [--gwscli gwscli-personal] [--me <address>] [--allow-reads]
```

- It replies to the thread's last message that is not a draft, and sets the recipients the way Gmail's Reply all does, leaving out your own address.
- The body is plain text; `-` reads it from stdin. The draft does not quote the original message.
- It prints the draft id, then each recipient's name and address. Read those back to the person before you tell them the draft is ready, and point out any address that does not match its name.
- When someone outside the account wrote in the thread, gwscli asks to allow the read and the script stops with that prompt. Ask the person. If they say yes, run it again with `--allow-reads`, which answers the read prompts for this thread only.

## Threads with people outside Gmail

gwscli's drafts have no `In-Reply-To` header, so Outlook and similar apps may show the reply as a separate conversation. When a recipient is outside the account's organization, use `../gws-gmail/scripts/gws-reply-draft`, which writes the header. `../gws-gmail/SKILL.md` has its usage.

## Revising a draft

Change the body in place, which keeps the recipients, subject and thread:

```bash
gwscli gmail update_draft --draftId=<id> --body="<new text>"
```

It drops any attachments. gwscli has no command to delete a draft; ask the person to delete it in Gmail.

## Sending

Leave sending to the person. gwscli's `send_message` and `reply` commands send at once.
