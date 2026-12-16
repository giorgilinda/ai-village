# 0002 - Real agents run as Claude scheduled tasks on Pro

- Status: Accepted (direction), details open
- Date: 2026-12-16
- Amended by: 0004

## Context

The village must eventually show real work done by agents, starting with an email and calendar director. The only paid thing allowed is the Claude Pro subscription. A Vercel server cannot use the Pro subscription, and an API key would break the free rule.

## Decision

The email/calendar director runs as a Claude scheduled task on the Pro plan. It uses the Gmail and Calendar connectors and does three jobs:
- check email and flag important messages;
- suggest unsubscribing from subscriptions that are always left unread;
- check calendar events and set reminders.

The task writes its results to a store that the village reads. The village shows the results and is the only part that needs a login.

Out of scope: API calls, a Vercel server that runs agents, and a laptop tunnel (fragile, only works while the laptop is on).

## Open questions (decide at v2)

- Where the results live: a Notion database or a JSON file.
- The login method for the village once real data appears.
- The backend for the typed chat with Matt.
- Usage: Pro limits are much lower than Max, so agents run on demand or on a schedule, never as an always-on loop.

## Rules to carry over from the video

- Agents draft, never send, publish or spend without asking first.
- Everything finished comes back to the owner.
