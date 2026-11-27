# Delivery targets before 15 December

Updated: 27 November 2026. These targets were approved by the lead for planning; they are not commitments already confirmed by every member. Discuss blockers and availability early. **Final readiness is 14 December 2026 at the latest**, before the 15 December boundary. All dates use Asia/Gaza.

| Milestone | Due date | Goal |
|---|---|---|
| Shared models and core APIs | 3 December | Product/Cart/Order schemas early; registration, basic catalog/CRUD/media, Cart/stock/totals and Wishlist |
| Required features complete | 10 December | Cash/cancel, Stripe test, emails, profiles/recovery, admin operations and analytics |
| Integration and final readiness | 14 December | Purchase/admin checks by 11-12 December, fixes and deploy rehearsal on 13 December, final demo/package on 14 December |

## Per-task completion targets

| Issue | Delivery owner | Target completion | First part / coordination |
|---|---|---|---|
| #14 | Amr | 2026-11-29 | First schema PR target: 28 November. Include the slug hook and shared calcAverageRating() with empty/non-empty review cases; coordinate reuse with #16. |
| #11 | Youssef | 2026-12-01 | Reuse the shared User/OTP models and verify test-email configuration early. |
| #13 | Aya | 2026-12-01 | Start from the existing User model and authentication; protect owned fields and addresses. |
| #15 | Amr | 2026-12-01 | Depends on Product #14; deliver public reads before later admin projections. |
| #18 | Aya | 2026-12-02 | Aya owns this helper alongside #17. Start Multer/Cloudinary upload/delete now; agree Product images as {public_id, url} with Amr (#14), then wire the helper into #17. Report missing test configuration early. |
| #20 | Habiba | 2026-12-02 | First schema PR target: 29 November. Habiba owns Cart alongside #21 stock and #22 pricing. Deliver the schema early for #25; model-only delivery does not complete this Issue. |
| #21 | Habiba | 2026-12-02 | Implement alongside #20. Reserve stock at Cart time, adjust only differences, and do not deduct again at checkout. |
| #12 | Youssef | 2026-12-03 | Reuse OTP/email behavior from #11; check valid, invalid and expired recovery paths. |
| #17 | Aya | 2026-12-03 | Coordinate Product #14 and media #18; build reusable validation and image update/delete behavior together. |
| #22 | Habiba | 2026-12-03 | Use one shared effective-price/coupon/tax/shipping calculation for Cart and Order. |
| #23 | Mai (Anas supports kickoff) | 2026-12-03 | Mai focuses on Wishlist only. No start is expected before exams end Sunday 29 November; planned start is 30 November. Deliver the schema early, coordinate Product #14 and admin reads #24, and ask Anas for help or a revised intermediate target if needed. Model-only delivery does not complete this Issue. |
| #16 | Zainab | 2026-12-04 | Reuse Product calcAverageRating() from #14 after adding/deleting embedded reviews, including deletion of the last review. |
| #30 | Zainab | 2026-12-04 | First PR target: 1 December, using the existing User/auth modules. |
| #19 | Amr | 2026-12-05 | Coordinate Product fields and admin authorization; check relevant search/filter/count behavior. |
| #24 | Habiba | 2026-12-06 | Integrate Cart #20 and Wishlist #23; enforce admin access and required wishlist statistics. |
| #25 | Anmar | 2026-12-06 | First Order schema PR target: 30 November; first connected cash-demo target: 4 December. Integrate Cart/stock/pricing incrementally; model-only delivery does not complete this Issue. |
| #26 | Aya | 2026-12-07 | Integrate Order #25 and stock #21; test own history and exactly-once stock return for allowed cancellation. |
| #27 | Anmar | 2026-12-08 | Prepare Stripe test configuration while Order is integrated; use server totals and verify webhook signatures. |
| #31 | Zainab | 2026-12-08 | Prepare queries against Order fixtures/schema; connect with #25 without waiting for the full payment implementation. |
| #28 | Youssef | 2026-12-09 | Email helper and order confirmation target: 8 December. Complete status-email wiring with #32 by 9 December; coordinate in parallel rather than waiting on one another. |
| #32 | Anas | 2026-12-09 | Coordinate with #28 for status email, and reuse cancellation stock rules without restoring twice. |
| #33 | Zainab | 2026-12-10 | Prepare aggregation fixtures from 7 December; document which payment/order states count toward revenue. |
| #29 | Anas | 2026-12-11 | Anas coordinates checks from the first cash demo onward, not only at the end. Feature owners keep their own tests; a teammate reviews lead-authored changes. |
| #34 | Anas | 2026-12-12 | Check admin features incrementally, then finalize practical requests/responses and configuration notes. |

## Grouping and integration targets

WP1 #2: 3 December; WP2 #3: 5 December; WP3 #4: 6 December; WP4 #5: 11 December; WP5 #6: 12 December. These are grouping Issues, not extra implementation tasks. Shared stock coordination #1 remains checked through the integrated flow by 11 December.

- 28-30 November: early schema PRs (Product 28 November, Cart 29 November, Order 30 November); Mai starts no earlier than 30 November after exams. Confirm Atlas/setup and shared field contracts.
- 4 December: first cash-demo checkpoint; 6-7 December: connected cash purchase, history and allowed cancellation.
- 10 December: required feature completion target; defer optional extras, not required training features.
- 11-12 December: end-to-end/admin checks and short API examples.
- 13 December: fix remaining blockers and rehearse installation/deployment.
- 14 December: final demo and delivery readiness; no new feature work planned.

GitHub milestone due dates track the three broad checkpoints. Each Issue body holds its own detailed target date. Closing an Issue still requires its acceptance criteria; assigning a date does not mean it is finished. Closed model/auth Issues #9/#10 are not reopened or given new completion dates just for scheduling.
