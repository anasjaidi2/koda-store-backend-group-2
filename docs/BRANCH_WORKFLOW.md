# Group 2 — Git Branch Workflow

This project uses **one shared testing/integration branch** and **one personal branch for each developer**. We intentionally do not create a branch per Issue.

## Branch map

| Member | Working branch | Responsibility |
| --- | --- | --- |
| Anas Jaidi (Team Leader) | `anas` | Leadership / optional development tasks |
| Youssef Taha Abdelaziz Nour Eldin | `youssef` | To be assigned at kickoff |
| Amr Mohamed Abdel Moneim | `amr` | To be assigned at kickoff |
| Shorouk Hamdy Okasha Hussein | `shorouk` | To be assigned at kickoff |
| Hanady Ahmed Ismail Okla | `hanady` | To be assigned at kickoff |
| Anmar Aref Mohamed Sammour | `anmar` | To be assigned at kickoff |
| Aya Nabil El Sayed Eissa | `aya` | To be assigned at kickoff |
| Habiba Osama Mohamed Zaatar | `habiba` | To be assigned at kickoff |
| Mai Mostafa Hussein Fekry | `mai` | To be assigned at kickoff |

All branches already exist; names are operational slugs and do not need to match GitHub usernames.

- `main`: stable, reviewed milestone branch; the team leader promotes tested code from `test` into `main`.
- `test`: shared integration branch where approved Pull Requests from members meet and CI executes.
- Personal branches: individuals commit their assigned work without changing `test` directly.

## First-time setup

```bash
git clone https://github.com/anasjaidi2/koda-store-backend-group-2.git
cd koda-store-backend-group-2
git fetch origin
git switch amr            # Replace amr with YOUR allocated branch name
```

Git uses the account credentials configured on the member's own computer. If `git switch` does not find the remote branch locally, use:

```bash
git switch --track origin/amr
```

## Before starting or resuming work

```bash
git switch amr
git fetch origin
git merge origin/test
```

Replace `amr` with your personal branch name. Resolve conflicts with the assigned module owner or team leader. Only start a new task after merging the recent `test` into your branch.

## When you finish a task

```bash
git switch amr
git add .
git commit -m "feat: implement assigned cart endpoint"
git push -u origin amr
```

**Integrating into `test`:** The shared `test` branch is open to developers with Write access. Members may push/merge directly to `test` without mandatory approval, but must coordinate with the team to avoid conflicts. A **Pull Request** targeting `test` is recommended for significant changes or when review is useful (base `test`, compare your personal branch).

For either method: link the Issue, explain the changes, run `npm run check` and `npm test` locally, and tell the team what was integrated. Do not push directly to `main` under our team policy.

After integrating, sync the latest `test` into your personal branch before starting the next task. **Keep the personal branch**; it is reused throughout the training. Avoid force pushes to shared branches.

## Promoting stable work

The team leader verifies merged features, cross-module behavior and passing CI on `test`, then opens/reviews a Pull Request from `test` to `main`. Treat `main` as release-ready; avoid direct development there.

## Ground rules

1. Each member works only on their personal branch and should not rewrite another person's branch.
2. Different developers avoid editing the same model/controller simultaneously without coordination.
3. No credentials, `.env`, API keys or customer data in commits.
4. `test` permits direct pushes/merges for team integration, with coordination and passing local tests. `main` is Team Leader-only by team policy. Branch protection is currently not technically enforced.
5. CI runs for Pull Requests and pushes to `test`/`main`.
6. The GitHub Issue is the task source of truth, regardless of which personal branch implements it.
7. When a branch has commits merged into `test`, sync from `test` before doing another task. Never force-push the team's shared `test` or `main`.

Rules documented here are **team conventions**: they do not configure repository permissions. On this private repository the intended `main` branch protection is currently not technically enforced. Do not assume direct pushes to `main` are blocked by GitHub.
