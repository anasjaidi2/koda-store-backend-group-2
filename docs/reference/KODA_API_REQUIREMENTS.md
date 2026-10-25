# Koda Store — Proposed API Requirements

Inspection date: 24 October 2026 (Asia/Gaza). Prepared for Group 2: eight backend developers and one team leader.

Reference applications: [Storefront](https://koda-store-3wara.vercel.app/) and [Admin dashboard](https://koda-store-dashboard.vercel.app/).

**Evidence rules:** OBSERVED means a page, control, or specific response was directly inspected. It does not mean every operation behind that control succeeded. INFERRED means a suggested but unverified behavior. RECOMMENDED means a proposed design or enhancement. Verification depth is recorded separately. All API paths, schemas, database structures, constraints, and permission policies below are proposed contracts, not reverse-engineered server specifications. No network interception, source-code inspection, or direct API testing was performed. No stack or database product is selected.

**Identity limitation:** Secure sign-in completed on both sites. The storefront repeatedly displayed the admin profile rather than a distinct customer profile. The admin user table separately displayed the supplied customer account with role `admin`. This does not establish why the sign-in resolved to that profile, nor prove an authentication defect. A true customer-role session and server-side RBAC remain unverified. Credentials and third-party personal information are intentionally omitted.

## Contract status and conventions

All routes in this document are **proposed**, relative to a proposed `/api/v1` base, including routes whose evidence basis is OBSERVED. OBSERVED identifies the UI requirement, not proof that the reference server implements that route, method, field name or response. The visible Google link is the sole directly observed API destination; no existing API schema was obtained. Optional routes are excluded from baseline until approved. Request/response examples use fictional data and placeholders, never working credentials.

Use JSON except media multipart upload and provider callback/webhook formats. IDs are opaque strings; UI record IDs do not establish a database technology. Times are UTC ISO 8601; report/analytics timezone must be explicit. Money is serialized as decimal strings with currency codes; exact rounding is an open decision. These examples mirror the observed sample arithmetic without establishing a general rounding policy. In particular the analytics example includes a **proposed** returned count of 10 consistent with the observed total/breakdown difference; this is not an independently verified aggregate.

Authentication transport (secure cookie/session or token) is undecided. `Signed-in self` means authenticated identity from session/token; `owner` adds resource ownership. `Admin` adds server-verified role, never a client field. No endpoint accepts a user ID to choose the owner of a self resource. Proposed storefront purchasing permission for admins must be approved separately.

### Shared response and error behavior

Success: `{ "data": <schema>, "meta": <optional paging/counts> }`. Lists use `data: []` and PageMeta even when empty; never imply failure from zero results. Item endpoints return 404 when missing. Recommended statuses: 400 malformed JSON/query; 401 no valid identity; 403 authenticated but disallowed; 404 missing or inaccessible owned record (consistent anti-enumeration policy); 409 duplicate/conflicting state, insufficient stock, version conflict or invalid transition; 413 upload too large; 415 unsupported media; 422 field validation; 429 rate limit; 500 unexpected error without secrets. Reference status codes were not inspected.

```json
{"error":{"code":"VALIDATION_ERROR","message":"Please check the submitted fields.","fields":{"shippingAddress.fullName":["Full name is required"]},"requestId":"req_demo"}}
```

Use bounded `page`/`limit` (proposed default 12 public products, 15 admin orders; maximum 100), deterministic tie-breaking by ID, filtered total counts and reset-to-first-page when filters change. These limits are proposed except the visible initial card/row counts. Public `sort` allowlist maps UI labels to `default`, `newest`, `price`, `-price`, `rating`; only `sort=price` was observed in a URL. Define case/diacritic behavior and whether admin search matches ID, name or email before implementation.

Proposed universal length limits: username/name 1–120; short description 1–500; description ≤20,000; notes/comment ≤5,000; phone ≤32; email ≤254; SKU ≤100; tag ≤50 and ≤30 tags; upload limits configurable (e.g. 10 images × 5 MiB). These are recommendations, not observed validators. Password policy must be selected explicitly (proposed minimum 12 characters with reasonable maximum and no silent truncation); no minimum was verified in the UI. Email is normalized for uniqueness without provider-specific rewriting. Phone and postal rules must support approved delivery countries rather than assuming a single format.

## Endpoint inventory

### Identity

| ID | Method | Proposed path | Purpose | Evidence basis | Permission | Feature IDs |
|---|---|---|---|---|---|---|
| API-01 | POST | `/auth/login` | Create authenticated session | OBSERVED | Public | AUTH-01 |
| API-02 | POST | `/auth/logout` | Revoke current session | OBSERVED | Signed-in self | AUTH-02 |
| API-03 | GET | `/auth/me` | Return authenticated identity | OBSERVED | Signed-in self | AUTH-01; PROF-01 |
| API-04 | POST | `/auth/register` | Create shopper account | OBSERVED | Public | AUTH-03 |
| API-05 | POST | `/auth/password-reset/requests` | Issue recovery challenge | OBSERVED | Public | AUTH-04 |
| API-06 | POST | `/auth/password-reset/verifications` | Verify reset code and obtain restricted proof | INFERRED | Public, valid challenge | INF-01 |
| API-07 | POST | `/auth/password-reset/completions` | Replace password using restricted proof | INFERRED | Valid reset proof | INF-01 |
| API-08 | POST | `/me/password-change/requests` | Issue identity-verification OTP for signed-in password change | OBSERVED | Signed-in self | AUTH-05 |
| API-09 | POST | `/me/password-change/completions` | Complete verified password change | INFERRED | Signed-in self + challenge | AUTH-05; INF-01 |
| API-10 | GET | `/auth/google` | Start Google authorization | OBSERVED | Public initiation; admin gate after callback | AUTH-06 |
| API-11 | GET | `/auth/google/callback` | Finish provider authorization | INFERRED | Provider response; admin role required for dashboard | AUTH-06 |

### Profiles

| ID | Method | Proposed path | Purpose | Evidence basis | Permission | Feature IDs |
|---|---|---|---|---|---|---|
| API-12 | GET | `/me` | Read own profile | OBSERVED | Signed-in self | PROF-01 |
| API-13 | PATCH | `/me` | Update own visible profile fields | OBSERVED | Signed-in self | PROF-01 |
| API-14 | GET | `/me/addresses` | List saved addresses | OBSERVED | Signed-in self | ADDR-01 |
| API-15 | POST | `/me/addresses` | Add saved address | OBSERVED | Signed-in self | ADDR-01 |
| API-16 | PATCH | `/me/addresses/{addressId}` | Edit saved address | RECOMMENDED | Signed-in owner | ADDR-01 |
| API-17 | DELETE | `/me/addresses/{addressId}` | Remove saved address | RECOMMENDED | Signed-in owner | ADDR-01 |

### Catalog

| ID | Method | Proposed path | Purpose | Evidence basis | Permission | Feature IDs |
|---|---|---|---|---|---|---|
| API-18 | GET | `/products` | Query public catalog | OBSERVED | Public | HOME-01; CAT-01–05 |
| API-19 | GET | `/products/{productId}` | Read product detail | OBSERVED | Public | CAT-06 |
| API-20 | GET | `/products/{productId}/related` | Read related product cards | OBSERVED | Public | CAT-06 |
| API-21 | GET | `/categories` | Category values/counts for storefront and form options | OBSERVED | Public | HOME-01; CAT-03; INF-03 |

### Reviews

| ID | Method | Proposed path | Purpose | Evidence basis | Permission | Feature IDs |
|---|---|---|---|---|---|---|
| API-22 | GET | `/products/{productId}/reviews` | List reviews and rating summary | OBSERVED | Public | REV-01 |
| API-23 | POST | `/products/{productId}/reviews` | Publish rating/comment | OBSERVED | Signed-in self | REV-01 |

### Wishlist

| ID | Method | Proposed path | Purpose | Evidence basis | Permission | Feature IDs |
|---|---|---|---|---|---|---|
| API-24 | GET | `/me/wishlist` | Read saved products | OBSERVED | Signed-in self | WISH-01 |
| API-25 | PUT | `/me/wishlist/items/{productId}` | Idempotently save product | OBSERVED | Signed-in self | WISH-01 |
| API-26 | DELETE | `/me/wishlist/items/{productId}` | Remove saved membership | OBSERVED | Signed-in self | WISH-01 |

### Cart

| ID | Method | Proposed path | Purpose | Evidence basis | Permission | Feature IDs |
|---|---|---|---|---|---|---|
| API-27 | GET | `/me/cart` | Read cart and totals | OBSERVED | Signed-in self | CART-02–03 |
| API-28 | POST | `/me/cart/items` | Add/merge product quantity | OBSERVED | Signed-in self | CART-01; WISH-01 |
| API-29 | PATCH | `/me/cart/items/{itemId}` | Set absolute quantity | OBSERVED | Signed-in owner | CART-02 |
| API-30 | DELETE | `/me/cart/items/{itemId}` | Remove one cart line | OBSERVED | Signed-in owner | CART-02 |
| API-31 | POST | `/me/cart/coupon` | Validate/apply coupon and quote | OBSERVED | Signed-in self | CART-03 |
| API-32 | DELETE | `/me/cart/coupon` | Clear applied coupon | RECOMMENDED | Signed-in self | CART-03 |

### Checkout and orders

| ID | Method | Proposed path | Purpose | Evidence basis | Permission | Feature IDs |
|---|---|---|---|---|---|---|
| API-33 | POST | `/checkout/quote` | Validate checkout and calculate authoritative quote | RECOMMENDED | Signed-in self | CHECK-01 |
| API-34 | POST | `/orders` | Create order from own cart | OBSERVED | Signed-in self | CHECK-01 |
| API-35 | GET | `/me/orders` | List owned orders | OBSERVED | Signed-in self | ORD-01 |
| API-36 | GET | `/me/orders/{orderId}` | Read owned order detail | OBSERVED | Signed-in owner | ORD-02 |
| API-37 | POST | `/me/orders/{orderId}/cancellations` | Cancel eligible own order | OBSERVED | Signed-in owner | ORD-02 |

### Admin catalog and media

| ID | Method | Proposed path | Purpose | Evidence basis | Permission | Feature IDs |
|---|---|---|---|---|---|---|
| API-38 | GET | `/admin/products` | Query administrative products | OBSERVED | Admin | APROD-01–02 |
| API-39 | GET | `/admin/products/{productId}` | Read administrative detail | OBSERVED | Admin | APROD-03; APROD-05 |
| API-40 | POST | `/admin/products` | Create product | OBSERVED | Admin | APROD-04 |
| API-41 | PATCH | `/admin/products/{productId}` | Shared full/quick product update | OBSERVED | Admin | APROD-05–06 |
| API-42 | DELETE | `/admin/products/{productId}` | Archive/remove product from sale | OBSERVED | Admin | APROD-01 |
| API-43 | POST | `/admin/media` | Upload gallery media | OBSERVED | Admin | APROD-04–06 |
| API-44 | DELETE | `/admin/media/{mediaId}` | Dispose unreferenced staged media | RECOMMENDED | Admin | APROD-05; REC-01 |

### Admin users

| ID | Method | Proposed path | Purpose | Evidence basis | Permission | Feature IDs |
|---|---|---|---|---|---|---|
| API-45 | GET | `/admin/users` | List/search users with counts | OBSERVED | Admin | AUSER-01 |
| API-46 | POST | `/admin/users` | Provision user | OBSERVED | Admin | AUSER-02 |
| API-47 | PATCH | `/admin/users/{userId}` | Update visible user profile fields | OBSERVED | Admin | AUSER-03 |
| API-48 | PATCH | `/admin/users/{userId}/role` | Set explicit role | OBSERVED | Admin; elevated privilege recommended | AUSER-04 |
| API-49 | DELETE | `/admin/users/{userId}` | Deactivate/remove user | OBSERVED | Admin | AUSER-04 |

### Admin orders

| ID | Method | Proposed path | Purpose | Evidence basis | Permission | Feature IDs |
|---|---|---|---|---|---|---|
| API-50 | GET | `/admin/orders` | Search/filter/page all orders | OBSERVED | Admin | AORD-01 |
| API-51 | GET | `/admin/orders/{orderId}` | Read order drawer detail | OBSERVED | Admin | AORD-02 |
| API-52 | PATCH | `/admin/orders/{orderId}/status` | Set fulfillment status with optional note | OBSERVED | Admin | AORD-02 |

### Admin carts

| ID | Method | Proposed path | Purpose | Evidence basis | Permission | Feature IDs |
|---|---|---|---|---|---|---|
| API-53 | GET | `/admin/carts` | Read active carts | OBSERVED | Admin | ACART-01 |

### Analytics

| ID | Method | Proposed path | Purpose | Evidence basis | Permission | Feature IDs |
|---|---|---|---|---|---|---|
| API-54 | GET | `/admin/analytics/overview` | Dashboard summary and status counts | OBSERVED | Admin | ADM-01 |
| API-55 | GET | `/admin/analytics/best-sellers` | Best-selling product units and revenue | OBSERVED | Admin | ADM-01 |
| API-56 | GET | `/admin/analytics/recent-orders` | Recent order activity | OBSERVED | Admin | ADM-01 |

### Communications

| ID | Method | Proposed path | Purpose | Evidence basis | Permission | Feature IDs |
|---|---|---|---|---|---|---|
| API-57 | POST | `/newsletter/subscriptions` | Subscribe email to updates | INFERRED | Public | NEWS-01 |
| API-58 | POST | `/newsletter/unsubscriptions` | Unsubscribe with restricted token | RECOMMENDED | Valid unsubscribe token | NEWS-01; REC-02 |

### Optional extensions

| ID | Method | Proposed path | Purpose | Evidence basis | Permission | Feature IDs |
|---|---|---|---|---|---|---|
| API-59 | POST | `/admin/categories` | Manage category values | RECOMMENDED | Admin | INF-03 |
| API-60 | POST | `/orders/{orderId}/payment-sessions` | Create online payment session | INFERRED | Signed-in owner | INF-02 |
| API-61 | POST | `/payments/webhooks/{provider}` | Receive payment provider event | RECOMMENDED | Verified provider signature, not user session | INF-02; REC-01 |
| API-62 | GET | `/admin/audit-events` | Inspect administrative audit trail | RECOMMENDED | Admin with audit permission | REC-01 |

## Endpoint contracts

### API-01 — POST `/auth/login`

- Module: Identity; purpose: Create authenticated session.
- Requirement evidence: **OBSERVED**, linked features AUTH-01. Route/contract is proposed.
- Authentication/authorization: Public. Apply shared session and ownership rules.
- Path/query/header parameters: None. All other parameters rejected or ignored only by explicit policy.
- Request body: LoginInput. Named schemas and examples are defined below. None means no body.
- Expected response: 200 Identity; session established. Wrap successful JSON in the shared envelope; use shared error model.
- Validation/business rules: Email syntax; nonempty password; generic invalid-credentials error; rate limit. No role accepted from client.
- Dependencies: Users; sessions.

### API-02 — POST `/auth/logout`

- Module: Identity; purpose: Revoke current session.
- Requirement evidence: **OBSERVED**, linked features AUTH-02. Route/contract is proposed.
- Authentication/authorization: Signed-in self. Apply shared session and ownership rules.
- Path/query/header parameters: None. All other parameters rejected or ignored only by explicit policy.
- Request body: None. Named schemas and examples are defined below. None means no body.
- Expected response: 204 no body; session revoked. Wrap successful JSON in the shared envelope; use shared error model.
- Validation/business rules: Idempotent logout; expire session transport; CSRF if cookie based.
- Dependencies: Sessions.

### API-03 — GET `/auth/me`

- Module: Identity; purpose: Return authenticated identity.
- Requirement evidence: **OBSERVED**, linked features AUTH-01; PROF-01. Route/contract is proposed.
- Authentication/authorization: Signed-in self. Apply shared session and ownership rules.
- Path/query/header parameters: None. All other parameters rejected or ignored only by explicit policy.
- Request body: None. Named schemas and examples are defined below. None means no body.
- Expected response: 200 Identity. Wrap successful JSON in the shared envelope; use shared error model.
- Validation/business rules: Return session subject, not caller-supplied identity; never return secrets.
- Dependencies: Users; sessions.

### API-04 — POST `/auth/register`

- Module: Identity; purpose: Create shopper account.
- Requirement evidence: **OBSERVED**, linked features AUTH-03. Route/contract is proposed.
- Authentication/authorization: Public. Apply shared session and ownership rules.
- Path/query/header parameters: None. All other parameters rejected or ignored only by explicit policy.
- Request body: RegistrationInput. Named schemas and examples are defined below. None means no body.
- Expected response: 201 Identity or registration receipt; auto-login decision open. Wrap successful JSON in the shared envelope; use shared error model.
- Validation/business rules: Trim username; valid normalized unique email; password policy; disallow role/verified flags. Exact length policy proposed below.
- Dependencies: Users; password hashing.

### API-05 — POST `/auth/password-reset/requests`

- Module: Identity; purpose: Issue recovery challenge.
- Requirement evidence: **OBSERVED**, linked features AUTH-04. Route/contract is proposed.
- Authentication/authorization: Public. Apply shared session and ownership rules.
- Path/query/header parameters: None. All other parameters rejected or ignored only by explicit policy.
- Request body: EmailInput. Named schemas and examples are defined below. None means no body.
- Expected response: 202 ChallengeReceipt. Wrap successful JSON in the shared envelope; use shared error model.
- Validation/business rules: Generic response regardless of account; rate/attempt limits; no code returned.
- Dependencies: Users; mail; challenges.

### API-06 — POST `/auth/password-reset/verifications`

- Module: Identity; purpose: Verify reset code and obtain restricted proof.
- Requirement evidence: **INFERRED**, linked features INF-01. Route/contract is proposed.
- Authentication/authorization: Public, valid challenge. Apply shared session and ownership rules.
- Path/query/header parameters: None. All other parameters rejected or ignored only by explicit policy.
- Request body: ChallengeVerification. Named schemas and examples are defined below. None means no body.
- Expected response: 200 ResetProof. Wrap successful JSON in the shared envelope; use shared error model.
- Validation/business rules: Purpose-bound expiring single-use code; bounded attempts; do not issue general login session.
- Dependencies: Challenges.

### API-07 — POST `/auth/password-reset/completions`

- Module: Identity; purpose: Replace password using restricted proof.
- Requirement evidence: **INFERRED**, linked features INF-01. Route/contract is proposed.
- Authentication/authorization: Valid reset proof. Apply shared session and ownership rules.
- Path/query/header parameters: None. All other parameters rejected or ignored only by explicit policy.
- Request body: PasswordCompletion. Named schemas and examples are defined below. None means no body.
- Expected response: 204. Wrap successful JSON in the shared envelope; use shared error model.
- Validation/business rules: Validate password; consume proof atomically; revoke sessions; never log proof/password.
- Dependencies: Users; challenges; sessions.

### API-08 — POST `/me/password-change/requests`

- Module: Identity; purpose: Issue identity-verification OTP for signed-in password change.
- Requirement evidence: **OBSERVED**, linked features AUTH-05. Route/contract is proposed.
- Authentication/authorization: Signed-in self. Apply shared session and ownership rules.
- Path/query/header parameters: None. All other parameters rejected or ignored only by explicit policy.
- Request body: None. Named schemas and examples are defined below. None means no body.
- Expected response: 202 ChallengeReceipt. Wrap successful JSON in the shared envelope; use shared error model.
- Validation/business rules: Use account email server-side; do not trust alternate submitted recipient.
- Dependencies: Users; mail; challenges.

### API-09 — POST `/me/password-change/completions`

- Module: Identity; purpose: Complete verified password change.
- Requirement evidence: **INFERRED**, linked features AUTH-05; INF-01. Route/contract is proposed.
- Authentication/authorization: Signed-in self + challenge. Apply shared session and ownership rules.
- Path/query/header parameters: None. All other parameters rejected or ignored only by explicit policy.
- Request body: PasswordChangeInput. Named schemas and examples are defined below. None means no body.
- Expected response: 204. Wrap successful JSON in the shared envelope; use shared error model.
- Validation/business rules: Code/proof bound to current user and purpose; new-password policy; revoke other sessions.
- Dependencies: Users; challenges; sessions.

### API-10 — GET `/auth/google`

- Module: Identity; purpose: Start Google authorization.
- Requirement evidence: **OBSERVED**, linked features AUTH-06. Route/contract is proposed.
- Authentication/authorization: Public initiation; admin gate after callback. Apply shared session and ownership rules.
- Path/query/header parameters: Optional safe returnTo. All other parameters rejected or ignored only by explicit policy.
- Request body: None. Named schemas and examples are defined below. None means no body.
- Expected response: 302 provider redirect. Wrap successful JSON in the shared envelope; use shared error model.
- Validation/business rules: Allowlisted callback/return target; state and nonce as applicable; do not infer provider configuration.
- Dependencies: Provider adapter; sessions.

### API-11 — GET `/auth/google/callback`

- Module: Identity; purpose: Finish provider authorization.
- Requirement evidence: **INFERRED**, linked features AUTH-06. Route/contract is proposed.
- Authentication/authorization: Provider response; admin role required for dashboard. Apply shared session and ownership rules.
- Path/query/header parameters: Provider code and state. All other parameters rejected or ignored only by explicit policy.
- Request body: None. Named schemas and examples are defined below. None means no body.
- Expected response: 302 allowlisted application target or auth error. Wrap successful JSON in the shared envelope; use shared error model.
- Validation/business rules: Validate provider response/state; link identities safely; reject non-admin dashboard access.
- Dependencies: Users; provider adapter; sessions.

### API-12 — GET `/me`

- Module: Profiles; purpose: Read own profile.
- Requirement evidence: **OBSERVED**, linked features PROF-01. Route/contract is proposed.
- Authentication/authorization: Signed-in self. Apply shared session and ownership rules.
- Path/query/header parameters: None. All other parameters rejected or ignored only by explicit policy.
- Request body: None. Named schemas and examples are defined below. None means no body.
- Expected response: 200 Profile. Wrap successful JSON in the shared envelope; use shared error model.
- Validation/business rules: Session ownership; role/email read-only in ordinary profile.
- Dependencies: Users.

### API-13 — PATCH `/me`

- Module: Profiles; purpose: Update own visible profile fields.
- Requirement evidence: **OBSERVED**, linked features PROF-01. Route/contract is proposed.
- Authentication/authorization: Signed-in self. Apply shared session and ownership rules.
- Path/query/header parameters: None. All other parameters rejected or ignored only by explicit policy.
- Request body: ProfilePatch. Named schemas and examples are defined below. None means no body.
- Expected response: 200 Profile. Wrap successful JSON in the shared envelope; use shared error model.
- Validation/business rules: Allow only username/phone/avatarUrl; no email/role/verified/password; URL and length checks.
- Dependencies: Users.

### API-14 — GET `/me/addresses`

- Module: Profiles; purpose: List saved addresses.
- Requirement evidence: **OBSERVED**, linked features ADDR-01. Route/contract is proposed.
- Authentication/authorization: Signed-in self. Apply shared session and ownership rules.
- Path/query/header parameters: None. All other parameters rejected or ignored only by explicit policy.
- Request body: None. Named schemas and examples are defined below. None means no body.
- Expected response: 200 Address[]. Wrap successful JSON in the shared envelope; use shared error model.
- Validation/business rules: Owner filter mandatory.
- Dependencies: Users; addresses.

### API-15 — POST `/me/addresses`

- Module: Profiles; purpose: Add saved address.
- Requirement evidence: **OBSERVED**, linked features ADDR-01. Route/contract is proposed.
- Authentication/authorization: Signed-in self. Apply shared session and ownership rules.
- Path/query/header parameters: None. All other parameters rejected or ignored only by explicit policy.
- Request body: AddressInput. Named schemas and examples are defined below. None means no body.
- Expected response: 201 Address. Wrap successful JSON in the shared envelope; use shared error model.
- Validation/business rules: Country/city/street proposed required; building/postal optional; exact UI validation not tested. Owner derived from session.
- Dependencies: Users; addresses.

### API-16 — PATCH `/me/addresses/{addressId}`

- Module: Profiles; purpose: Edit saved address.
- Requirement evidence: **RECOMMENDED**, linked features ADDR-01. Route/contract is proposed.
- Authentication/authorization: Signed-in owner. Apply shared session and ownership rules.
- Path/query/header parameters: Path addressId. All other parameters rejected or ignored only by explicit policy.
- Request body: AddressPatch. Named schemas and examples are defined below. None means no body.
- Expected response: 200 Address. Wrap successful JSON in the shared envelope; use shared error model.
- Validation/business rules: Owned ID; at least one permitted field; retain valid address. No observed edit control in empty state.
- Dependencies: Addresses.

### API-17 — DELETE `/me/addresses/{addressId}`

- Module: Profiles; purpose: Remove saved address.
- Requirement evidence: **RECOMMENDED**, linked features ADDR-01. Route/contract is proposed.
- Authentication/authorization: Signed-in owner. Apply shared session and ownership rules.
- Path/query/header parameters: Path addressId. All other parameters rejected or ignored only by explicit policy.
- Request body: None. Named schemas and examples are defined below. None means no body.
- Expected response: 204. Wrap successful JSON in the shared envelope; use shared error model.
- Validation/business rules: Owned address; never alter order snapshots. No observed delete control.
- Dependencies: Addresses; order snapshots.

### API-18 — GET `/products`

- Module: Catalog; purpose: Query public catalog.
- Requirement evidence: **OBSERVED**, linked features HOME-01; CAT-01–05. Route/contract is proposed.
- Authentication/authorization: Public. Apply shared session and ownership rules.
- Path/query/header parameters: search, category, minPrice, maxPrice, sort, page, limit, featured. All other parameters rejected or ignored only by explicit policy.
- Request body: None. Named schemas and examples are defined below. None means no body.
- Expected response: 200 ProductSummary[] + PageMeta. Wrap successful JSON in the shared envelope; use shared error model.
- Validation/business rules: Bounded queries; minPrice ≤ maxPrice; allowlisted sorts; only active products; stable ordering.
- Dependencies: Products; taxonomy; inventory; ratings.

### API-19 — GET `/products/{productId}`

- Module: Catalog; purpose: Read product detail.
- Requirement evidence: **OBSERVED**, linked features CAT-06. Route/contract is proposed.
- Authentication/authorization: Public. Apply shared session and ownership rules.
- Path/query/header parameters: Path productId. All other parameters rejected or ignored only by explicit policy.
- Request body: None. Named schemas and examples are defined below. None means no body.
- Expected response: 200 ProductDetail. Wrap successful JSON in the shared envelope; use shared error model.
- Validation/business rules: Valid opaque ID; public active product or 404; include authoritative effective price and stock state.
- Dependencies: Products; images; inventory; ratings.

### API-20 — GET `/products/{productId}/related`

- Module: Catalog; purpose: Read related product cards.
- Requirement evidence: **OBSERVED**, linked features CAT-06. Route/contract is proposed.
- Authentication/authorization: Public. Apply shared session and ownership rules.
- Path/query/header parameters: Path productId; limit. All other parameters rejected or ignored only by explicit policy.
- Request body: None. Named schemas and examples are defined below. None means no body.
- Expected response: 200 ProductSummary[]. Wrap successful JSON in the shared envelope; use shared error model.
- Validation/business rules: Exclude source; cap result; define relevance policy; active records only.
- Dependencies: Products; taxonomy.

### API-21 — GET `/categories`

- Module: Catalog; purpose: Category values/counts for storefront and form options.
- Requirement evidence: **OBSERVED**, linked features HOME-01; CAT-03; INF-03. Route/contract is proposed.
- Authentication/authorization: Public. Apply shared session and ownership rules.
- Path/query/header parameters: Optional includeCounts. All other parameters rejected or ignored only by explicit policy.
- Request body: None. Named schemas and examples are defined below. None means no body.
- Expected response: 200 Category[]. Wrap successful JSON in the shared envelope; use shared error model.
- Validation/business rules: Stable slug/label; define counts over active products. Six form values may include zero counts.
- Dependencies: Products; taxonomy.

### API-22 — GET `/products/{productId}/reviews`

- Module: Reviews; purpose: List reviews and rating summary.
- Requirement evidence: **OBSERVED**, linked features REV-01. Route/contract is proposed.
- Authentication/authorization: Public. Apply shared session and ownership rules.
- Path/query/header parameters: Path productId; page, limit. All other parameters rejected or ignored only by explicit policy.
- Request body: None. Named schemas and examples are defined below. None means no body.
- Expected response: 200 Review[] + PageMeta + RatingSummary. Wrap successful JSON in the shared envelope; use shared error model.
- Validation/business rules: Product exists; bounded paging; safe reviewer projection.
- Dependencies: Reviews; products; users.

### API-23 — POST `/products/{productId}/reviews`

- Module: Reviews; purpose: Publish rating/comment.
- Requirement evidence: **OBSERVED**, linked features REV-01. Route/contract is proposed.
- Authentication/authorization: Signed-in self. Apply shared session and ownership rules.
- Path/query/header parameters: Path productId. All other parameters rejected or ignored only by explicit policy.
- Request body: ReviewInput. Named schemas and examples are defined below. None means no body.
- Expected response: 201 Review + RatingSummary. Wrap successful JSON in the shared envelope; use shared error model.
- Validation/business rules: Rating integer 1–5; missing rating rejected in UI; comment length/requiredness and purchase eligibility need approval.
- Dependencies: Reviews; products; users.

### API-24 — GET `/me/wishlist`

- Module: Wishlist; purpose: Read saved products.
- Requirement evidence: **OBSERVED**, linked features WISH-01. Route/contract is proposed.
- Authentication/authorization: Signed-in self. Apply shared session and ownership rules.
- Path/query/header parameters: Optional page, limit. All other parameters rejected or ignored only by explicit policy.
- Request body: None. Named schemas and examples are defined below. None means no body.
- Expected response: 200 WishlistItem[] + PageMeta. Wrap successful JSON in the shared envelope; use shared error model.
- Validation/business rules: Owner filter; tolerate unavailable product with explicit state.
- Dependencies: Wishlist items; products.

### API-25 — PUT `/me/wishlist/items/{productId}`

- Module: Wishlist; purpose: Idempotently save product.
- Requirement evidence: **OBSERVED**, linked features WISH-01. Route/contract is proposed.
- Authentication/authorization: Signed-in self. Apply shared session and ownership rules.
- Path/query/header parameters: Path productId. All other parameters rejected or ignored only by explicit policy.
- Request body: None. Named schemas and examples are defined below. None means no body.
- Expected response: 200 WishlistItem. Wrap successful JSON in the shared envelope; use shared error model.
- Validation/business rules: Product exists; unique user/product; allow saved out-of-stock product. Submission untested.
- Dependencies: Users; products; wishlist.

### API-26 — DELETE `/me/wishlist/items/{productId}`

- Module: Wishlist; purpose: Remove saved membership.
- Requirement evidence: **OBSERVED**, linked features WISH-01. Route/contract is proposed.
- Authentication/authorization: Signed-in self. Apply shared session and ownership rules.
- Path/query/header parameters: Path productId. All other parameters rejected or ignored only by explicit policy.
- Request body: None. Named schemas and examples are defined below. None means no body.
- Expected response: 204. Wrap successful JSON in the shared envelope; use shared error model.
- Validation/business rules: Idempotent owned membership removal; no product deletion. Submission untested.
- Dependencies: Wishlist.

### API-27 — GET `/me/cart`

- Module: Cart; purpose: Read cart and totals.
- Requirement evidence: **OBSERVED**, linked features CART-02–03. Route/contract is proposed.
- Authentication/authorization: Signed-in self. Apply shared session and ownership rules.
- Path/query/header parameters: None. All other parameters rejected or ignored only by explicit policy.
- Request body: None. Named schemas and examples are defined below. None means no body.
- Expected response: 200 Cart. Wrap successful JSON in the shared envelope; use shared error model.
- Validation/business rules: Owner from session; canonical totals; unavailable-product state explicit.
- Dependencies: Cart; products; inventory; pricing.

### API-28 — POST `/me/cart/items`

- Module: Cart; purpose: Add/merge product quantity.
- Requirement evidence: **OBSERVED**, linked features CART-01; WISH-01. Route/contract is proposed.
- Authentication/authorization: Signed-in self. Apply shared session and ownership rules.
- Path/query/header parameters: None. All other parameters rejected or ignored only by explicit policy.
- Request body: CartAddInput. Named schemas and examples are defined below. None means no body.
- Expected response: 200 Cart. Wrap successful JSON in the shared envelope; use shared error model.
- Validation/business rules: Positive integer quantity; active purchasable product; bounded by stock; server unit price; atomic merge.
- Dependencies: Cart; inventory; pricing.

### API-29 — PATCH `/me/cart/items/{itemId}`

- Module: Cart; purpose: Set absolute quantity.
- Requirement evidence: **OBSERVED**, linked features CART-02. Route/contract is proposed.
- Authentication/authorization: Signed-in owner. Apply shared session and ownership rules.
- Path/query/header parameters: Path itemId. All other parameters rejected or ignored only by explicit policy.
- Request body: CartQuantityInput. Named schemas and examples are defined below. None means no body.
- Expected response: 200 Cart. Wrap successful JSON in the shared envelope; use shared error model.
- Validation/business rules: Quantity ≥1 integer; owned cart line; recheck stock; optional version check.
- Dependencies: Cart; inventory; pricing.

### API-30 — DELETE `/me/cart/items/{itemId}`

- Module: Cart; purpose: Remove one cart line.
- Requirement evidence: **OBSERVED**, linked features CART-02. Route/contract is proposed.
- Authentication/authorization: Signed-in owner. Apply shared session and ownership rules.
- Path/query/header parameters: Path itemId. All other parameters rejected or ignored only by explicit policy.
- Request body: None. Named schemas and examples are defined below. None means no body.
- Expected response: 200 Cart. Wrap successful JSON in the shared envelope; use shared error model.
- Validation/business rules: Owned line; idempotent result; recalculate totals.
- Dependencies: Cart; pricing.

### API-31 — POST `/me/cart/coupon`

- Module: Cart; purpose: Validate/apply coupon and quote.
- Requirement evidence: **OBSERVED**, linked features CART-03. Route/contract is proposed.
- Authentication/authorization: Signed-in self. Apply shared session and ownership rules.
- Path/query/header parameters: None. All other parameters rejected or ignored only by explicit policy.
- Request body: CouponInput. Named schemas and examples are defined below. None means no body.
- Expected response: 200 Cart. Wrap successful JSON in the shared envelope; use shared error model.
- Validation/business rules: Nonempty code; existing active/date/usage/eligibility checks; invalid code rejected; valid behavior unverified.
- Dependencies: Coupons; cart; pricing.

### API-32 — DELETE `/me/cart/coupon`

- Module: Cart; purpose: Clear applied coupon.
- Requirement evidence: **RECOMMENDED**, linked features CART-03. Route/contract is proposed.
- Authentication/authorization: Signed-in self. Apply shared session and ownership rules.
- Path/query/header parameters: None. All other parameters rejected or ignored only by explicit policy.
- Request body: None. Named schemas and examples are defined below. None means no body.
- Expected response: 200 Cart. Wrap successful JSON in the shared envelope; use shared error model.
- Validation/business rules: Idempotent; recalculate pricing. No successful coupon removal UI inspected.
- Dependencies: Cart; pricing.

### API-33 — POST `/checkout/quote`

- Module: Checkout and orders; purpose: Validate checkout and calculate authoritative quote.
- Requirement evidence: **RECOMMENDED**, linked features CHECK-01. Route/contract is proposed.
- Authentication/authorization: Signed-in self. Apply shared session and ownership rules.
- Path/query/header parameters: None. All other parameters rejected or ignored only by explicit policy.
- Request body: CheckoutInput. Named schemas and examples are defined below. None means no body.
- Expected response: 200 CheckoutQuote. Wrap successful JSON in the shared envelope; use shared error model.
- Validation/business rules: Current prices/stock; valid address; cash only baseline; no order side effect. Separate quote endpoint is optional architecture.
- Dependencies: Cart; inventory; pricing; shipping.

### API-34 — POST `/orders`

- Module: Checkout and orders; purpose: Create order from own cart.
- Requirement evidence: **OBSERVED**, linked features CHECK-01. Route/contract is proposed.
- Authentication/authorization: Signed-in self. Apply shared session and ownership rules.
- Path/query/header parameters: Header Idempotency-Key recommended. All other parameters rejected or ignored only by explicit policy.
- Request body: CheckoutInput. Named schemas and examples are defined below. None means no body.
- Expected response: 201 OrderDetail; repeated same key returns same result. Wrap successful JSON in the shared envelope; use shared error model.
- Validation/business rules: Nonempty cart; required shipping fields; validated stock/coupon; compute totals server-side; atomic stock/order/cart handling. Submission unverified.
- Dependencies: Cart; inventory; coupons; order snapshots.

### API-35 — GET `/me/orders`

- Module: Checkout and orders; purpose: List owned orders.
- Requirement evidence: **OBSERVED**, linked features ORD-01. Route/contract is proposed.
- Authentication/authorization: Signed-in self. Apply shared session and ownership rules.
- Path/query/header parameters: page, limit. All other parameters rejected or ignored only by explicit policy.
- Request body: None. Named schemas and examples are defined below. None means no body.
- Expected response: 200 OrderSummary[] + PageMeta. Wrap successful JSON in the shared envelope; use shared error model.
- Validation/business rules: Owner filter; stable date/ID ordering; bounded paging.
- Dependencies: Orders.

### API-36 — GET `/me/orders/{orderId}`

- Module: Checkout and orders; purpose: Read owned order detail.
- Requirement evidence: **OBSERVED**, linked features ORD-02. Route/contract is proposed.
- Authentication/authorization: Signed-in owner. Apply shared session and ownership rules.
- Path/query/header parameters: Path orderId. All other parameters rejected or ignored only by explicit policy.
- Request body: None. Named schemas and examples are defined below. None means no body.
- Expected response: 200 OrderDetail. Wrap successful JSON in the shared envelope; use shared error model.
- Validation/business rules: Ownership first; historical snapshot preserved even if product removed.
- Dependencies: Orders; order lines; payment record.

### API-37 — POST `/me/orders/{orderId}/cancellations`

- Module: Checkout and orders; purpose: Cancel eligible own order.
- Requirement evidence: **OBSERVED**, linked features ORD-02. Route/contract is proposed.
- Authentication/authorization: Signed-in owner. Apply shared session and ownership rules.
- Path/query/header parameters: Path orderId; optional Idempotency-Key. All other parameters rejected or ignored only by explicit policy.
- Request body: Optional CancellationInput. Named schemas and examples are defined below. None means no body.
- Expected response: 200 OrderDetail. Wrap successful JSON in the shared envelope; use shared error model.
- Validation/business rules: Transition policy; exactly-once inventory effect; prevent cancellation after disallowed stage. UI shows control on confirmed order only inspected.
- Dependencies: Orders; inventory; payments.

### API-38 — GET `/admin/products`

- Module: Admin catalog and media; purpose: Query administrative products.
- Requirement evidence: **OBSERVED**, linked features APROD-01–02. Route/contract is proposed.
- Authentication/authorization: Admin. Apply shared session and ownership rules.
- Path/query/header parameters: search, category, subcategory, page, limit; optional active/featured/stock filters recommended. All other parameters rejected or ignored only by explicit policy.
- Request body: None. Named schemas and examples are defined below. None means no body.
- Expected response: 200 AdminProduct[] + PageMeta + ProductCounts. Wrap successful JSON in the shared envelope; use shared error model.
- Validation/business rules: Admin gate; filtered/page totals distinguished; no unsupported filters assumed implemented.
- Dependencies: Products; taxonomy; inventory.

### API-39 — GET `/admin/products/{productId}`

- Module: Admin catalog and media; purpose: Read administrative detail.
- Requirement evidence: **OBSERVED**, linked features APROD-03; APROD-05. Route/contract is proposed.
- Authentication/authorization: Admin. Apply shared session and ownership rules.
- Path/query/header parameters: Path productId. All other parameters rejected or ignored only by explicit policy.
- Request body: None. Named schemas and examples are defined below. None means no body.
- Expected response: 200 AdminProduct. Wrap successful JSON in the shared envelope; use shared error model.
- Validation/business rules: Include inactive records for admin; 404 if absent.
- Dependencies: Products; media; inventory.

### API-40 — POST `/admin/products`

- Module: Admin catalog and media; purpose: Create product.
- Requirement evidence: **OBSERVED**, linked features APROD-04. Route/contract is proposed.
- Authentication/authorization: Admin. Apply shared session and ownership rules.
- Path/query/header parameters: None. All other parameters rejected or ignored only by explicit policy.
- Request body: ProductInput. Named schemas and examples are defined below. None means no body.
- Expected response: 201 AdminProduct. Wrap successful JSON in the shared envelope; use shared error model.
- Validation/business rules: Name required observed; short/full description required labels in Quick Edit; proposed numeric/SKU/media/category rules below.
- Dependencies: Products; media; inventory; taxonomy.

### API-41 — PATCH `/admin/products/{productId}`

- Module: Admin catalog and media; purpose: Shared full/quick product update.
- Requirement evidence: **OBSERVED**, linked features APROD-05–06. Route/contract is proposed.
- Authentication/authorization: Admin. Apply shared session and ownership rules.
- Path/query/header parameters: Path productId; If-Match/version recommended. All other parameters rejected or ignored only by explicit policy.
- Request body: ProductPatch. Named schemas and examples are defined below. None means no body.
- Expected response: 200 AdminProduct. Wrap successful JSON in the shared envelope; use shared error model.
- Validation/business rules: Same rules as create for changed fields; explicit retained image IDs; stock update coordinated; prevent lost update.
- Dependencies: Products; media; inventory.

### API-42 — DELETE `/admin/products/{productId}`

- Module: Admin catalog and media; purpose: Archive/remove product from sale.
- Requirement evidence: **OBSERVED**, linked features APROD-01. Route/contract is proposed.
- Authentication/authorization: Admin. Apply shared session and ownership rules.
- Path/query/header parameters: Path productId. All other parameters rejected or ignored only by explicit policy.
- Request body: None. Named schemas and examples are defined below. None means no body.
- Expected response: 204. Wrap successful JSON in the shared envelope; use shared error model.
- Validation/business rules: Delete control observed, deletion semantics unknown. Recommend archival retaining order snapshots; reject unsafe hard-delete.
- Dependencies: Products; cart; wishlist; orders.

### API-43 — POST `/admin/media`

- Module: Admin catalog and media; purpose: Upload gallery media.
- Requirement evidence: **OBSERVED**, linked features APROD-04–06. Route/contract is proposed.
- Authentication/authorization: Admin. Apply shared session and ownership rules.
- Path/query/header parameters: multipart/form-data. All other parameters rejected or ignored only by explicit policy.
- Request body: One or more files. Named schemas and examples are defined below. None means no body.
- Expected response: 201 MediaAsset[]. Wrap successful JSON in the shared envelope; use shared error model.
- Validation/business rules: Actual MIME PNG/JPEG/WEBP; configurable size/count limits; authorization and safe keys. Upload control observed, transfer untested.
- Dependencies: Media storage; product association.

### API-44 — DELETE `/admin/media/{mediaId}`

- Module: Admin catalog and media; purpose: Dispose unreferenced staged media.
- Requirement evidence: **RECOMMENDED**, linked features APROD-05; REC-01. Route/contract is proposed.
- Authentication/authorization: Admin. Apply shared session and ownership rules.
- Path/query/header parameters: Path mediaId. All other parameters rejected or ignored only by explicit policy.
- Request body: None. Named schemas and examples are defined below. None means no body.
- Expected response: 204. Wrap successful JSON in the shared envelope; use shared error model.
- Validation/business rules: Delete only unreferenced authorized assets after commit; grace period recommended. Image removal can instead occur in product patch.
- Dependencies: Media; products.

### API-45 — GET `/admin/users`

- Module: Admin users; purpose: List/search users with counts.
- Requirement evidence: **OBSERVED**, linked features AUSER-01. Route/contract is proposed.
- Authentication/authorization: Admin. Apply shared session and ownership rules.
- Path/query/header parameters: search, page, limit. All other parameters rejected or ignored only by explicit policy.
- Request body: None. Named schemas and examples are defined below. None means no body.
- Expected response: 200 AdminUser[] + PageMeta + UserCounts. Wrap successful JSON in the shared envelope; use shared error model.
- Validation/business rules: No secrets; bounded query; counts documented as global or filtered.
- Dependencies: Users.

### API-46 — POST `/admin/users`

- Module: Admin users; purpose: Provision user.
- Requirement evidence: **OBSERVED**, linked features AUSER-02. Route/contract is proposed.
- Authentication/authorization: Admin. Apply shared session and ownership rules.
- Path/query/header parameters: None. All other parameters rejected or ignored only by explicit policy.
- Request body: AdminUserInput. Named schemas and examples are defined below. None means no body.
- Expected response: 201 AdminUser. Wrap successful JSON in the shared envelope; use shared error model.
- Validation/business rules: Username/email/password required labels observed; phone optional; safe role default requires approval; do not accept arbitrary role.
- Dependencies: Users; identity.

### API-47 — PATCH `/admin/users/{userId}`

- Module: Admin users; purpose: Update visible user profile fields.
- Requirement evidence: **OBSERVED**, linked features AUSER-03. Route/contract is proposed.
- Authentication/authorization: Admin. Apply shared session and ownership rules.
- Path/query/header parameters: Path userId. All other parameters rejected or ignored only by explicit policy.
- Request body: ProfilePatch. Named schemas and examples are defined below. None means no body.
- Expected response: 200 AdminUser. Wrap successful JSON in the shared envelope; use shared error model.
- Validation/business rules: Username/phone/avatar only; separate role operation; no password/hash leakage.
- Dependencies: Users.

### API-48 — PATCH `/admin/users/{userId}/role`

- Module: Admin users; purpose: Set explicit role.
- Requirement evidence: **OBSERVED**, linked features AUSER-04. Route/contract is proposed.
- Authentication/authorization: Admin; elevated privilege recommended. Apply shared session and ownership rules.
- Path/query/header parameters: Path userId. All other parameters rejected or ignored only by explicit policy.
- Request body: RoleInput. Named schemas and examples are defined below. None means no body.
- Expected response: 200 AdminUser. Wrap successful JSON in the shared envelope; use shared error model.
- Validation/business rules: Enum admin/customer; protect final admin/self-demotion recommended; invalidate cached privileges; audit. UI Toggle role observed, not clicked.
- Dependencies: Users; sessions; audit.

### API-49 — DELETE `/admin/users/{userId}`

- Module: Admin users; purpose: Deactivate/remove user.
- Requirement evidence: **OBSERVED**, linked features AUSER-04. Route/contract is proposed.
- Authentication/authorization: Admin. Apply shared session and ownership rules.
- Path/query/header parameters: Path userId. All other parameters rejected or ignored only by explicit policy.
- Request body: None. Named schemas and examples are defined below. None means no body.
- Expected response: 204. Wrap successful JSON in the shared envelope; use shared error model.
- Validation/business rules: Delete control observed; retention/recovery unspecified; prevent lost order history and protected-admin deletion; recommend deactivate.
- Dependencies: Users; sessions; orders.

### API-50 — GET `/admin/orders`

- Module: Admin orders; purpose: Search/filter/page all orders.
- Requirement evidence: **OBSERVED**, linked features AORD-01. Route/contract is proposed.
- Authentication/authorization: Admin. Apply shared session and ownership rules.
- Path/query/header parameters: search, status, paymentStatus, paymentMethod, page, limit. All other parameters rejected or ignored only by explicit policy.
- Request body: None. Named schemas and examples are defined below. None means no body.
- Expected response: 200 OrderSummary[] + PageMeta. Wrap successful JSON in the shared envelope; use shared error model.
- Validation/business rules: Allowlist observed enums; search ID/customer policy proposed; correct filtered count and reset page on changed query.
- Dependencies: Orders; users; payments.

### API-51 — GET `/admin/orders/{orderId}`

- Module: Admin orders; purpose: Read order drawer detail.
- Requirement evidence: **OBSERVED**, linked features AORD-02. Route/contract is proposed.
- Authentication/authorization: Admin. Apply shared session and ownership rules.
- Path/query/header parameters: Path orderId. All other parameters rejected or ignored only by explicit policy.
- Request body: None. Named schemas and examples are defined below. None means no body.
- Expected response: 200 OrderDetail with customer projection. Wrap successful JSON in the shared envelope; use shared error model.
- Validation/business rules: Snapshot fallback when customer/product absent; no irrelevant sensitive fields.
- Dependencies: Orders; payments; users.

### API-52 — PATCH `/admin/orders/{orderId}/status`

- Module: Admin orders; purpose: Set fulfillment status with optional note.
- Requirement evidence: **OBSERVED**, linked features AORD-02. Route/contract is proposed.
- Authentication/authorization: Admin. Apply shared session and ownership rules.
- Path/query/header parameters: Path orderId; version/If-Match recommended. All other parameters rejected or ignored only by explicit policy.
- Request body: OrderStatusInput. Named schemas and examples are defined below. None means no body.
- Expected response: 200 OrderDetail. Wrap successful JSON in the shared envelope; use shared error model.
- Validation/business rules: Enforce approved transition graph; immutable audit entry; idempotent inventory effect; no arbitrary payment-state coupling. Save untested.
- Dependencies: Orders; inventory; audit.

### API-53 — GET `/admin/carts`

- Module: Admin carts; purpose: Read active carts.
- Requirement evidence: **OBSERVED**, linked features ACART-01. Route/contract is proposed.
- Authentication/authorization: Admin. Apply shared session and ownership rules.
- Path/query/header parameters: page, limit. All other parameters rejected or ignored only by explicit policy.
- Request body: None. Named schemas and examples are defined below. None means no body.
- Expected response: 200 AdminCart[] + PageMeta. Wrap successful JSON in the shared envelope; use shared error model.
- Validation/business rules: Scope active defined; safe user projection. Only empty result observed; populated schema inferred.
- Dependencies: Cart; users; products.

### API-54 — GET `/admin/analytics/overview`

- Module: Analytics; purpose: Dashboard summary and status counts.
- Requirement evidence: **OBSERVED**, linked features ADM-01. Route/contract is proposed.
- Authentication/authorization: Admin. Apply shared session and ownership rules.
- Path/query/header parameters: Optional from/to/timezone recommended. All other parameters rejected or ignored only by explicit policy.
- Request body: None. Named schemas and examples are defined below. None means no body.
- Expected response: 200 AnalyticsOverview. Wrap successful JSON in the shared envelope; use shared error model.
- Validation/business rules: Define date boundaries, currency, gross/recognized revenue and returned/cancelled treatment.
- Dependencies: Orders; users; payments.

### API-55 — GET `/admin/analytics/best-sellers`

- Module: Analytics; purpose: Best-selling product units and revenue.
- Requirement evidence: **OBSERVED**, linked features ADM-01. Route/contract is proposed.
- Authentication/authorization: Admin. Apply shared session and ownership rules.
- Path/query/header parameters: limit; optional from/to. All other parameters rejected or ignored only by explicit policy.
- Request body: None. Named schemas and examples are defined below. None means no body.
- Expected response: 200 BestSeller[]. Wrap successful JSON in the shared envelope; use shared error model.
- Validation/business rules: Bounded results; state/payment inclusion and deleted-product fallback defined.
- Dependencies: Order lines; products.

### API-56 — GET `/admin/analytics/recent-orders`

- Module: Analytics; purpose: Recent order activity.
- Requirement evidence: **OBSERVED**, linked features ADM-01. Route/contract is proposed.
- Authentication/authorization: Admin. Apply shared session and ownership rules.
- Path/query/header parameters: limit (default 5 proposed). All other parameters rejected or ignored only by explicit policy.
- Request body: None. Named schemas and examples are defined below. None means no body.
- Expected response: 200 RecentOrder[]. Wrap successful JSON in the shared envelope; use shared error model.
- Validation/business rules: Stable date/ID sort; label missing customer without losing order snapshot.
- Dependencies: Orders; users; order lines.

### API-57 — POST `/newsletter/subscriptions`

- Module: Communications; purpose: Subscribe email to updates.
- Requirement evidence: **INFERRED**, linked features NEWS-01. Route/contract is proposed.
- Authentication/authorization: Public. Apply shared session and ownership rules.
- Path/query/header parameters: None. All other parameters rejected or ignored only by explicit policy.
- Request body: EmailInput. Named schemas and examples are defined below. None means no body.
- Expected response: 202 generic subscription receipt. Wrap successful JSON in the shared envelope; use shared error model.
- Validation/business rules: Email format; duplicate-safe; consent policy; rate limit. UI submission effect unverified.
- Dependencies: Subscription records; mail.

### API-58 — POST `/newsletter/unsubscriptions`

- Module: Communications; purpose: Unsubscribe with restricted token.
- Requirement evidence: **RECOMMENDED**, linked features NEWS-01; REC-02. Route/contract is proposed.
- Authentication/authorization: Valid unsubscribe token. Apply shared session and ownership rules.
- Path/query/header parameters: None. All other parameters rejected or ignored only by explicit policy.
- Request body: UnsubscribeInput. Named schemas and examples are defined below. None means no body.
- Expected response: 204. Wrap successful JSON in the shared envelope; use shared error model.
- Validation/business rules: Purpose-bound signed/opaque token; idempotent; do not require account login.
- Dependencies: Subscriptions.

### API-59 — POST `/admin/categories`

- Module: Optional extensions; purpose: Manage category values.
- Requirement evidence: **RECOMMENDED**, linked features INF-03. Route/contract is proposed.
- Authentication/authorization: Admin. Apply shared session and ownership rules.
- Path/query/header parameters: None. All other parameters rejected or ignored only by explicit policy.
- Request body: CategoryInput. Named schemas and examples are defined below. None means no body.
- Expected response: 201 Category. Wrap successful JSON in the shared envelope; use shared error model.
- Validation/business rules: Unique slug/label; no category CRUD UI discovered. Do not implement without scope approval.
- Dependencies: Taxonomy.

### API-60 — POST `/orders/{orderId}/payment-sessions`

- Module: Optional extensions; purpose: Create online payment session.
- Requirement evidence: **INFERRED**, linked features INF-02. Route/contract is proposed.
- Authentication/authorization: Signed-in owner. Apply shared session and ownership rules.
- Path/query/header parameters: Path orderId; idempotency header. All other parameters rejected or ignored only by explicit policy.
- Request body: PaymentSessionInput. Named schemas and examples are defined below. None means no body.
- Expected response: 201 PaymentSession. Wrap successful JSON in the shared envelope; use shared error model.
- Validation/business rules: Only approved provider; unpaid eligible own order; server amounts; customer online-payment UI not observed.
- Dependencies: Orders; payment provider.

### API-61 — POST `/payments/webhooks/{provider}`

- Module: Optional extensions; purpose: Receive payment provider event.
- Requirement evidence: **RECOMMENDED**, linked features INF-02; REC-01. Route/contract is proposed.
- Authentication/authorization: Verified provider signature, not user session. Apply shared session and ownership rules.
- Path/query/header parameters: Path provider; signature headers. All other parameters rejected or ignored only by explicit policy.
- Request body: Raw provider event. Named schemas and examples are defined below. None means no body.
- Expected response: 200 acknowledgement. Wrap successful JSON in the shared envelope; use shared error model.
- Validation/business rules: Verify raw-body signature; deduplicate event; compare amount/currency/order; never trust browser success.
- Dependencies: Payments; provider events; orders.

### API-62 — GET `/admin/audit-events`

- Module: Optional extensions; purpose: Inspect administrative audit trail.
- Requirement evidence: **RECOMMENDED**, linked features REC-01. Route/contract is proposed.
- Authentication/authorization: Admin with audit permission. Apply shared session and ownership rules.
- Path/query/header parameters: actorId, action, targetId, page, limit. All other parameters rejected or ignored only by explicit policy.
- Request body: None. Named schemas and examples are defined below. None means no body.
- Expected response: 200 AuditEvent[] + PageMeta. Wrap successful JSON in the shared envelope; use shared error model.
- Validation/business rules: Bounded and permission-filtered; redact sensitive fields. No audit UI observed.
- Dependencies: Audit records.

## Request and response schemas with examples

Each named object below is the proposed schema/example referenced by the endpoint contracts. Field types follow the JSON value; nullable fields accept `null`; IDs/timestamps/URLs/decimal amounts remain strings. Object-valued references written as prose in WishlistItem are expanded using the named ProductSummary schema, not returned as literal strings. Required request keys are all shown keys unless the rules below mark them optional. PATCH objects are examples of subsets, not a requirement to submit every shown field. Read responses can include extra documented metadata, but never secrets.

Optional input fields: ProfilePatch fields are individually optional; AddressInput building/postalCode; CheckoutInput postalCode/notes; ProductInput discountPrice/subcategory/brand/tags/featured/active, with defaults decided explicitly; AdminUserInput phone; cancellation reason; OrderStatusInput note; PATCH version only when concurrency mode is selected. Checkout address keys fullName, phone, country, city, address and paymentMethod are required. Saved address street/building are not interchangeable with checkout address: the adapter must construct a human-readable snapshot. Review comment requiredness remains open. A separate quoteId may be added to CheckoutInput if quote binding is adopted.

### LoginInput

```json
{
  "email": "test-user@example.invalid",
  "password": "<secret supplied securely>"
}
```

### Identity

```json
{
  "id": "u_demo",
  "username": "Demo",
  "role": "customer",
  "emailVerified": false
}
```

### RegistrationInput

```json
{
  "username": "Demo",
  "email": "demo@example.invalid",
  "password": "<new secret>"
}
```

### EmailInput

```json
{
  "email": "demo@example.invalid"
}
```

### ChallengeReceipt

```json
{
  "challengeId": "ch_opaque",
  "message": "If eligible, a code will be sent."
}
```

### ChallengeVerification

```json
{
  "challengeId": "ch_opaque",
  "code": "<one-time code>"
}
```

### ResetProof

```json
{
  "resetProof": "<restricted single-use secret>"
}
```

### PasswordCompletion

```json
{
  "resetProof": "<restricted secret>",
  "newPassword": "<new secret>"
}
```

### PasswordChangeInput

```json
{
  "challengeId": "ch_opaque",
  "code": "<one-time code>",
  "newPassword": "<new secret>"
}
```

### Profile

```json
{
  "id": "u_demo",
  "username": "Demo",
  "email": "demo@example.invalid",
  "role": "customer",
  "phone": null,
  "avatarUrl": null
}
```

### ProfilePatch

```json
{
  "username": "Demo Updated",
  "phone": "+201000000000",
  "avatarUrl": "https://example.invalid/avatar.webp"
}
```

### AddressInput

```json
{
  "country": "Egypt",
  "city": "Example City",
  "street": "Example street",
  "building": "2",
  "postalCode": "12345"
}
```

### AddressPatch

```json
{
  "city": "Updated City"
}
```

### Address

```json
{
  "id": "a_demo",
  "country": "Egypt",
  "city": "Example City",
  "street": "Example street",
  "building": "2",
  "postalCode": "12345"
}
```

### ProductSummary

```json
{
  "id": "p_demo",
  "name": "Sample product",
  "category": {
    "id": "cat_demo",
    "slug": "electronics",
    "label": "Electronics"
  },
  "imageUrl": "https://example.invalid/product.webp",
  "price": {
    "regular": "189.99",
    "sale": "169.99",
    "effective": "169.99",
    "currency": "EGP"
  },
  "stock": 2,
  "inStock": true,
  "ratingAverage": 0,
  "reviewCount": 0
}
```

### ProductDetail

```json
{
  "id": "p_demo",
  "name": "Sample product",
  "shortDescription": "Sample highlight",
  "description": "Sample description",
  "brand": "Sample",
  "subcategory": "accessories",
  "tags": [
    "sample"
  ],
  "images": [
    {
      "id": "img_demo",
      "url": "https://example.invalid/product.webp",
      "position": 0
    }
  ],
  "price": {
    "regular": "189.99",
    "sale": "169.99",
    "effective": "169.99",
    "currency": "EGP"
  },
  "stock": 2,
  "ratingAverage": 0,
  "reviewCount": 0
}
```

### Category

```json
{
  "id": "cat_demo",
  "slug": "electronics",
  "label": "Electronics",
  "productCount": 19
}
```

### ReviewInput

```json
{
  "rating": 5,
  "comment": "Sample review text."
}
```

### Review

```json
{
  "id": "r_demo",
  "productId": "p_demo",
  "author": {
    "id": "u_demo",
    "username": "Demo"
  },
  "rating": 5,
  "comment": "Sample review text.",
  "createdAt": "2026-10-24T09:00:00Z"
}
```

### RatingSummary

```json
{
  "average": 5,
  "count": 1
}
```

### WishlistItem

```json
{
  "productId": "p_demo",
  "addedAt": "2026-10-24T09:00:00Z",
  "product": "ProductSummary object"
}
```

### CartAddInput

```json
{
  "productId": "p_demo",
  "quantity": 1
}
```

### CartQuantityInput

```json
{
  "quantity": 2
}
```

### CouponInput

```json
{
  "code": "EXAMPLE"
}
```

### Cart

```json
{
  "id": "cart_demo",
  "version": 3,
  "items": [
    {
      "id": "ci_demo",
      "productId": "p_demo",
      "name": "Sample product",
      "quantity": 2,
      "unitPrice": "349.99",
      "lineTotal": "699.98"
    }
  ],
  "coupon": null,
  "totals": {
    "subtotal": "699.98",
    "discount": "0.00",
    "shipping": "50.00",
    "tax": "98.00",
    "total": "847.98",
    "currency": "EGP"
  }
}
```

### CheckoutInput

```json
{
  "shippingAddress": {
    "fullName": "Demo Buyer",
    "phone": "+201000000000",
    "country": "Egypt",
    "city": "Example City",
    "address": "Example street, building 2",
    "postalCode": "12345"
  },
  "paymentMethod": "cash",
  "notes": "Optional delivery note"
}
```

### CheckoutQuote

```json
{
  "quoteId": "q_demo",
  "cartVersion": 3,
  "expiresAt": "2026-10-24T09:10:00Z",
  "totals": {
    "subtotal": "699.98",
    "shipping": "50.00",
    "tax": "98.00",
    "discount": "0.00",
    "total": "847.98",
    "currency": "EGP"
  },
  "warnings": []
}
```

### OrderSummary

```json
{
  "id": "o_demo",
  "reference": "DEMO0001",
  "status": "confirmed",
  "paymentStatus": "pending",
  "paymentMethod": "cash",
  "total": "847.98",
  "currency": "EGP",
  "itemCount": 1,
  "createdAt": "2026-10-24T09:00:00Z"
}
```

### OrderDetail

```json
{
  "id": "o_demo",
  "reference": "DEMO0001",
  "status": "confirmed",
  "paymentStatus": "pending",
  "paymentMethod": "cash",
  "items": [
    {
      "productId": "p_demo",
      "name": "Sample product",
      "sku": "SKU-DEMO",
      "quantity": 2,
      "unitPrice": "349.99",
      "lineTotal": "699.98"
    }
  ],
  "shippingAddress": {
    "fullName": "Demo Buyer",
    "phone": "+201000000000",
    "country": "Egypt",
    "city": "Example City",
    "address": "Example street, building 2",
    "postalCode": "12345"
  },
  "totals": {
    "subtotal": "699.98",
    "discount": "0.00",
    "shipping": "50.00",
    "tax": "98.00",
    "total": "847.98",
    "currency": "EGP"
  },
  "allowedActions": [
    "cancel"
  ],
  "createdAt": "2026-10-24T09:00:00Z"
}
```

### CancellationInput

```json
{
  "reason": "Optional reason"
}
```

### ProductInput

```json
{
  "name": "Sample product",
  "shortDescription": "Sample highlight",
  "description": "Sample description",
  "price": "189.99",
  "discountPrice": "169.99",
  "currency": "EGP",
  "stock": 2,
  "sku": "SKU-DEMO",
  "categoryId": "cat_demo",
  "subcategory": "accessories",
  "brand": "Sample",
  "tags": [
    "sample"
  ],
  "imageIds": [
    "img_demo"
  ],
  "featured": false,
  "active": true
}
```

### ProductPatch

```json
{
  "price": "189.99",
  "discountPrice": "169.99",
  "stock": 2,
  "imageIds": [
    "img_demo"
  ],
  "featured": false,
  "active": true
}
```

### AdminProduct

```json
{
  "id": "p_demo",
  "name": "Sample product",
  "price": "189.99",
  "discountPrice": "169.99",
  "effectivePrice": "169.99",
  "currency": "EGP",
  "stock": 2,
  "sku": "SKU-DEMO",
  "categoryId": "cat_demo",
  "subcategory": "accessories",
  "brand": "Sample",
  "tags": [
    "sample"
  ],
  "images": [
    {
      "id": "img_demo",
      "position": 0,
      "url": "https://example.invalid/product.webp"
    }
  ],
  "featured": false,
  "active": true,
  "version": 1
}
```

### MediaAsset

```json
{
  "id": "img_demo",
  "url": "https://example.invalid/product.webp",
  "mimeType": "image/webp",
  "sizeBytes": 12000,
  "status": "staged"
}
```

### AdminUserInput

```json
{
  "username": "Demo",
  "email": "demo@example.invalid",
  "password": "<new secret>",
  "phone": "+201000000000"
}
```

### AdminUser

```json
{
  "id": "u_demo",
  "username": "Demo",
  "email": "demo@example.invalid",
  "role": "customer",
  "emailVerified": false,
  "phone": null,
  "avatarUrl": null
}
```

### RoleInput

```json
{
  "role": "customer"
}
```

### OrderStatusInput

```json
{
  "status": "processing",
  "note": "Optional internal note",
  "version": 1
}
```

### AdminCart

```json
{
  "id": "cart_demo",
  "user": {
    "id": "u_demo",
    "username": "Demo"
  },
  "items": [
    {
      "productId": "p_demo",
      "quantity": 1
    }
  ],
  "updatedAt": "2026-10-24T09:00:00Z"
}
```

### AnalyticsOverview

```json
{
  "currency": "EGP",
  "totalOrders": 366,
  "pendingOrders": 11,
  "customerCount": 4,
  "grossRevenue": "385668.73",
  "monthRevenue": "601.56",
  "orderStatusCounts": {
    "pending": 11,
    "confirmed": 25,
    "processing": 24,
    "shipped": 45,
    "delivered": 108,
    "cancelled": 143,
    "returned": 10
  }
}
```

### BestSeller

```json
{
  "productId": "p_demo",
  "name": "Sample product",
  "unitsSold": 51,
  "revenue": "4029.00",
  "currency": "EGP"
}
```

### RecentOrder

```json
{
  "orderId": "o_demo",
  "customerLabel": "Demo",
  "firstProductName": "Sample product",
  "status": "confirmed",
  "total": "847.98",
  "currency": "EGP",
  "createdAt": "2026-10-24T09:00:00Z"
}
```

### PageMeta

```json
{
  "page": 1,
  "limit": 15,
  "total": 366,
  "totalPages": 25,
  "hasMore": true
}
```

### ProductCounts

```json
{
  "total": 20,
  "featured": 3,
  "inStock": 14,
  "outOfStock": 6,
  "scope": "filtered-all-pages"
}
```

### UserCounts

```json
{
  "total": 8,
  "admins": 4,
  "customers": 4,
  "verified": 1,
  "scope": "all-users"
}
```

### UnsubscribeInput

```json
{
  "token": "<restricted unsubscribe token>"
}
```

### CategoryInput

```json
{
  "slug": "electronics",
  "label": "Electronics"
}
```

### PaymentSessionInput

```json
{
  "provider": "stripe"
}
```

### PaymentSession

```json
{
  "id": "pay_demo",
  "redirectUrl": "https://example.invalid/provider-session"
}
```

### AuditEvent

```json
{
  "id": "audit_demo",
  "actorId": "u_admin",
  "action": "order.status_changed",
  "targetType": "order",
  "targetId": "o_demo",
  "createdAt": "2026-10-24T09:00:00Z"
}
```

## Cross-module business contracts

### Catalog and pricing

Proposed `discountPrice` means a final sale price, not a discount amount. This fits normal catalog samples (189.99→169.99) but conflicts with at least one record (52 with Discount Price 85). Reject negative amounts, sale above regular, and nonfinite/overflow values after policy approval; do not infer data migrations. Expose `effectivePrice` consistently to catalog/cart/quote/order. Admin labels such as “−$379.95 off” are not reliable evidence of discount semantics. Inventory stock is a nonnegative integer and must be atomically checked when committing an order.

Category lookup is baseline; category mutation is optional. Free-text subcategory/brand need not be separate CRUD modules. Tags have set semantics with deterministic display order. Public active filtering and recommendations excluding inactive products are recommended target rules; active-flag server behavior was not verified.

### Cart/checkout/orders

POST cart item increases an existing line by submitted quantity; PATCH sets absolute quantity. Both return a complete authoritative cart to reduce stale totals. Cart does not reserve stock by default (proposal); checkout rechecks it. Reject or surface stale/unavailable products explicitly. Store coupon intent but reevaluate it at checkout. A quote should have an expiry/cart version if quoted totals are binding.

Create order should: authenticate → load owned cart → validate shipping/method/coupon → read canonical prices → atomically validate/decrement available stock → create order/address/item/payment snapshots → consume eligible coupon usage → clear only purchased cart contents → commit → return detail. Use transactional semantics available in the chosen data store; no specific engine is required. Mail/provider effects occur after commit. An idempotency key is scoped to user+operation and request hash, preventing duplicate orders on retries; a reused key with different input returns conflict.

Observed fulfillment values: pending, confirmed, processing, shipped, delivered, cancelled, returned. Proposed normal path: pending→confirmed→processing→shipped→delivered. Proposed cancellation from pending/confirmed; processing cancellation needs explicit approval. Proposed returned only after delivered, with return authorization outside baseline. These are **recommended transition rules**, not verified server policy. Admin dropdown exposing every status is not permission for every transition. Whether a new cash order starts pending or confirmed remains open. Record actor/note/time/previous/new status. Repeated cancel/return must not increment stock twice. Returns may require condition checks before restocking; do not automatically assume saleable return.

Observed payment statuses: pending, paid, failed; methods cash and Stripe in admin filter. Fulfillment and payment status remain independent. No payment-status edit UI was found, so no baseline arbitrary payment-edit endpoint is proposed. COD settlement and optional provider events need a dedicated policy. A delivery status should not silently mark a payment paid without an approved rule.

### Media and administration

Proposed two-step upload: upload authorized files → receive staged media IDs → create/patch product with ordered image IDs. The visible UI might instead expect multipart product requests; adapt without duplicating domain behavior. Removing an image from a form is not immediate irreversible object deletion. Clean orphaned staging assets separately. Validate actual file content, association ownership and count/size limits. Product soft deletion/deactivation and user deactivation are recommended implementations of observed Delete controls, pending scope approval.

Role updates should be explicit desired-state PATCH rather than an ambiguous toggle. Changes should invalidate cached authorization and create an audit entry. The UI does not establish role default for Add User, last-admin protection, session transport, email verification enforcement or profile email editing; those require decisions. No hard deletion or role mutation was executed in this inspection.

## Frontend-only / no confirmed endpoint

Theme toggle and local search-box expansion need no persisted API. Settings text does not justify a backend credential editor. Bell icon alone does not justify notifications endpoints. Footer social links are # placeholders. Price/category filter chip removal is a catalog query change. Wishlist Add to Cart reuses cart item creation; no separate move-to-cart endpoint is required. Dashboard sections may be combined into one response without changing requirements.

## Contract decisions before implementation

1. Confirm real customer test role and shopper permissions for admin accounts.
2. Approve currency, sale-price meaning, rounding and shipping/coupon thresholds.
3. Approve password/email-verification and challenge lifecycle policies.
4. Choose paging strategy/limits and filtered/global count semantics.
5. Approve review eligibility, comment requirement and duplicate policy.
6. Define new-order state, cancellation/return rules, COD settlement and revenue inclusion.
7. Confirm product/user deletion retention and media upload contract.
8. Confirm whether Google, Stripe, newsletters, editable settings or category CRUD belong in the assignment.

## Validation plan

Use disposable fixtures for all untested writes. Verify unauthenticated/customer/admin matrices; cross-owner IDs; role mass-assignment rejection; product bounds and invalid discounts; stock race; negative/zero/excess quantities; coupon expiry/usage race; duplicate order retries; transaction failure rollback; cancellation restock once; illegal status transitions; page resets and no-match results; deleted product/user snapshots; upload MIME/size; OTP expiry/replay; no secret leakage. Run UI integration checks using adapters for field names; this document does not guarantee drop-in compatibility with the reference frontends.