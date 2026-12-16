# 0004 - First director: Iris, read-only briefings behind a login

- Status: Accepted
- Date: 2026-12-16
- Amends: 0001 (no login, no secrets, no agents) and 0002 (the director sets reminders)

## Context

0002 chose a Claude scheduled task for the email and calendar director and left the store and the login open. The first director should be a thin slice from real mail to the village, without putting personal data in a public repo or on a public page. Terms are in `CONTEXT.md`.

## Decision

**Iris**
- Iris is the director of email and calendar: a character who stands still outside the mail house.
- Iris runs as a Claude scheduled task at 7:00 in the owner's time zone. A manual run is "Run now" in Claude.
- Iris only reads and proposes: no sending, labelling, drafts, reminders or calendar changes.
- Iris covers one Gmail account and the calendars it can see.

**Enforced rules**
- Deny rules in `.claude/settings.json` block every write action of the Gmail and Calendar connectors, so read-only does not depend on Iris following instructions.
- Before real use, a test must show that a harmless write (creating a draft) is blocked during a scheduled run. If it is not, Google access moves to a script with read-only permission, and this ADR is revisited.

**Instructions and notes**
- The repo becomes private, and the task uses it as its only repo.
- It holds Iris's instructions, a notes file (what Iris remembers) and the deny rules.
- Iris suggests notes in the briefing. Only the owner adds them, by editing the file or asking Claude to.

**Briefing**
- It holds the important emails (sender, subject, one line on why) and today's events, never email bodies.
- Important means it needs the player to act or has a deadline: bills, people waiting for a reply, appointment changes, and school, health or government messages. Never newsletters or promotions.
- It is written in Italian and deleted after 30 days.

**Storage**
- Briefings are stored in Supabase.
- The task saves them through one endpoint that can only save a briefing, protected by a secret key held as a network secret of the task's environment.
- The task has the Gmail and Calendar connectors only. It does not get the Supabase connector.

**Login**
- Google sign-in comes before the village, and only listed email addresses get in. At first that is the owner's.
- The database enforces the list, not only the page.
- Adding an address gives it the same view as the owner. A separate Iris for another person's mail is not covered.

**In the village**
- Matt's email and calendar prompts give a short summary of the real briefing. With more directors, Matt's briefing covers all of them.
- Tapping Iris shows the full briefing and when it was made.
- The unsubscribe prompt stays marked as sample data.
- If today's briefing is missing, Matt says so, with the reason if one is known. An older briefing is shown only when asked for, with its date.

## Consequences

- Personal notes, senders and topics are not committed until the repo is private. Briefings, keys and allowed addresses are never committed.
- The deployed site stays public, so nothing personal goes into what the village is built from.
- The deny rules name actions one by one, so an action added to a connector later is allowed until it is listed. They also apply to Claude Code sessions on this repo.
- The documentation does not confirm that deny rules cover connector actions, hence the test.
- A scheduled task may be able to push to the repo. It must not be able to change the branch it reads its instructions, notes and deny rules from; this is to be checked in the same test.
- Scheduled tasks include every connected connector by default, so the others must be removed from Iris's task.
- A task that never starts cannot report why.
- Briefings stay in Italian when the interface is in English.
- A free Supabase project pauses after a week of low activity. The daily run is expected to prevent this.
- Iris's art is `src/assets/mail-director-walk.png` (3x4 frames of 32x48, see 0003).
- Scheduled tasks are a research preview, so their behavior and limits may change.

## Later

Requests to Matt or directly to a director (typed chat, with approval before anything changes), unsubscribe suggestions, reminders and a run button in the village.
