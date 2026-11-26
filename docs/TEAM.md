# Team ownership and restart

Updated: 26 November 2026 (Asia/Gaza). The team lead confirmed that leave ended on **24 November 2026**, and that **Mai Fekry (White-BlueRose) has withdrawn**. This administrative update preserves previous contributions and does not change acceptance criteria or imply a performance assessment.

## Current responsibility map

| Owner | GitHub | Implementation Issues |
|---|---|---|
| Anas, team lead | anasjaidi2 | #23 Wishlist; #29 purchase-flow checks; #32 admin status/notes; #34 admin integration |
| Anmar | AnmarSammour | #25 Order/checkout; #27 Stripe; User/OTP #9 completed |
| Youssef | youssef2006taha | #11 registration/OTP; #12 recovery/change; #28 emails; auth #10 completed |
| Amr | amrmohamed125 | #14 Product model; #15 public catalog/search; #19 admin product queries |
| Aya | Ayanabilelsayed | #13 profile/addresses; #17 Product CRUD; #18 media; #26 customer orders/cancellation |
| Habiba | habibaosama567 | #20 Cart; #21 stock; #22 pricing/coupons; #24 admin carts/wishlists |
| Zainab | Zinabyu | #16 reviews; #30 admin users; #31 admin orders; #33 analytics |

WP1-WP5 coordination owners remain unchanged. GitHub Issue assignees are the live assignment source. The map lists assigned scope, not a requirement to work on every Issue simultaneously. The lead confirmed approximately **three weeks remain** as of 26 November 2026. Use roughly 17 December as a planning horizon, not a confirmed official due date. Individual availability still needs confirmation.

## Ownership transfer

| Issue | Previous owner | New owner | Coordination |
|---|---|---|---|
| #18 | Mai | Aya | Media stays with Product create/update/delete (#17) |
| #20 | Mai | Habiba | Cart uses the same stock (#21) and pricing (#22) implementation |
| #23 | Mai | Anas | Coordinate canonical Wishlist fields with admin reads (#24) |
| #29 | Mai | Anas | Feature owners still provide checks; another member reviews lead-authored code |

Keep the `mai` branch and contribution history. At review time it had no commits ahead of `test`; this does not rule out unpublished local work. Preserve earlier attendance/evaluation records as historical records; withdrawal is not a failing grade.

## Restart sequence

1. Each active member confirms availability, current local work, an Issue/branch/PR link, the next concrete deliverable and any blocker. Do not equate an absent PR with absent local work.
2. Prioritize Product schema (#14), Cart schema (#20), Wishlist schema (#23), Order schema (#25), and registration/OTP (#11). Submit schemas early where useful without treating a schema-only PR as full Issue completion.
3. Connect Product reads/CRUD/media with Cart, stock and pricing. First integrated demo target: login -> catalog -> cart -> cash order -> allowed cancellation.
4. Complete Stripe test payments, transactional emails, admin operations and analytics on top of the connected flow. Keep the work within the training scope.
5. Use one active task per person and a short daily update: completed evidence, next action, blocker. Agree actual delivery dates with the lead; no retrospective deadlines or unsupported lateness claims.

## Working agreements

- Follow `member branch -> test -> main` with teammate review and passing applicable CI; do not merge unreviewed work.
- Read [DECISIONS.md](DECISIONS.md) before shared business-logic changes: Cart reserves stock, checkout does not deduct twice, cancellation restores once, and shared pricing uses EGP.
- Confirm setup and MongoDB Atlas readiness separately from the health endpoint. Existing CI MongoDB tests do not prove Atlas or external-service configuration.
- Historical UI reports and older spreadsheet plans do not override the training requirements, shared decisions or current Issue assignees.

## Three-week delivery plan

These are working targets based on the lead-confirmed remaining time; confirm the official submission date separately.

| Window | Integration target | Exit evidence |
|---|---|---|
| 26 November - 2 December | Shared schemas, registration/OTP, Product reads and core CRUD/media, Cart/stock/pricing, cash Order and cancellation | Connected cash-purchase demo with focused stock/ownership/rollback checks; report blockers promptly rather than deferring integration |
| 3 - 9 December | Stripe test/webhook, transactional emails, profile/recovery/Wishlist, admin User/Order operations and analytics | Remaining training features available for integration; critical permission/payment/stock checks passing |
| 10 - 16 December | Feature freeze, end-to-end checks, error fixes, deploy/setup verification, short API notes and final demo | Passing applicable CI, tested deployment, reproducible setup, no critical purchase/auth blockers, known limitations recorded |

If the first cash-flow target is at risk, the lead pairs feature owners and reviews blockers immediately. Preserve the required training scope; defer optional UI-only extensions and enhancements. Aim to have the submission package ready by 16 December, leaving approximately one day before the estimated horizon.
