# 0001 - v1 is a static village on Vercel

- Status: Accepted
- Date: 2026-12-16
- Amended by: 0004

## Context

We are building a free version of the "AI village" idea: a top-down village where a chief of staff and, later, directors with their own AI workers live. Constraints: free apart from Claude Pro, no paid image tools, no API keys, simplest version first. The owner mostly uses a phone or tablet (Android, Chrome), and the code is written by Claude Code in small reviewed steps.

## Decision

v1 is a public static site deployed on Vercel. It has no login, no secrets and no agents.

**Stack**
- Vite + TypeScript + Phaser 3 for the village.
- The chat panel is plain HTML on top of the canvas.
- Repo `ai-village`. Claude Code builds in small commits, one step per commit. The owner checks the Vercel preview after each step.

**Scope of v1**
- A map about 3x3 phone screens in size, with a camera that scrolls after the player. The map is defined as data, so growing it means editing a map file.
- Two solid buildings that cannot be entered: the town hall and the email/calendar house. Walking up to or tapping one shows a label ("coming soon").
- Two characters: the player and Matt, the chief of staff, who trails behind the player everywhere.
- Art is colored, labeled rectangles.
- Controls: virtual joystick on touch, arrows/WASD on desktop.
- Chat: tap Matt to open it. Three tappable prompts ("Any important emails?", "What can I unsubscribe from?", "What's in my calendar today?"), each with a mocked reply.
- Language: Italian by default, EN/IT toggle saved in the browser, a plain string dictionary with no i18n library.

## Consequences

- Character names, labels and translations live in one config file, so renaming Matt is a one-line change.
- The map, the buildings and the characters are data, so adding a house or a director is a config change and not a rewrite.
- Mocked replies keep v1 free of any backend or secret.
- The tested device is Android Chrome. Touch handling and viewport sizing are part of v1, not a later fix.

## Planned next versions

- v1.1: Kenney tiles, LPC characters, installable PWA.
- Later: a typed chat like a real chat, interiors.
- v2: real agents (see 0002).
