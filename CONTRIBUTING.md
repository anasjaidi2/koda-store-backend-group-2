# Contributing guide

1. Select an agreed GitHub Issue after team assignment.
2. Branch from up-to-date `main`: `feature/<issue-number>-short-topic` or `fix/<issue-number>-short-topic`.
3. Keep changes small and focused; use the MVC layout and shared API conventions.
4. Never commit `.env`, passwords, API keys, personal customer information or payment credentials.
5. Validate inputs with Joi; verify identity/role/ownership server-side and return structured errors.
6. Add relevant tests for successful, invalid, unauthenticated and unauthorized requests.
7. Run `npm test` and `npm run check`; update documentation for API changes.
8. Open a PR referencing the Issue (`Closes #number`), describing what changed and how to test it.
9. Request review, resolve comments and merge only after checks pass and a teammate/leader approves.

## Coordination
- The owning work package maintains each model and its write operations; other work packages reuse shared interfaces.
- Share schema/API changes before implementing features that depend on them.
- No independent stock deduction inside both cart and order operations.
- Work packages and roles are provisional until kickoff.
