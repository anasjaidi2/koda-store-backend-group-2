# Group 2 — Rebalanced ownership (26 October 2026)

Seven active contributors: **six developers plus Anas (team leader and developer)**. Two former team members, Shorouk and Hanady, are no longer included in assignments.

| Member | Working branch | Story points | Assigned Issues |
| --- | --- | ---: | --- |
| Anas Jaidi | `anas` | 17 | #1, #32, #33, #34 |
| Youssef Taha Abdelaziz Nour Eldin | `youssef` | 17 | #9, #10, #11, #12 |
| Amr Mohamed Abdel Moneim | `amr` | 18 | #7, #14, #15, #16, #19 |
| Anmar Aref Mohamed Sammour | `anmar` | 18 | #8, #17, #18, #30 |
| Aya Nabil El Sayed Eissa | `aya` | 18 | #13, #20, #22, #23, #24 |
| Habiba Osama Mohamed Zaatar | `habiba` | 18 | #21, #25, #26 |
| Mai Mostafa Hussein Fekry | `mai` | 19 | #27, #28, #29, #31 |

The 29 actionable/shared tasks above are deliberately weighted, not equal-count. Point estimates are relative complexity, **not performance scores**. The five parent work packages (#2–#6) remain organizational containers, not extra coding assignments.

Dates on each implementation Issue are provisional **2026-10-26 through 2026-11-22**, local time Asia/Hebron. Follow dependencies; a start date does not authorize starting blocked stock mutations. Relevant order:

1. **Foundation** #1, #7, #8, #9, #14 (stock, API and pricing decisions; User/Product schemas).
2. **Login first** #10 after #9, before protected user/cart/admin endpoints.
3. **Identity/catalog** #11, #12, #13, #15–#19, #30 once their foundation is ready.
4. **Cart/pricing/inventory** #20–#24, after #1 and Product/Auth contracts.
5. **Checkout/admin/analytics** #25–#34 after Cart/Order schemas and stock policy; parallelize tests and non-conflicting services.

GitHub usernames for the six other members have not been independently verified, so issue bodies use the full member name plus personal branch; GitHub Assignees remain unset for them. Anas's login is `anasjaidi2`.

A task counts as complete after tests, acceptance criteria, evidence and integration to `test`. Rebalance if actual difficulty changes; don't evaluate members by raw commit/Issue count.