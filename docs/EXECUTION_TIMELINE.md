# Execution Timeline — Koda Store Group 2

> **Proposed planning schedule, NOT confirmed instructor deadlines.** Four relative weeks (W1–W4), with five work blocks each (D1–D5). D1 is the first work block after assigning responsibilities, not a calendar date. If training has already started, prioritize the instructor's current deadline rather than waiting for a nominal week. Members may work in parallel where dependencies allow.

**Immediate instructor priority:** Login is expected soon. Start [#9 User model](https://github.com/anasjaidi2/koda-store-backend-group-2/issues/9) and [#10 JWT Login](https://github.com/anasjaidi2/koda-store-backend-group-2/issues/10) immediately; agree on endpoint/response conventions [#7](https://github.com/anasjaidi2/koda-store-backend-group-2/issues/7) on the same day. Verify with the instructor whether the deliverable is the *frontend login page* or the *backend Login API*: this repository owns the backend. A working login needs an account/test user, password verification, JWT, correct errors and basic tests; registration and OTP can follow unless explicitly requested sooner.

## Weekly delivery gates

| Period | Main deliverables / review gate |
| --- | --- |
| **W1** | Decide common API contract, resolve stock/pricing questions, implement User model and working Login API as urgent milestone; establish Product schema and begin catalog/media |
| **W2** | Complete authentication/profile features, catalog/media, cart + wishlist foundation, stock policy implementation, pricing, and begin admin users |
| **W3** | Finish product admin, cart/coupon work and admin cart read; implement reliable checkout, initial orders, Stripe and email integration; start admin order reads |
| **W4** | Finish payments and cancellations, admin order status/analytics, cross-module tests, regression fixes, documentation and demonstration |

## Every tracked issue — planned implementation window

| Issue | Area | Task | Proposed window | Required input / dependency | Priority |
| --- | --- | --- | --- | --- | --- |
| [#1](https://github.com/anasjaidi2/koda-store-backend-group-2/issues/1) | Shared | Stock reservation vs checkout deduction | **W1 D1–D2** | Before #21, #25, #26, #32 | Blocking |
| [#2](https://github.com/anasjaidi2/koda-store-backend-group-2/issues/2) | Parent WP1 | Identity & profiles package | **W1–W2** | Tracks #9–#13 | Tracking |
| [#3](https://github.com/anasjaidi2/koda-store-backend-group-2/issues/3) | Parent WP2 | Products & media package | **W1–W3** | Tracks #14–#19 | Tracking |
| [#4](https://github.com/anasjaidi2/koda-store-backend-group-2/issues/4) | Parent WP3 | Cart & inventory package | **W2–W3** | Tracks #20–#24 | Tracking |
| [#5](https://github.com/anasjaidi2/koda-store-backend-group-2/issues/5) | Parent WP4 | Orders & payments package | **W3–W4** | Tracks #25–#29 | Tracking |
| [#6](https://github.com/anasjaidi2/koda-store-backend-group-2/issues/6) | Parent WP5 | Admin & analytics package | **W2–W4** | Tracks #30–#34 | Tracking |
| [#7](https://github.com/anasjaidi2/koda-store-backend-group-2/issues/7) | Shared | Agree on API routes, response format and model ownership | **W1 D1** | Before feature APIs are integrated | Critical |
| [#8](https://github.com/anasjaidi2/koda-store-backend-group-2/issues/8) | Shared | Agree on pricing, deletion and open evaluation questions | **W1 D1–D3** | Before #22, #17, #25 | Critical |
| [#9](https://github.com/anasjaidi2/koda-store-backend-group-2/issues/9) | WP1 | User/OTP models | **W1 D1–D2** | After #7; before #10, #11, #12 | Urgent |
| [#10](https://github.com/anasjaidi2/koda-store-backend-group-2/issues/10) | WP1 | JWT login/logout/me and access roles | **W1 D2–D3** | After minimal #9; trainer's Login priority | Urgent |
| [#11](https://github.com/anasjaidi2/koda-store-backend-group-2/issues/11) | WP1 | Registration OTP/email verification | **W1 D4–W2 D1** | After #9 and email test setup | High |
| [#12](https://github.com/anasjaidi2/koda-store-backend-group-2/issues/12) | WP1 | Forgot/change password | **W2 D2–D3** | After #10–#11 | Normal |
| [#13](https://github.com/anasjaidi2/koda-store-backend-group-2/issues/13) | WP1 | Profiles and shipping addresses | **W2 D3–D5** | After #9–#10 | Normal |
| [#14](https://github.com/anasjaidi2/koda-store-backend-group-2/issues/14) | WP2 | Product schema and metadata | **W1 D1–D3** | After #7; before #15, #17, #20 | High |
| [#15](https://github.com/anasjaidi2/koda-store-backend-group-2/issues/15) | WP2 | Public catalog, search, filters, pages | **W1 D4–W2 D2** | After #14, pricing rules #8 | High |
| [#16](https://github.com/anasjaidi2/koda-store-backend-group-2/issues/16) | WP2 | Reviews and average ratings | **W2 D3–D5** | After #14 and #10 | Normal |
| [#17](https://github.com/anasjaidi2/koda-store-backend-group-2/issues/17) | WP2 | Admin product CRUD and galleries | **W2 D3–W3 D1** | After #14, #10; coordinate #18 and #8 | Normal |
| [#18](https://github.com/anasjaidi2/koda-store-backend-group-2/issues/18) | WP2 | Cloudinary upload and media safety | **W1 D4–W2 D2** | After basic #14; Cloudinary test config; #10 for admin routes | Normal |
| [#19](https://github.com/anasjaidi2/koda-store-backend-group-2/issues/19) | WP2 | Admin product listing and metrics | **W3 D1–D2** | After #14–#17 and admin access | Normal |
| [#20](https://github.com/anasjaidi2/koda-store-backend-group-2/issues/20) | WP3 | Cart model and add/update/remove | **W2 D1–D3** | After #9/#10, #14 and stock decision #1 | High |
| [#21](https://github.com/anasjaidi2/koda-store-backend-group-2/issues/21) | WP3 | Stock/reservation and concurrency safeguards | **W2 D1–D4** | Only after #1; coordinate #14, #20, #25 | Blocking-dependent |
| [#22](https://github.com/anasjaidi2/koda-store-backend-group-2/issues/22) | WP3 | Coupons, pricing, VAT and shipping | **W2 D3–W3 D1** | After #8, #14 and #20 | High |
| [#23](https://github.com/anasjaidi2/koda-store-backend-group-2/issues/23) | WP3 | Wishlist APIs | **W2 D2–D4** | After #10 and #14 | Normal |
| [#24](https://github.com/anasjaidi2/koda-store-backend-group-2/issues/24) | WP3 | Admin cart/wishlist read APIs | **W3 D1–D2** | After #20, #23 and admin roles | Normal |
| [#25](https://github.com/anasjaidi2/koda-store-backend-group-2/issues/25) | WP4 | Order model and atomic cash checkout | **W3 D2–D4** | After #1, #20–#22 and #9/#14 | Critical |
| [#26](https://github.com/anasjaidi2/koda-store-backend-group-2/issues/26) | WP4 | Customer order history/detail/cancel | **W3 D4–W4 D1** | After #25 and stock restore rules | Normal |
| [#27](https://github.com/anasjaidi2/koda-store-backend-group-2/issues/27) | WP4 | Stripe test payments and signed webhooks | **W3 D3–W4 D1** | After #25 payment states; Stripe test credentials | Normal |
| [#28](https://github.com/anasjaidi2/koda-store-backend-group-2/issues/28) | WP4 | Order-confirmation/status emails | **W3 D4–W4 D1** | After #25 and status events; email test config | Normal |
| [#29](https://github.com/anasjaidi2/koda-store-backend-group-2/issues/29) | WP4 | Checkout/payment end-to-end tests | **W4 D2–D4** | After #25–#28 and #20–#22 | Critical |
| [#30](https://github.com/anasjaidi2/koda-store-backend-group-2/issues/30) | WP5 | Admin user CRUD and role safety | **W2 D3–W3 D1** | After #9–#10 | Normal |
| [#31](https://github.com/anasjaidi2/koda-store-backend-group-2/issues/31) | WP5 | Admin orders list/search/detail | **W3 D4–W4 D1** | After #25, role checks #10 | Normal |
| [#32](https://github.com/anasjaidi2/koda-store-backend-group-2/issues/32) | WP5 | Admin order status transitions and notes | **W4 D1–D2** | After #25–#26, stock policy #1; coordinate #28 | Normal |
| [#33](https://github.com/anasjaidi2/koda-store-backend-group-2/issues/33) | WP5 | Dashboard sales aggregations | **W4 D2–D3** | After order data #25 and #31 | Normal |
| [#34](https://github.com/anasjaidi2/koda-store-backend-group-2/issues/34) | WP5 | Admin access, integrations and documentation tests | **W4 D3–D5** | After #30–#33 and stable interface contracts | Critical |

## Relative sequence for each technical stream

1. **Start immediately:** #7, #9, #10 (Login); also initiate #1 and #8 so dependent code does not get blocked.
2. **Parallel early work:** WP2 #14 and then #15/#18; WP1 #11–#13 follows initial login foundation.
3. **Shopping foundations:** WP3 #20–#23 only after compatible user/product interfaces and the stock decision; #24 follows.
4. **Purchase flows:** WP4 #25 before #26–#29; stock/pricing rules must already be approved.
5. **Admin features:** #30 follows auth, #31/#32 follows orders, #33 follows reliable order data; #34 tests the finished integrated modules.

## Rules for tracking

- **Owner:** to be assigned at the kickoff; do not infer ownership from a personal branch name. Five parent WP issues (#2–#6) are tracking containers, not separate coding deliverables.
- **Status:** Backlog → Ready → In Progress → Review → Done on the GitHub Project board. An issue is Done only after its acceptance criteria, tests and integration are complete.
- **Duration:** windows are planning targets and may shift after the trainer confirms calendar dates or if an API dependency changes.
- **Integration:** personal branches are for isolated work; `test` is the shared integration branch; the Team Leader promotes verified code to `main`. `test` is currently intended to be open for direct pushes, but every integration needs coordination and passing tests. Branch protection is not technically enforced on this private repository.
- **Secrets:** use test/sandbox integrations and environment variables; do not put real credentials in issues, branches or commits.
- **Blocking decision:** do not implement stock write paths before #1; do not double-deduct stock at cart and checkout.

## First progress check

At the first check-in, verify #7 and #9–#10 first, not the number of commits. Demonstrate a login request and an unauthorized request. Also check whether #1, #8 and #14 have progressed enough to unblock the next wave.

**Project board:** https://github.com/users/anasjaidi2/projects/1/views/1
