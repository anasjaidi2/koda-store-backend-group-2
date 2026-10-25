# Group 2 — Kickoff Meeting Brief

**Project:** Koda Store — E-Commerce Backend API  
**Team:** 8 developers + Team Leader  
**Training:** SEF Academy, 4-week program  
**Backend:** Node.js, Express, MongoDB, Mongoose (MVC)

This is the meeting-ready briefing document. It describes the planned work; no developer assignments or business-logic decisions have been finalized.

## 1. Opening (2 minutes)

Welcome the team. The goal is to build a complete backend for the supplied Koda Store storefront and admin dashboard while learning practical team development: requirements, APIs, Mongoose, authentication, Pull Requests and testing.

## 2. Product walkthrough (5 minutes)

Show:
1. Customer storefront: https://koda-store-3wara.vercel.app/
2. Admin dashboard: https://koda-store-dashboard.vercel.app/

Customer capabilities: register/login, browse and search products, view details and reviews, wishlist, cart and coupons, cash checkout, order history and profile/addresses.

Admin capabilities: manage products/media/stock, users/roles, orders/status, and aggregate dashboard statistics.

Show only sample navigation; do not modify shared or production-like records during the meeting.

## 3. Repository and working approach (5 minutes)

Repository: https://github.com/anasjaidi2/koda-store-backend-group-2

- One shared Express/Mongoose MVC backend, not multiple microservices.
- `main` is the stable, release-ready branch; `test` is the shared integration branch. All nine personal branches have been created.
- Each assigned work item has a GitHub Issue with acceptance criteria and dependencies.
- Workflow: issue → personal branch (e.g., `amr`) → sync from `test` → code and tests → Pull Request targeting `test` → review/merge. The Team Leader merges tested `test` into `main` via PR.
- Never commit passwords, .env files, tokens or personal data.
- Follow [the branch workflow](BRANCH_WORKFLOW.md). GitHub usernames and Issue owners will be confirmed during the meeting.
- The API contract and database model must be coordinated across packages.

## 4. Five work packages / eight seats (10 minutes)

| Package | Seats | Responsibilities | Suggested internal split |
| --- | ---: | --- | --- |
| WP1 — Identity & Profiles | 1 | JWT, roles, OTP registration/recovery, profiles and addresses | One owner; request review help for security |
| WP2 — Products & Media | 2 | Public catalog/search/reviews; admin product CRUD and Cloudinary | Developer A: models/search/reviews; Developer B: admin CRUD/media |
| WP3 — Cart & Inventory | 2 | Cart CRUD, wishlist, coupons, stock policy and pricing | Developer A: cart, wishlist; Developer B: inventory, coupons, pricing |
| WP4 — Orders & Payments | 2 | Transactional checkout, order history/cancel, Stripe test payments, mail | Developer A: checkout/order lifecycle; Developer B: Stripe/webhooks/emails and integration tests |
| WP5 — Admin & Analytics | 1 | Admin users, orders/status and aggregation dashboard | One owner; coordinate with WP1/WP4 and flag overload early |

**These are proposals, not fixed allocations.** WP1/WP5 may need scoped help because one developer covers broad functionality. Split or shift individual issues if experience or workloads differ.

Parent work package Issues: [WP1 #2](https://github.com/anasjaidi2/koda-store-backend-group-2/issues/2), [WP2 #3](https://github.com/anasjaidi2/koda-store-backend-group-2/issues/3), [WP3 #4](https://github.com/anasjaidi2/koda-store-backend-group-2/issues/4), [WP4 #5](https://github.com/anasjaidi2/koda-store-backend-group-2/issues/5), [WP5 #6](https://github.com/anasjaidi2/koda-store-backend-group-2/issues/6).

## 5. Member preferences and assignment (10 minutes)

Each developer introduces themselves (background, backend familiarity, what they want to learn) and picks **three preferred packages, ranked 1–3**. Collect preferences before assigning owners.

| Member | GitHub username | First choice | Second choice | Third choice | Final package | Specific issues |
| --- | --- | --- | --- | --- | --- | --- |
| Member 1 | | | | | | |
| Member 2 | | | | | | |
| Member 3 | | | | | | |
| Member 4 | | | | | | |
| Member 5 | | | | | | |
| Member 6 | | | | | | |
| Member 7 | | | | | | |
| Member 8 | | | | | | |

Resolve conflicting preferences together; consider experience, interest and module workload. A package with two developers still needs **specific Issue owners** so accountability is clear.

## 6. Training roadmap (3 minutes)

- Week 1: setup, MongoDB/Mongoose models, conventions.
- Week 2: authentication/OTP and profiles.
- Week 3: products, Cloudinary, cart, wishlist, coupons.
- Week 4: orders, Stripe test mode, Nodemailer, dashboard, integration.

Parallel work is encouraged once contracts are agreed. Confirm real submission dates with the trainer.

## 7. Decisions to flag (5 minutes)

These are *not* resolved yet:
- [Blocking stock issue #1](https://github.com/anasjaidi2/koda-store-backend-group-2/issues/1): training notes propose stock deduction at cart add *and* order creation. The team must prevent double deduction.
- Currency, effective price, 14% VAT rounding and shipping/coupon precedence.
- Standard endpoint paths and shared error/pagination contracts.
- Archival vs permanent product deletion and image cleanup.
- Roles, OTP constraints and Stripe test-only boundaries.

See [docs/DECISIONS.md](DECISIONS.md) for details. Agree who will ask the trainer and by when; do not invent trainer approval.

## 8. End-of-meeting decisions

- [ ] Team introductions completed
- [ ] Each developer provided three preferences and GitHub username
- [ ] Work package coverage settled or follow-up owners nominated
- [ ] First one or two concrete Issues identified per developer
- [ ] Team agreed on branch / PR / code review process
- [ ] Blocking decisions assigned for clarification
- [ ] Next progress check and communication channel agreed
- [ ] No implementation assignment left ambiguous

## Immediate follow-up after meeting

1. Invite confirmed developer GitHub usernames to the private repository and tell each member their pre-created personal branch.
2. Assign specific GitHub Issues according to the agreement.
3. Move selected Issues to Ready / In Progress in the GitHub Project board when created.
4. Keep stock/checkout write operations blocked until policy is agreed.
5. Monitor PRs and review progress against accepted deliverables, not raw commit counts.
