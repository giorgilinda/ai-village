# Ticket workflow

## Creating a ticket

Always add every new ticket to the board right after creating it, with no status change (see [Moving a ticket on the board](#moving-a-ticket-on-the-board)):

```sh
gh project item-add 4 --owner giorgilinda --url https://github.com/giorgilinda/ai-village/issues/<n>
```

This includes sub-tickets.

## Implementing a ticket

Run these checks first, reading the ticket with its comments, labels and dependencies. Report everything that applies in one message, then wait for the answer.

- **Blocked** (an open `blocked_by` dependency, a `blocked` label, or a "Blocked by" note naming something still outstanding): say what blocks it and ask whether to continue anyway.
- **Needs art** (`needs-art` label, or the ticket calls for art that is not in the repo): say which art you need before you can start.
- **Needs information** (`needs-info` label, or an open question in the ticket): ask your questions.

Once the ticket is clear to start, move it to **In Progress**. This applies to any work on a ticket.

## Splitting into sub-tickets

A ticket with several big steps gets one sub-ticket per step. A big step is one that can be reviewed and committed on its own, leaving the app working. Before writing code, propose the list in working order and wait for approval.

Create each approved sub-ticket as an issue, then attach it to the parent in that order:

```sh
id=$(gh api repos/giorgilinda/ai-village/issues/<sub> --jq .id)
gh api --method POST repos/giorgilinda/ai-village/issues/<parent>/sub_issues -F sub_issue_id="$id"
```

Work the sub-tickets one at a time: move it to **In Progress**, implement it, get the review and commit approval, commit it alone, then follow [Closing a ticket](#closing-a-ticket) before starting the next. A ticket that already has sub-tickets resumes at the first open one.

The parent's status follows its sub-tickets:

- While a sub-ticket is **In Progress**, the parent is **In Progress** too.
- Once all sub-tickets are done, close the parent as well if nothing in it is still open (a step, acceptance criterion or question that no sub-ticket covered). Otherwise leave it **In Progress** and report what remains.

## Recording a blocker

When a ticket is created with, or gains, an open blocking ticket, add the `blocked` label to it. Waiting on art or information is marked `needs-art` or `needs-info` instead.

## Closing a ticket

1. Move it to **Done**.
2. Find the tickets it was blocking: `gh api repos/giorgilinda/ai-village/issues/<n>/dependencies/blocking`, plus open issues whose body says "Blocked by #<n>".
3. From each one with no other open blocker, remove the `blocked` label.

## Moving a ticket on the board

The board is the "AI Village" project (number 4, owner `giorgilinda`). `item-add` returns the item id, including for an issue already on the board:

```sh
item=$(gh project item-add 4 --owner giorgilinda --url https://github.com/giorgilinda/ai-village/issues/<n> --format json --jq .id)
gh project item-edit --id "$item" --project-id PVT_kwHOAC5xls4BwLS9 --field-id PVTSSF_lAHOAC5xls4BwLS9zhuIn2k --single-select-option-id <status>
```

| Status      | `<status>` |
| ----------- | ---------- |
| In Progress | `47fc9ee4` |
| Done        | `98236657` |
