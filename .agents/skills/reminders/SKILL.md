---
name: reminders
description: Apple Reminders through remindctl, on any Mac. Use when the user asks to add, find, change, complete or delete a reminder, or asks what is due.
---

# Reminders

Run `remindctl` on the Mac you are on. iCloud carries each change to the others, usually within 15 seconds. `remindctl <command> --help` lists the options.

Name every reminder by the full `id` from `--json` output. The ID is the same on every Mac. The numbers in plain output are positions, and they shift when a list changes.

## Add

```sh
remindctl add "Call the plumber" --due "2027-01-04 09:00" --alarm "2027-01-04 09:00" --json
```

- Give every reminder a date and a time, as `YYYY-MM-DD HH:mm` in local time, and pass the same value to `--due` and `--alarm`. The user relies on the notification, and an all-day reminder doesn't give them one that works. Make one all-day only when the user asks for that.
- Use the user's time when they gave one. Otherwise pick a future time when they can act on the task:
  - Calling or emailing a business: a weekday that isn't a holiday, mid-morning in the business's time zone, such as 10:00.
  - An errand: while the place is open.
  - A chore or personal task at home: early evening, such as 18:00.
  - Something due at a set time: early enough to finish or get there.
  - Anything else: 09:00.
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
- New date with no time: keep the reminder's current time on the new date. If it is all-day, pick a time as in Add.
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

Read the JSON that comes back, and tell the user the title, list, and due time it shows. Check that `dueDateIsAllDay` is `false`. When you picked the time, say so.

## Limits

`remindctl` cannot set sections, tags, attachments or the Urgent switch. Say so and point the user to the Reminders app. Moving a reminder can fail when either list is shared; the Reminders app can do that too.

When `remindctl status` shows no access, ask the user to run `remindctl authorize` on that Mac and allow it on its screen.
