---
name: reminders
description: Apple Reminders through remindctl, on any Mac. Use when the user asks to add, find, change, complete or delete a reminder, or asks what is due.
---

# Reminders

Run `remindctl` on the Mac you are on. iCloud carries each change to the others, usually within 15 seconds. `remindctl <command> --help` lists the options.

Name every reminder by the full `id` from `--json` output. The ID is the same on every Mac. The numbers in plain output are positions, and they shift when a list changes.

## Add

```sh
remindctl add "Call the plumber" --due "2027-01-04 09:00" --json
```

- Turn relative dates into `YYYY-MM-DD` or `YYYY-MM-DD HH:mm`, in local time. Give a time only when the user did: a timed reminder notifies at that time, and a date alone makes it all-day.
- Leave out `--list` to use the default list. When the user names a list, take its exact title from `remindctl list --json`.

## Find

```sh
remindctl search "plumber" --json
```

Search covers open reminders; `--completed` adds the finished ones. `remindctl today --json` and `remindctl overdue --json` answer what is due. When several reminders fit the user's words, ask which one.

A change made on another Mac can be missing here. Before you report a reminder as missing or add it again, wait 30 seconds and search once more. If it is still missing, tell the user this Mac may be behind: after many changes in a short time, Apple limits a Mac's sync requests, and that Mac can lag for minutes.

## Edit

```sh
remindctl edit <id> --due "2027-01-05 10:00" --alarm "2027-01-05 10:00" --json
```

`--due` alone leaves the notification at its old time, so always pair it:

- New date and time: `--due` and `--alarm` with the same value, or the user's own notification time.
- New date with no time: `--due` with `--clear-alarm`.
- No due date: `--clear-due --clear-alarm`.

`--notes` replaces the whole note. To add to a note, read it with `remindctl info <id> --json` first and send the full text.

## Complete or delete

"Done" or "finished" means `remindctl complete <id> --json`. Delete only when the user asks to delete or remove.

`delete` run by an agent never asks for confirmation, even without `--force`. Preview first, then delete:

```sh
remindctl delete <id> --dry-run
remindctl delete <id> --force --json
```

Go ahead when the preview shows the one reminder the user described. Ask first when it covers more than they named.

## Report

Read the JSON that comes back, and tell the user the title, list, and due time it shows.

## Limits

`remindctl` cannot set sections, tags, attachments or the Urgent switch. Say so and point the user to the Reminders app. Moving a reminder can fail when either list is shared; the Reminders app can do that too.

When `remindctl status` shows no access, ask the user to run `remindctl authorize` on that Mac and allow it on its screen.
