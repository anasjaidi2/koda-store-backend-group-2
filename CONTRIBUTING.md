# Contributing guide

## Branch ownership

The repository has `main` (stable), `test` (shared integration), and nine permanent personal branches: `anas`, `youssef`, `amr`, `shorouk`, `hanady`, `anmar`, `aya`, `habiba`, `mai`.

**Members:** Work on your personal branch only. Before editing, merge the latest `origin/test` into it. Commit and push to your branch, then open a **PR targeting `test`**. Do not push straight to `test` or `main`. Keep personal branches after PR merge; sync again from `test` for the next task. The team leader promotes tested `test` code to `main` via PR.

See [the step-by-step workflow](docs/BRANCH_WORKFLOW.md).

## Development rules

1. Select assigned GitHub Issues after the kickoff. Reference the Issue in PRs.
2. Keep code focused and follow the MVC layout and shared API conventions.
3. Never commit `.env`, passwords, API keys, personal customer information or payment credentials.
4. Validate requests with Joi; check identity/role/ownership server-side and return structured errors.
5. Test success, invalid, unauthenticated and unauthorized cases.
6. Run `npm test` and `npm run check`; document changed API routes.
7. Describe what changed and how it was tested in the PR; request review and resolve comments.
8. Only merge PRs after passing CI and a teammate/team leader approving.

## Coordination

- A work package maintains the models and write operations it owns; dependent teams reuse its interfaces.
- Agree on schema and API changes before implementing cross-package dependencies.
- Resolve the cart/order inventory double-deduction conflict before implementing stock changes.
- Work packages, issue owners and module assignments remain provisional until kickoff.
