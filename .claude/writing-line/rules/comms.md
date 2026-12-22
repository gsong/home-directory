# Voice rules — comms

Email and Slack.

Thin on purpose. It grows from corrections the promotion hook surfaces.

## Greppable

`common.md` holds the rules that apply to every profile, and the gate loads it
alongside this file. The field format is documented there. This block holds only
what is specific to email and Slack.

```rules
maxwords	24	sentence runs over 24 words; split it, unless it carries one idea in one clause
re	^(Great|Certainly|Sure|Of course|Absolutely|I'd be happy|Hope this finds you)	preamble; lead with the ask
re	\b(just wanted to|quick question|circle back|touch base|reach out)\b	filler opener; state the ask
```

## Judgment

- Put the ask in the first sentence. Context comes after.
- Name a deadline only when a real date drives it. Never invent one to make
  an ask feel urgent. Name the owner always.
- One message, one ask. Split anything longer.
- Ask the question. Do not argue for it. A reader who can answer needs the
  question, not the evidence behind it or what goes wrong if you guess.
  "Is `ab_id` the `interact_id`?" beats three sentences ending in "a number in
  the wrong column looks exactly like a correct one." Give a reason only when
  it changes the answer.
- Do not explain your own system to the person outside it. How your build uses
  a column is not context for whoever owns the column. Cut the sentence that
  teaches the reader your reasoning when they only have to reply.
- An em dash joins a clause of restatement or consequence: "This isn't
  sloppiness—it's intentionality." Never use a pair to bracket an aside.
  When cutting one, reach for a colon first.
- No semicolons. See `references/george-song-voice.md`.
- Never tell the reader you are being candid. Be candid. The wider rule: cut
  any sentence that performs a posture instead of doing the thing. Modesty,
  helpfulness, gratitude and rigor are all done by acting, never by narrating.
  See `references/george-song-voice.md`, *What he cuts from a draft*.
- Name whose decision it is in one plain clause: "something you need to
  determine internally." Never narrate your own restraint: "we would rather
  not pretend to a view on it" performs modesty instead of drawing the line.
  Same rule as candor, different coat.
- An offer of help is one open sentence: "Let me know if you would like help
  making that decision." Do not stage the help ("we are glad to sit in on the
  call and translate"). The reader picks the shape of it, not the writer.
- The length flag is a prompt to look, not an order to cut. A sentence that
  carries one idea in one natural clause stays whole even at 20–25 words. Two
  clipped sentences in a row, where one would read naturally, is the worse
  failure. Split when the sentence carries two ideas or an enumeration.
- Enumerate with a list, not a long sentence. Three or more parallel items
  in one sentence is the signal. A sentence flagged for length is often an
  enumeration that wants to be a list; splitting it in two is the wrong fix.
  Body prose, not table cells.
- Use an en dash (–) for a range: 10–20, 2020–2024, Mon–Fri. A hyphen joins
  words; it does not span a range.
- Keep an email to what the reader needs to act. Leave out internal detail,
  such as counts, sizes and our own checks.
- Before a message asks someone to check something, check what you can
  yourself. Ask only for what you could not reach, and say why.
- Tell the reader what to do or expect, and when. Do not hand them a
  background fact and leave them to work out what it means for them. "Expect
  the new prices on the March 2027 invoice" beats "The 2026 invoice arrived in
  March." The same goes for limits: "we won't be able to work on AIP on those
  days" beats a list of travel dates.
- Don't link adjacent sentences with the same connective. "..., so one slip
  can make her answer wrong. So most of our time goes to basics." reads
  clumsy. Change one connective ("and", "That's why") or restructure.
- Ask only for what we need. Cut a precautionary request, hold, deadline or
  question that no real need drives, and leave the reader's own choices to
  them. "Please hold off on other record changes until Friday" went to a
  reader with no changes planned, and was cut. So were questions to John
  whose answers changed nothing on our side.
- Write so a reader new to the topic gets it on one read ("eli5"). Say what
  happens and what it means for them in plain words, then stop. Drop the
  internal names, mechanisms and cross-references that only the writer
  needs. A note that a Sherpa share link opens a copy, so the asset still
  points at the first project, plus a storage note about another pitch, was
  too much, and George asked for it in simple words. Short beats complete.
- When the reader already knows a fact and you have settled it together, ask
  them to confirm the decision in writing. Do not ask again as if it were
  new. A broker who had seen the 1910 permit and agreed to declare the
  remodel year was asked to "re-run it at 1910". George changed it to
  "confirm in writing that GeoVera accepts 2008 as the year built".
- Keep a Slack message short. Heavy detail, such as a cost breakdown or a
  date for each domain, goes in an artifact or doc that the message links to.
  The message holds the ask and the headline numbers. George moved a
  domain-transfer cost and expiry breakdown out of a Slack message into an
  artifact, and asked to shorten another message.

## Notes on the rules

- `maxwords` was 18 until 2026-09-21. On a client mail the gate split a
  24-word sentence that carried one idea, and George rejoined it by hand. His
  measured median is 13 with a real maximum of 37, so 18 flagged sentences
  that are ordinary in the voice. It is now 24. The gate also cannot see a
  bold lead-in ("**Why.** The tool...") as its own sentence, so a paragraph
  that opens with one is over-counted by the lead-in's length. Read those
  flags before acting on them.
