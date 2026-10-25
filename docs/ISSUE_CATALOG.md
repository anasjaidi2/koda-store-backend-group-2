# GitHub Issues — Group 2

The repository currently tracks **34 open planning Issues**: five parent work packages and 29 actionable/administrative tasks. All remain **unassigned until the kickoff meeting**.

## Timeline and prioritization

**[View the issue-by-issue four-week execution timeline](EXECUTION_TIMELINE.md).** Every Issue now has a proposed relative window, dependencies and priority recorded in its body; title prefixes like `[W1]` or `[W2-W3]` make the time window visible on the Project Board. These are not calendar due dates. The instructor's immediate Login milestone (#9 and #10) takes precedence.

## Main work packages

| Package | Parent issue | Task issues | Proposed seats |
| --- | --- | --- | ---: |
| WP1 — Authentication & profiles | #2 | #9–#13 | 1 |
| WP2 — Products & Cloudinary | #3 | #14–#19 | 2 |
| WP3 — Cart, wishlist & stock | #4 | #20–#24 | 2 |
| WP4 — Checkout, orders & Stripe | #5 | #25–#29 | 2 |
| WP5 — Admin & analytics | #6 | #30–#34 | 1 |

Shared preparation and architecture tasks: **#1, #7, #8**.

## Blocking technical decision

**[#1 — Resolve cart reservation and order stock mutation](https://github.com/anasjaidi2/koda-store-backend-group-2/issues/1)** must be settled before WP3/WP4 implement stock changes. The trainer's cart stock logic and order transaction instructions must not both deduct stock.

## Recommended workflow

Backlog → Ready → In Progress → Review → Done. A task is complete when its documented acceptance criteria pass, associated tests pass, and its PR is reviewed and merged. Do not measure performance by commit count alone.

Each Issue has objective, acceptance criteria, dependencies and assignment status. Developers can choose top-three preferences at kickoff; the team leader resolves conflicts and balances workload.
