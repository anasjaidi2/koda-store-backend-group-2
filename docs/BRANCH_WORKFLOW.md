# Group 2 — Simple Git Workflow

- **Member branch:** do your own feature work.
- **`test`:** shared integration branch; all member PRs target `test`.
- **`main`:** stable reviewed version, promoted from `test` by the lead.

## For every task

```bash
git fetch origin
git switch <your-branch>
git merge origin/test
npm ci
npm run check
npm test
git push origin <your-branch>
```

Open a PR **your branch → test**. Link the relevant Issue (`Refs #9`; use `Closes #9` only when completely finished), explain what changed and how you tested it. A teammate reviews before merge. Fix actual problems, merge, and close the Issue once its deliverables work.

Normal implementation does **not** require a separate proposal, approval document or complex checklist. Never force-push shared branches or rewrite someone else's branch. This workflow is currently a team agreement, not server-enforced branch protection.

Stock/pricing and module-system decisions are already recorded in [DECISIONS.md](DECISIONS.md); do not restart approval discussions for them. After this migration is merged into `test`, members must sync `test` into their branches and use ES Modules (`import` / `export`) for their work. Resolve merge conflicts carefully; do not discard ongoing feature changes.
