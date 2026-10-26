# Group 2 — Git Branch Workflow (7 active contributors)

One shared `test` integration branch, one stable `main`, and a personal working branch per current member. Do not create an extra branch per Issue.

| Member | Personal branch | Responsibility |
| --- | --- | --- |
| Anas Jaidi (leader + developer) | `anas` | Stock decision, admin status, analytics and tests |
| Youssef Taha Abdelaziz Nour Eldin | `youssef` | Auth/JWT/OTP |
| Amr Mohamed Abdel Moneim | `amr` | Product schemas, storefront catalog, reviews and admin reads |
| Anmar Aref Mohamed Sammour | `anmar` | Cloudinary, admin products and users |
| Aya Nabil El Sayed Eissa | `aya` | Profile, cart, wishlist and coupons |
| Habiba Osama Mohamed Zaatar | `habiba` | Inventory, checkout, cancellation |
| Mai Mostafa Hussein Fekry | `mai` | Stripe sandbox, emails, admin orders and E2E tests |

Former member branches `shorouk` and `hanady` are retired from the plan, pending remote deletion. No work should target them.

**Before coding:** `git switch <your-branch>`; `git fetch origin`; `git merge origin/test`. After finishing: commit, push and open a PR **into `test`**, linking the Issue. Run `npm run check` and `npm test`. Lead promotes reviewed stable `test` to `main` via PR. Never commit secrets. Stock implementation is blocked on Issue #1.

See [assignment matrix](TEAM_ALLOCATION_7.md). GitHub usernames for non-leaders are not yet verified; branch names are not usernames. Branch protection is a team convention, not enforced automatically.
