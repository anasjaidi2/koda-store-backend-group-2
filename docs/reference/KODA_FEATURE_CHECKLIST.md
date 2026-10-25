# Koda Store — Feature and Verification Checklist

Inspection date: 24 October 2026 (Asia/Gaza). Prepared for Group 2: eight backend developers and one team leader.

Reference applications: [Storefront](https://koda-store-3wara.vercel.app/) and [Admin dashboard](https://koda-store-dashboard.vercel.app/).

**Evidence rules:** OBSERVED means a page, control, or specific response was directly inspected. It does not mean every operation behind that control succeeded. INFERRED means a suggested but unverified behavior. RECOMMENDED means a proposed design or enhancement. Verification depth is recorded separately. All API paths, schemas, database structures, constraints, and permission policies below are proposed contracts, not reverse-engineered server specifications. No network interception, source-code inspection, or direct API testing was performed. No stack or database product is selected.

**Identity limitation:** Secure sign-in completed on both sites. The storefront repeatedly displayed the admin profile rather than a distinct customer profile. The admin user table separately displayed the supplied customer account with role `admin`. This does not establish why the sign-in resolved to that profile, nor prove an authentication defect. A true customer-role session and server-side RBAC remain unverified. Credentials and third-party personal information are intentionally omitted.

`[x]` means the specifically stated inspection/test is completed. `[ ]` means the proposed implementation or workflow completion still requires verification; it does not mean the UI feature is absent. Feature IDs match the analysis and API traceability sections.

## Identity

- [x] **AUTH-01 — Email/password login — OBSERVED**. Route: `Store /login`. Sign-in transition verified; storefront identity was admin.

- [x] **AUTH-02 — Logout and protected navigation — OBSERVED**. Route: `Store /profile; Admin /login`. Both logout results and guest cart rejection verified.

- [x] **AUTH-03 — Registration form — OBSERVED**. Route: `Store /register`. Form inspected only; no account created or credential entered.

- [x] **AUTH-04 — Password recovery entry — OBSERVED**. Route: `Store /forgot-password`. Initial screen only; no email sent.

- [x] **AUTH-05 — Password change entry — OBSERVED**. Route: `Store /profile`. Entry expanded and cancelled; no OTP or password changed.

- [x] **AUTH-06 — Admin Google sign-in entry — OBSERVED**. Route: `Admin /login`. Link observed; not followed.

- [ ] **INF-01 — Recovery completion — INFERRED**. Route: `Recovery subsequent steps unknown`. Not inspected.

## Catalog

- [x] **HOME-01 — Home discovery — OBSERVED**. Route: `Store /; /#categories`. Navigation and loaded content inspected.

- [x] **CAT-01 — Product cards — OBSERVED**. Route: `Store /shop`. Loaded records and disabled out-of-stock buttons inspected.

- [x] **CAT-02 — Search — OBSERVED**. Route: `Store /shop?search=...`. No-match result verified.

- [x] **CAT-03 — Category/sort filters — OBSERVED**. Route: `Store /shop?category=sports&sort=price`. Category and ascending selection/result verified; other sort choices inspected.

- [x] **CAT-04 — Price filters and reset — OBSERVED**. Route: `Store /shop?minPrice=100&maxPrice=200`. Bounds, query URL, results and full reset verified; individual chip removal not tested.

- [x] **CAT-05 — Load More — OBSERVED**. Route: `Store /shop`. Append verified; terminal-page behavior not tested.

- [x] **CAT-06 — Product details and related products — OBSERVED**. Route: `Store /products/:id`. Detail and tab navigation verified; quantity bounds on detail not tested.

## Reviews

- [x] **REV-01 — Read/write reviews — OBSERVED**. Route: `Store /products/:id, Reviews tab`. Empty state and missing-rating validation verified; no review published.

## Profiles

- [x] **PROF-01 — Profile read/edit — OBSERVED**. Route: `Store /profile`. Expanded/cancelled only; no profile changes.

- [x] **ADDR-01 — Saved-address form — OBSERVED**. Route: `Store /profile`. Fields inspected; add/edit/remove/default-address behavior unverified.

## Wishlist

- [x] **WISH-01 — Wishlist display/actions — OBSERVED**. Route: `Store /wishlist; /products/:id; product cards`. Existing list inspected; add/remove/move not executed.

## Cart

- [x] **CART-01 — Add item — OBSERVED**. Route: `Store /shop -> /cart`. Successful add verified in admin-identity storefront session.

- [x] **CART-02 — Read/update/remove items — OBSERVED**. Route: `Store /cart`. All transitions verified; original GoPro quantity 2 retained.

- [x] **CART-03 — Summary and coupon — OBSERVED**. Route: `Store /cart`. Invalid coupon verified; successful coupon and threshold boundary unverified.

## Checkout

- [x] **CHECK-01 — Checkout form and validation — OBSERVED**. Route: `Store /checkout`. Form and validation verified; no valid order submitted.

## Orders

- [x] **ORD-01 — Order history — OBSERVED**. Route: `Store /orders`. List read; history Load More not exercised.

- [x] **ORD-02 — Order detail/progress — OBSERVED**. Route: `Store /orders/:id`. Read states verified; cancellation not submitted.

## Analytics

- [x] **ADM-01 — Commerce overview — OBSERVED**. Route: `Admin /dashboard`. Loaded cards/lists inspected; aggregation semantics unverified.

## Admin catalog

- [x] **APROD-01 — Product management cards — OBSERVED**. Route: `Admin /products`. Cards/actions inspected; delete not activated.

- [x] **APROD-02 — Search and filters — OBSERVED**. Route: `Admin /products`. No-match search and category filtering verified; subcategory result untested.

- [x] **APROD-03 — Product overview — OBSERVED**. Route: `Admin /products/view/:id`. One product inspected.

- [x] **APROD-04 — Create product form — OBSERVED**. Route: `Admin /products/add`. Form and first validation verified; no upload/create.

- [x] **APROD-05 — Full product editor — OBSERVED**. Route: `Admin /products/edit/:id`. Opened only; no values changed/saved.

- [x] **APROD-06 — Quick edit — OBSERVED**. Route: `Admin /products, Quick Edit modal`. Modal inspected/cancelled; save not tested.

## Admin users

- [x] **AUSER-01 — User list/search — OBSERVED**. Route: `Admin /users`. List and no-match search verified.

- [x] **AUSER-02 — Create user form — OBSERVED**. Route: `Admin /users, Add User panel`. Inspected and closed; no user created.

- [x] **AUSER-03 — Edit user — OBSERVED**. Route: `Admin /users, Edit User panel`. Inspected/closed; no save.

- [x] **AUSER-04 — Role toggle and delete actions — OBSERVED**. Route: `Admin /users`. Controls only; no role or deletion changes made.

## Admin orders

- [x] **AORD-01 — Order list, filters and pagination — OBSERVED**. Route: `Admin /orders`. Controls exercised; delayed table states made filter/pagination sequence inconsistent: after Returned + page 2, 10 total with no rows. Search no-match visible. Do not claim independent pagination correctness.

- [x] **AORD-02 — Order detail/status editor — OBSERVED**. Route: `Admin /orders, row detail drawer`. Returned order drawer read/closed; no status save. Textarea purpose inferred as note.

## Admin carts

- [x] **ACART-01 — Cart overview — OBSERVED**. Route: `Admin /carts`. Empty state verified despite active storefront cart; cause unknown.

## Preferences

- [x] **SET-01 — Settings placeholder — OBSERVED**. Route: `Admin /settings`. Placeholder verified.

- [x] **UI-01 — Search/theme/notification icons — OBSERVED**. Route: `Store header; Admin header`. Search expansion verified; theme not toggled; notifications contents not demonstrated.

## Communications

- [x] **NEWS-01 — Newsletter entry — OBSERVED**. Route: `Store /`. Form only; no real subscription sent.

## Payments

- [ ] **INF-02 — Stripe integration — INFERRED**. Route: `Admin /orders method filter`. No Stripe checkout, callback, refund or webhook inspected.

## Taxonomy

- [ ] **INF-03 — Taxonomy source — INFERRED**. Route: `Admin product forms; Store category filters`. Read/select values observed; management absent.

## Platform

- [ ] **REC-01 — Audit/concurrency/idempotency — RECOMMENDED**. Route: `Backend design`. Design proposal.

- [ ] **REC-02 — Security/operations — RECOMMENDED**. Route: `Backend design`. Design proposal.

## Workflow completion still required

- [ ] Customer-role login/profile identity confirmed; admin access denied to customer; all cross-owner reads/writes denied.
- [ ] Registration duplicate/invalid/success and email-verification behavior confirmed using disposable fixtures.
- [ ] Recovery and password-change OTP expiry, retry, completion and session revocation verified.
- [ ] Product image gallery navigation/upload/removal, tags/flags, valid create/update and deletion retention tested in fixtures.
- [ ] Profile/address creation and persistence verified; edit/remove/default-address controls determined.
- [ ] Wishlist add/remove/cart action tested, including out-of-stock entry.
- [ ] Review rating/comment boundaries and duplicate/eligibility policies confirmed.
- [ ] Cart lower/upper bounds, concurrent updates, out-of-stock rejection and empty state tested.
- [ ] Coupon success/expiry/eligibility/limits/remove and tax interactions confirmed.
- [ ] Shipping threshold equality and tax rounding policy approved.
- [ ] Order creation transaction/idempotency/stock failure/cart clearing verified without real payments.
- [ ] Own-history Load More, details with missing/deleted products, eligible/ineligible cancellation verified.
- [ ] Admin status transition/save/note and exactly-once stock restoration verified.
- [ ] Admin search/status/payment/method combinations and page reset/retrieval independently verified.
- [ ] User provisioning/update/role/delete safeguards tested on disposable users.
- [ ] Populated admin cart rendering and its permission/scope discrepancy investigated.
- [ ] Newsletter success/duplicate/unsubscribe behavior and delivery scope determined.
- [ ] Google and Stripe integration scope approved before implementing unverified flows.

## Not discovered or inaccessible beyond entry

| Surface | Result | Scope treatment |
|---|---|---|
| Customer-role session | Identity remained admin; nominal customer row admin | Customer permissions unverified |
| Category management | Values visible, no CRUD navigation | Lookup required; CRUD optional recommendation |
| Inventory management | Product stock fields; no independent section | Stock part of catalog/order domain |
| Admin carts | Empty API-result message | Populated rendering/actions inaccessible |
| Settings | Text only | No settings API confirmed |
| Notifications | Bell click no visible tree change | No notification workflow confirmed |
| Recovery/OAuth | Entry only | Subsequent steps unverified |
| Payment | Cash checkout; Stripe only admin filter | Online payment inferred, not verified |
| Returns/refunds | Returned status exists; no customer return/refund workflow found | Status support observed; process unverified |
| Variants, coupons admin, invoices, carrier tracking | No accessible controls found | Not baseline requirements |

## Recommended implementation checks

- [ ] One canonical effective-price/currency/rounding policy shared by catalog, cart, checkout, orders and analytics.
- [ ] Server-side authorization, allowlisted writes and negative ownership tests for every protected endpoint.
- [ ] Stable pagination, consistent filtered totals and no stale-response overwrite.
- [ ] Immutable order/address/item snapshots and documented archival/deletion policy.
- [ ] Atomic inventory/order operations; idempotent cancellation/status side effects.
- [ ] Media validation, secure sessions/challenges, rate limits, audit and privacy-aware logs.
- [ ] All approved API contracts mapped to entities and tested against the existing UI adapters.