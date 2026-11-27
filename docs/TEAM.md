# Team responsibilities

Updated: 27 November 2026 (Asia/Gaza). Leave ended on 24 November. **Mai Fekry (White-BlueRose) is continuing with the team**, with exams through Sunday 29 November. This corrects the previous withdrawal assumption. No work is expected from her before the exams finish.

## Current delivery owners

| Owner | GitHub | Implementation Issues |
|---|---|---|
| Anas, lead | anasjaidi2 | #29 purchase-flow checks; #32 admin status/notes; #34 admin integration; support for Mai |
| Mai | White-BlueRose | #23 Wishlist only, planned start 30 November |
| Anmar | AnmarSammour | #25 Order/checkout; #27 Stripe; User/OTP #9 completed |
| Youssef | youssef2006taha | #11 registration/OTP; #12 recovery/change; #28 emails; auth #10 completed |
| Amr | amrmohamed125 | #14 Product model; #15 catalog/search; #19 admin Product queries |
| Aya | Ayanabilelsayed | #13 profile/addresses; #17 Product CRUD; #18 media; #26 customer orders/cancellation |
| Habiba | habibaosama567 | #20 Cart; #21 stock; #22 pricing/coupons; #24 admin Cart/Wishlist |
| Zainab | Zinabyu | #16 reviews; #30 admin Users; #31 admin Orders; #33 analytics |

Mai has been invited back. Invitation acceptance is still pending at this update; Anas temporarily holds the Issue assignee slot until GitHub allows assigning Mai. The agreed delivery owner is Mai, with lead support. Do not treat invitation creation as accepted access.

WP1-WP5 coordination owners remain unchanged. Keep previous contributions, branches and attendance records. A changed assignment is not a performance assessment or evidence of a missed commitment.

## Flexible training workflow

- One active task per person; share a useful partial PR rather than waiting for an entire module.
- Report what works with an Issue/branch/PR link, the next concrete step and any blocker. Work that is still local should be mentioned too.
- Targets in [DELIVERY_PLAN.md](DELIVERY_PLAN.md) organize the remaining time; members should flag exams, unavailable dependencies or unrealistic intermediate dates early so the lead can help or adjust the work within the final boundary.
- The lead requires **everything ready before 15 December 2026**, meaning readiness no later than **14 December**. Target required feature completion on 10 December, leaving 11-14 December for integration, fixes and delivery.
- Use native ES Modules, sync working branches with `test`, and open member PRs into `test`. A teammate reviews before merge, including lead-authored work.
- Read [DECISIONS.md](DECISIONS.md): Cart reserves stock, checkout does not deduct twice, cancellation restores once, and pricing is shared in EGP.

## First steps

Product (#14), Cart (#20), Order (#25) and Wishlist (#23) schemas unblock dependent work. Submit the schema portion early where useful; a schema-only PR does not complete the entire feature Issue.

Aya can prepare Multer/Cloudinary upload/delete now, coordinate `{public_id, url}` image fields with Amr, and wire them into Product CRUD #17. She does not need to wait for every Product API before implementing the helper.

Anas coordinates the first cash-flow demo on 4 December: login -> products -> Cart/totals -> cash Order, with cancellation connected by 7 December. Integrate progressively and surface blockers immediately. External-service readiness, especially Atlas and test configuration, must be verified separately from a health endpoint.
