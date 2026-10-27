# Group 2 — Branch and Pull Request Workflow

## Branch roles
- `main`: stable, reviewed releases only. No member PRs or direct pushes.
- `test`: integration branch. All feature, fix, docs and decision PRs target `test`.
- Member branches (`anmar`, `habiba`, etc.): individual work. Fetch and incorporate the latest `origin/test` before starting a task **and** before asking for review.
- Work is accepted only after the linked Issue's acceptance criteria, reviews, and tests are satisfied. Do not close Issues just because a PR was opened.

## Standard contributor flow
```bash
git fetch origin
git switch <your-branch>
git merge origin/test
# Resolve conflicts locally, run tests, implement the issue and commit
npm ci
npm run check
npm test
git push origin <your-branch>
```
Create a PR **base: test ← compare: your-branch**. Use `Refs #N` for work in progress or `Closes #N` only when every acceptance criterion is met. Fill in the PR template and request a reviewer. Do not merge your own PR without a separate review.

## Review and merge policy
1. Reviewer verifies the code against the linked Issue, negative tests, authorization and security requirements.
2. Required CI checks must pass; green CI does **not** replace functional review.
3. Merge approved work into `test`. Verify integration with other modules and close the Issue **after** acceptance.
4. Promote `test → main` in a separate release PR only after integration tests and team-lead approval.
5. Never force-push shared branches. Never reset, rebase or merge another contributor's branch without coordination.
6. If a PR accidentally targets `main`, change its base to `test` **before** merging. If already merged, reconcile via a reviewed PR without rewriting history.

## Current exception log (2026-10-27)
- PR #38 went from `anmar` directly to `main`; its changes still require review and integration into `test` before production readiness.
- PR #37 correctly targets `test` but Issue #1 is not accepted: inventory reservation policy needs explicit team approval.
- `main` and `test` have diverged. Do not overwrite either branch to synchronize them.
- A documentation-only or smoke-test CI pass is not proof that feature schemas or business rules are correct.
- Inventory and pricing decisions are shared dependencies. Do not begin incompatible stock mutations until Issue #1 is approved.

## Repository owner configuration (GitHub website)
Configure branch protection/rulesets for **both** `main` and `test`: require PRs; at least one independent approval; required `test` CI check; require conversation resolution; prevent force pushes and branch deletion; restrict bypass permissions; optionally require branches to be up to date before merge. For `main`, only approve promotion PRs from `test`. GitHub may limit branch protection for private repositories on some plans; if protection cannot be enabled, the team lead must enforce this manually and consider the appropriate account plan. 
