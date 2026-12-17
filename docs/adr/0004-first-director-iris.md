# 0004 - First director: Iris, read-only briefings behind a login

- Status: Superseded by 0005
- Date: 2026-12-16
- Amends: 0001 (no login, no secrets, no agents) and 0002 (the director uses the Gmail and Calendar connectors and sets reminders)

## Context

0002 chose a Claude scheduled task for the email and calendar director and left the store and the login open. The first director should be a thin slice from real mail to the village, without putting personal data in a public repo or on a public page. Terms are in `CONTEXT.md`.

## Decision

**Iris**
- Iris is the director of email and calendar: a character who stands still outside the mail house.
- Iris runs as a Claude scheduled task with no connectors. A Google script in the owner's account starts it around 7:00 through the task's API trigger.
- Iris only reads and proposes: no sending, labelling, drafts, reminders or calendar changes.
- Iris covers one Gmail account and the calendars it can see.

**Read-only by permission**
- The script holds Google's read-only permissions for Gmail and Calendar, so neither it nor Iris can write, whatever an email says.
- It passes on only sender, subject and snippet of recent emails, and title, time and calendar of today's events. It removes links, and withholds snippets and numbers from mail that looks like it is about codes or access.
- Its code is in `google/iris/`, and is copied by hand into Google, where Iris cannot change it.

**Containment**
- The task's only repo is a second private repo, `iris`, that is not deployed. It holds no instructions, only a rule denying web tools. The Claude GitHub App is installed on that repo alone.
- The task's network reaches only the store.
- Before sending anything, the script checks with a read-only token that `iris` is still at the approved commit, and otherwise sends nothing.

**Instructions and notes**
- Iris's instructions and notes (what Iris remembers) are the task's saved prompt. The instructions are also in `docs/iris-task-prompt.md`, without personal details.
- Iris suggests notes in the briefing. Only the owner adds them.

**Briefing**
- It holds the important emails (sender, subject, one line on why) and today's events, never email bodies.
- Important means it needs the player to act or has a deadline: bills, people waiting for a reply, appointment changes, and school, health or government messages. Never newsletters or promotions.
- It is written in Italian and deleted after 30 days.

**Storage**
- Briefings are stored in Supabase.
- The task saves them through one endpoint that can only save a briefing, protected by a secret key held as a network secret of the task's environment.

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

- Briefings, keys, tokens, allowed addresses and personal senders and topics are never committed.
- A malicious email can still try to make Iris write a false or incomplete briefing, or push to `iris`. A push there stops later mail from being sent, but cannot undo what the tricked run itself did.
- Iris judges from snippets, not whole emails, and may miss something important.
- Removing codes is a best effort, not a guarantee.
- "Run now" in Claude starts Iris without any mail. A manual refresh is done by running the script in Google's editor.
- A script or task that never starts cannot report why.
- Briefings stay in Italian when the interface is in English.
- A free Supabase project pauses after a week of low activity. The daily run is expected to prevent this.
- Iris's art is `src/assets/mail-director-walk.png` (3x4 frames of 32x48, see 0003).
- Scheduled tasks and their API trigger are a research preview, so their behavior and limits may change.
- Not yet verified, and checked before real mail is used (see `docs/iris-setup.md`): Google refuses writes, the approval does not expire within days, the run reaches nothing but the store, and it cannot change its own task.

## Later

Requests to Matt or directly to a director (typed chat, with approval before anything changes), unsubscribe suggestions, reminders and a run button in the village.
