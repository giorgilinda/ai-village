# 0005 - A free village: no login, no private data

- Status: Accepted
- Date: 2026-12-17
- Supersedes: 0004 (Iris and the login) and 0002 (agents as scheduled tasks on Pro)

## Context

0004 planned a first director, Iris, who reads the owner's mail and calendar, behind a Google sign-in. Working out what that needs (#12 and a design session on authentication and authorization) showed how much it asks of a public static site: a server-side gate, an owner role, a fresh sign-in for sensitive actions, a request flow, an audit log, and defences against instructions hidden in mail. That is far more than the village is for.

## Decision

- The village is **free to use**. Nobody signs in, and nothing in it is private. Every house is open to anyone who has the address.
- There are **no private houses** for now. The code and the setup for Iris are removed (the Google script, the Supabase table and endpoint, the setup and prompt docs, Iris's character, and her chat). Git history keeps them.
- **No secrets in the site, ever.** The page's code is public, so anything in it is public. Houses use only services that need no key (Open-Meteo for weather, public radio streams, for example). If a service ever needs a key, it goes behind a small server function that holds it, or the house is not built.
- Matt's chat keeps its made-up answers, marked as sample data. The mail house stays as a building marked "Coming soon".

## If a private house ever returns

Do not add it to this site as it stands. The design worked out for it, kept short:
- The server decides who may enter, not the page. Serve nothing but a sign-in page to anyone who is not signed in and listed, with a check on every request (and the same list in the database).
- One **owner** role for private houses and a plain **member** role for open ones, with open being the exception that has to be marked, so a new house is protected by default.
- Google sign-in only, with a fresh Google sign-in (passkey/fingerprint) required for anything that changes something, and a way to end every session.
- Directors only read and propose. What they write is untrusted text, shown as plain text. Approvals show what the server will change, not what a director says.
- Requests go in a table, and a script in the owner's own account (holding the key that starts the director) picks them up. No such key lives in the cloud app.
- A size and rate limit, an append-only audit log, and removal of access within minutes.

## Consequences

- No login, sign-in screens, database or server are needed.
- The Google, Supabase, Vercel and GitHub setup made for Iris is no longer used and should be removed (the owner's checklist).
- The IT/EN switcher, the walking, the chat and the other tickets are unaffected.
