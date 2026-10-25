# Koda Store — Backend Functional Analysis

Inspection date: 24 October 2026 (Asia/Gaza). Prepared for Group 2: eight backend developers and one team leader.

Reference applications: [Storefront](https://koda-store-3wara.vercel.app/) and [Admin dashboard](https://koda-store-dashboard.vercel.app/).

**Evidence rules:** OBSERVED means a page, control, or specific response was directly inspected. It does not mean every operation behind that control succeeded. INFERRED means a suggested but unverified behavior. RECOMMENDED means a proposed design or enhancement. Verification depth is recorded separately. All API paths, schemas, database structures, constraints, and permission policies below are proposed contracts, not reverse-engineered server specifications. No network interception, source-code inspection, or direct API testing was performed. No stack or database product is selected.

**Identity limitation:** Secure sign-in completed on both sites. The storefront repeatedly displayed the admin profile rather than a distinct customer profile. The admin user table separately displayed the supplied customer account with role `admin`. This does not establish why the sign-in resolved to that profile, nor prove an authentication defect. A true customer-role session and server-side RBAC remain unverified. Credentials and third-party personal information are intentionally omitted.

## 1. Project overview

Goal: reproduce the verified commerce behavior behind the two reference interfaces. Scope includes identity, profiles, product catalog/media/stock, wishlist/cart, pricing/coupons, cash checkout, orders, admin users/products/orders and analytics. This is a requirements baseline with open decisions, not a claim of exhaustive successful business-operation testing. Distinct page templates and all discovered sidebar/navigation sections were inspected; not every product/order record or combination of controls was traversed.

No backend implementation, repository, technology selection, task allocation, real payment, valid order submission, role change, shared-record edit, or shared-record deletion was performed. One temporary cart line was added, adjusted and removed; the original line and quantity were preserved. No review, registration, address, newsletter subscription or recovery email was created.

## 2. Customer storefront sitemap

| Route | Observed surface |
|---|---|
| `/` | Home; category tiles; featured cards; newsletter |
| `/shop` | Search, category/price/sort, chips/reset, Load More |
| `/products/:id` | Detail, description/reviews, stock/quantity, related products |
| `/login` | Email/password; forgot-password/register links; redirect target |
| `/register` | Username/email/password form only |
| `/forgot-password` | Email reset-code request only |
| `/profile` | Identity; profile edit; addresses; password OTP entry; logout |
| `/wishlist` | Saved product list and cart/remove actions |
| `/cart` | Line CRUD; coupon; tax/shipping/total |
| `/checkout` | Shipping form; cash; notes; blank validation |
| `/orders` | Order history and Load More |
| `/orders/:id` | Snapshot, progress, conditional cancel control |

## 3. Admin dashboard sitemap

| Route | Observed surface |
|---|---|
| `/login` | Email/password; Google entry |
| `/dashboard` | Aggregates, status breakdown, best sellers, recent orders |
| `/users` | Search, counts, list; add/edit panels; role/delete actions |
| `/products` | Cards, metrics, search/category/subcategory filters; Quick Edit modal |
| `/products/add` | Create form and multi-image gallery |
| `/products/view/:id` | Read-only overview |
| `/products/edit/:id` | Populated editor and media controls |
| `/orders` | Search, three filters, pagination, row detail/status drawer |
| `/carts` | Empty overview |
| `/settings` | Text-only placeholder |

Route parameters are template notation based on observed record routes, not additional guessed pages. Inspected examples include storefront SSD `/products/6ab2a70d4a9659629f7e6d6f`, returned order `/orders/6ad75a9d4c4cd101854dddac`, confirmed order `/orders/6ab6cd615662f5375e8d52f3`, and admin product view/edit for `6ad9922e95a249dd355d1d1d`. Query keys verified in the storefront: `search`, `category`, `sort`, `minPrice`, `maxPrice`. No hidden-route crawling was performed.

## 4. Complete feature inventory

Each entry states interaction, required/displayed information, backend responsibility, dependencies and verification depth. A control classified OBSERVED can still have an unverified submission.

### AUTH-01 — Email/password login [OBSERVED]

- Surface: `Store /login`
- Behavior/data: Email and password inputs; Sign In; successful secure sign-in returned to home or the protected redirect target.
- Verification: Sign-in transition verified; storefront identity was admin.
- Backend requirement/proposal: Authenticate, establish session, return sanitized identity; validate redirect target.
- Dependencies: Users; sessions.

### AUTH-02 — Logout and protected navigation [OBSERVED]

- Surface: `Store /profile; Admin /login`
- Behavior/data: Store Logout produced Logged out and /login?redirect=%2Fprofile. Admin Logout returned /login. Guest add-to-cart displayed Please login to add items to cart.
- Verification: Both logout results and guest cart rejection verified.
- Backend requirement/proposal: Invalidate session; enforce authentication on protected operations.
- Dependencies: Sessions; cart.

### AUTH-03 — Registration form [OBSERVED]

- Surface: `Store /register`
- Behavior/data: Username, email, password; Create Account; Sign in link. No phone or password confirmation was visible. Inspected inputs had no HTML required/minLength/pattern declarations.
- Verification: Form inspected only; no account created or credential entered.
- Backend requirement/proposal: Register with server validation and customer role controlled by server.
- Dependencies: Users; identity.

### AUTH-04 — Password recovery entry [OBSERVED]

- Surface: `Store /forgot-password`
- Behavior/data: Email input, Send Reset Code, Sign in link. Text promises an emailed reset code.
- Verification: Initial screen only; no email sent.
- Backend requirement/proposal: Request recovery challenge; later verification/reset steps inferred.
- Dependencies: Users; mail; challenges.

### AUTH-05 — Password change entry [OBSERVED]

- Surface: `Store /profile`
- Behavior/data: Change Password opens email/Send OTP/Cancel and states OTP verifies identity.
- Verification: Entry expanded and cancelled; no OTP or password changed.
- Backend requirement/proposal: Request identity challenge; authorize subsequent password change.
- Dependencies: Mail; challenges; sessions.

### AUTH-06 — Admin Google sign-in entry [OBSERVED]

- Surface: `Admin /login`
- Behavior/data: Continue with Google link targets the reference API auth/google route.
- Verification: Link observed; not followed.
- Backend requirement/proposal: Provider authorization initiation and callback inferred; admin gate required.
- Dependencies: Identity; external provider.

### HOME-01 — Home discovery [OBSERVED]

- Surface: `Store /; /#categories`
- Behavior/data: Hero Shop Now/View Categories; category tiles with counts; featured product cards; View All. Initially empty sections populated after loading; observed Beauty 1 and Electronics 19 tiles.
- Verification: Navigation and loaded content inspected.
- Backend requirement/proposal: Category counts and featured/discovery products.
- Dependencies: Catalog; taxonomy; reviews; stock.

### CAT-01 — Product cards [OBSERVED]

- Surface: `Store /shop`
- Behavior/data: Images, title, category, rating stars/count, effective/original prices, discount badge, stock state, heart and add-to-cart controls.
- Verification: Loaded records and disabled out-of-stock buttons inspected.
- Backend requirement/proposal: List products with public projection and consistent prices/availability.
- Dependencies: Taxonomy; stock; reviews.

### CAT-02 — Search [OBSERVED]

- Surface: `Store /shop?search=...`
- Behavior/data: Search products input; unmatched test query produced No products found and search query parameter.
- Verification: No-match result verified.
- Backend requirement/proposal: Search matching and bounded pagination.
- Dependencies: Catalog index.

### CAT-03 — Category/sort filters [OBSERVED]

- Surface: `Store /shop?category=sports&sort=price`
- Behavior/data: All, Beauty, Electronics, Sports, Home, Fashion, Phones; Default/Newest/Price low-to-high/Price high-to-low/Top Rated. Sports plus ascending price produced the basketball result.
- Verification: Category and ascending selection/result verified; other sort choices inspected.
- Backend requirement/proposal: Combinable category/sort query; stable secondary sort.
- Dependencies: Taxonomy; reviews; pricing.

### CAT-04 — Price filters and reset [OBSERVED]

- Surface: `Store /shop?minPrice=100&maxPrice=200`
- Behavior/data: Two numeric bounds; active chips with remove controls; Clear all/Clear All Filters. 100–200 produced seven visible matching product cards.
- Verification: Bounds, query URL, results and full reset verified; individual chip removal not tested.
- Backend requirement/proposal: Validate numeric ranges and filter consistently against chosen price.
- Dependencies: Pricing; catalog.

### CAT-05 — Load More [OBSERVED]

- Surface: `Store /shop`
- Behavior/data: Initial 12 product cards; one Load More action appended another 12; control disabled during loading.
- Verification: Append verified; terminal-page behavior not tested.
- Backend requirement/proposal: Stable pagination without duplicates.
- Dependencies: Catalog query.

### CAT-06 — Product details and related products [OBSERVED]

- Surface: `Store /products/:id`
- Behavior/data: Inspected Samsung SSD: image, brand/category, title, review count, Only 2 left, 169.99/189.99 prices, quantity controls, Add to Cart, heart, Description and Reviews tabs, related product cards.
- Verification: Detail and tab navigation verified; quantity bounds on detail not tested.
- Backend requirement/proposal: Product detail, stock, image gallery, related products.
- Dependencies: Catalog; inventory; reviews; cart; wishlist.

### REV-01 — Read/write reviews [OBSERVED]

- Surface: `Store /products/:id, Reviews tab`
- Behavior/data: Five rating buttons, review textarea, Submit Review, empty-state text. Blank submit displayed Please select a rating. Other product cards displayed nonzero review counts.
- Verification: Empty state and missing-rating validation verified; no review published.
- Backend requirement/proposal: List reviews and rating aggregate; authenticated review creation.
- Dependencies: Users; catalog.

### PROF-01 — Profile read/edit [OBSERVED]

- Surface: `Store /profile`
- Behavior/data: Avatar, username, email, role and phone; Edit Profile reveals Username, Phone, Avatar URL, Save and Cancel.
- Verification: Expanded/cancelled only; no profile changes.
- Backend requirement/proposal: Read self and allowlisted profile patch.
- Dependencies: Users; identity.

### ADDR-01 — Saved-address form [OBSERVED]

- Surface: `Store /profile`
- Behavior/data: Addresses empty state; Country, City, Street, Building, Postal code; Add Address.
- Verification: Fields inspected; add/edit/remove/default-address behavior unverified.
- Backend requirement/proposal: Create/list owned addresses; translate to checkout snapshot explicitly.
- Dependencies: Users; checkout.

### WISH-01 — Wishlist display/actions [OBSERVED]

- Surface: `Store /wishlist; /products/:id; product cards`
- Behavior/data: Two saved products, image/title links, sale/original price, Add to Cart and icon remove; hearts on product surfaces. An out-of-stock product still had Add to Cart on wishlist.
- Verification: Existing list inspected; add/remove/move not executed.
- Backend requirement/proposal: Owned product membership; live stock validation when adding to cart.
- Dependencies: Users; catalog; cart.

### CART-01 — Add item [OBSERVED]

- Surface: `Store /shop -> /cart`
- Behavior/data: Added one distinct beauty product from its product card; toast Added to cart and a new line appeared. Catalog price 52 became cart price 85.
- Verification: Successful add verified in admin-identity storefront session.
- Backend requirement/proposal: Atomic merge-by-product; server computes unit price; reject unavailable products.
- Dependencies: Identity; catalog; pricing; inventory.

### CART-02 — Read/update/remove items [OBSERVED]

- Surface: `Store /cart`
- Behavior/data: Cart line image/title/unit price, minus, count, plus, trash and line total. Temporary line changed 1→2→1 then removed. Header badge tracks units.
- Verification: All transitions verified; original GoPro quantity 2 retained.
- Backend requirement/proposal: Owned cart item CRUD and recalculated totals.
- Dependencies: Cart; pricing; inventory.

### CART-03 — Summary and coupon [OBSERVED]

- Surface: `Store /cart`
- Behavior/data: Coupon input/Apply; invalid test code produced Invalid coupon code. Original subtotal 699.98, shipping 50, tax displayed 98, total 847.98. Text promises free shipping over 1,000.
- Verification: Invalid coupon verified; successful coupon and threshold boundary unverified.
- Backend requirement/proposal: Quote pricing/tax/shipping and validate/apply coupons.
- Dependencies: Promotions; pricing; shipping.

### CHECK-01 — Checkout form and validation [OBSERVED]

- Surface: `Store /checkout`
- Behavior/data: Full Name*, Phone*, Country* (Egypt default), City*, Address*, optional Postal Code and Order Notes; Cash on Delivery; itemized summary; Place Order. Blank submission returned Full name/Phone/City/Address is required.
- Verification: Form and validation verified; no valid order submitted.
- Backend requirement/proposal: Authoritative quote and transactional order creation from owned cart.
- Dependencies: Identity; cart; inventory; pricing; orders.

### ORD-01 — Order history [OBSERVED]

- Surface: `Store /orders`
- Behavior/data: Short reference, status, placement date, item count, total and linked detail; first ten records and Load More.
- Verification: List read; history Load More not exercised.
- Backend requirement/proposal: Paginated owned orders.
- Dependencies: Identity; orders.

### ORD-02 — Order detail/progress [OBSERVED]

- Surface: `Store /orders/:id`
- Behavior/data: Inspected returned and confirmed orders: item quantities/prices, address, payment method, total/date. Confirmed order shows Pending→Confirmed→Processing→Shipped→Delivered progress and Cancel Order. Returned order has no cancel control. Item names were absent in observed storefront detail text.
- Verification: Read states verified; cancellation not submitted.
- Backend requirement/proposal: Ownership-protected order snapshot and status-eligible cancellation.
- Dependencies: Orders; identity; inventory.

### ADM-01 — Commerce overview [OBSERVED]

- Surface: `Admin /dashboard`
- Behavior/data: Total/pending orders, revenue, this-month figure, top product/units, customer count; status breakdown; best sellers units/revenue and recent five orders. Snapshot: 366 total orders, 11 pending, four customers.
- Verification: Loaded cards/lists inspected; aggregation semantics unverified.
- Backend requirement/proposal: Aggregate orders/users/order lines consistently.
- Dependencies: Users; orders; products; payments.

### APROD-01 — Product management cards [OBSERVED]

- Surface: `Admin /products`
- Behavior/data: First visible set of ten products; Total/Featured/In Stock/Out of Stock counts; gallery, stock, category/subcategory/brand, short description, price/discount labels, tags, View/Edit/Quick Edit/Delete.
- Verification: Cards/actions inspected; delete not activated.
- Backend requirement/proposal: Admin list/detail/create/update/delete contracts.
- Dependencies: Catalog; images; inventory; identity.

### APROD-02 — Search and filters [OBSERVED]

- Surface: `Admin /products`
- Behavior/data: Search products… input + Search button; Filters expands category select and subcategory input. Invalid query gives No products found/Try adjusting your search or filters. Sports + Search returned one basketball.
- Verification: No-match search and category filtering verified; subcategory result untested.
- Backend requirement/proposal: Admin query supports search/category/subcategory; counts specify scope.
- Dependencies: Catalog; taxonomy.

### APROD-03 — Product overview [OBSERVED]

- Surface: `Admin /products/view/:id`
- Behavior/data: Back, image, title/description, price, discount, stock, SKU, tags, category/subcategory/brand, highlights.
- Verification: One product inspected.
- Backend requirement/proposal: Admin detail projection.
- Dependencies: Catalog; images; inventory.

### APROD-04 — Create product form [OBSERVED]

- Surface: `Admin /products/add`
- Behavior/data: Multi-image upload/preview (PNG/JPG/WEBP); Product Name, Short Description, Description, Price, Discount Price, Stock, SKU, Category, Subcategory, Brand, tags/add-tag control, Featured default off, Active default on; Cancel/Create Product. Blank submit returned Product name is required.
- Verification: Form and first validation verified; no upload/create.
- Backend requirement/proposal: Create validated product with ordered media and initial stock.
- Dependencies: Catalog; media; taxonomy; inventory.

### APROD-05 — Full product editor [OBSERVED]

- Surface: `Admin /products/edit/:id`
- Behavior/data: Same data fields populated from record; existing-image removal/addition; Cancel/Save Changes.
- Verification: Opened only; no values changed/saved.
- Backend requirement/proposal: Partial update, image reconciliation, stock conflict handling.
- Dependencies: Catalog; media; inventory.

### APROD-06 — Quick edit [OBSERVED]

- Surface: `Admin /products, Quick Edit modal`
- Behavior/data: Gallery upload/Remove, required labels on name/short description/description; price, discount, stock, SKU, category, subcategory, brand, tags, Featured/Active buttons, Cancel/Save Product.
- Verification: Modal inspected/cancelled; save not tested.
- Backend requirement/proposal: Reuse product update service and validation.
- Dependencies: Catalog; media; inventory.

### AUSER-01 — User list/search [OBSERVED]

- Surface: `Admin /users`
- Behavior/data: Totals: 8 users, 4 admins, 4 customers, 1 verified. Table: User (username/email), Role, Verified, Actions. Search unmatched text gives No users found.
- Verification: List and no-match search verified.
- Backend requirement/proposal: Admin users query with safe fields and aggregate counts.
- Dependencies: Users; identity.

### AUSER-02 — Create user form [OBSERVED]

- Surface: `Admin /users, Add User panel`
- Behavior/data: Username*, Email*, Password*, optional Phone; Clear/Create User/close. No role selector visible.
- Verification: Inspected and closed; no user created.
- Backend requirement/proposal: Admin provision user; role default requires decision.
- Dependencies: Identity; users.

### AUSER-03 — Edit user [OBSERVED]

- Surface: `Admin /users, Edit User panel`
- Behavior/data: Username, Phone, Avatar URL; Save Changes and close.
- Verification: Inspected/closed; no save.
- Backend requirement/proposal: Allowlisted administrative profile update.
- Dependencies: Users; identity.

### AUSER-04 — Role toggle and delete actions [OBSERVED]

- Surface: `Admin /users`
- Behavior/data: Each row exposes Toggle role and Delete user.
- Verification: Controls only; no role or deletion changes made.
- Backend requirement/proposal: Privileged role update; protected removal policy and audit.
- Dependencies: Users; authorization; order retention.

### AORD-01 — Order list, filters and pagination [OBSERVED]

- Surface: `Admin /orders`
- Behavior/data: Order/customer/date/status/payment/total columns. Status options pending/confirmed/processing/shipped/delivered/cancelled/returned; payment pending/paid/failed; method cash/Stripe. 15 rows on initial page, 25 pages for 366 orders. Search, Returned filter and page 2 exercised.
- Verification: Controls exercised; delayed table states made filter/pagination sequence inconsistent: after Returned + page 2, 10 total with no rows. Search no-match visible. Do not claim independent pagination correctness.
- Backend requirement/proposal: Composable paginated admin order query and correct filtered totals/page resets.
- Dependencies: Orders; users; payments.

### AORD-02 — Order detail/status editor [OBSERVED]

- Surface: `Admin /orders, row detail drawer`
- Behavior/data: Click row opens same-route drawer: reference, order/payment/method badges, placed date, customer/email/ship-to, named item lines, subtotal/shipping/14% tax/total; Update Status select with seven options, textarea, Save changes/Close.
- Verification: Returned order drawer read/closed; no status save. Textarea purpose inferred as note.
- Backend requirement/proposal: Admin detail; validated transition plus note/history.
- Dependencies: Orders; inventory; payments; authorization.

### ACART-01 — Cart overview [OBSERVED]

- Surface: `Admin /carts`
- Behavior/data: Text says all active carts returned by API; actual result No carts returned from the API. No populated cart actions accessible.
- Verification: Empty state verified despite active storefront cart; cause unknown.
- Backend requirement/proposal: Admin cart list inferred from page intent; no destructive admin-cart operation confirmed.
- Dependencies: Cart; users; catalog.

### SET-01 — Settings placeholder [OBSERVED]

- Surface: `Admin /settings`
- Behavior/data: Preferences and integrations heading; text refers to theme mode, API credentials and dashboard preferences, but no editable controls present.
- Verification: Placeholder verified.
- Backend requirement/proposal: No persisted settings endpoint justified by this page alone.
- Dependencies: None confirmed.

### UI-01 — Search/theme/notification icons [OBSERVED]

- Surface: `Store header; Admin header`
- Behavior/data: Store search icon expands Search… input; moon/theme controls visible on both sites. Admin bell click produced no tree change. Social footer links point to #.
- Verification: Search expansion verified; theme not toggled; notifications contents not demonstrated.
- Backend requirement/proposal: Search uses catalog; local theme needs no mandatory backend. Notification API unsupported by observed behavior.
- Dependencies: Catalog; client preferences.

### NEWS-01 — Newsletter entry [OBSERVED]

- Surface: `Store /`
- Behavior/data: Stay Updated section: email-like input and Subscribe. Empty click caused no observable tree change.
- Verification: Form only; no real subscription sent.
- Backend requirement/proposal: Subscription persistence/delivery inferred.
- Dependencies: Consent; mail.

### INF-01 — Recovery completion [INFERRED]

- Surface: `Recovery subsequent steps unknown`
- Behavior/data: Email code verification and new-password completion suggested by entry screens.
- Verification: Not inspected.
- Backend requirement/proposal: Challenge verification, expiry, single use and credential replacement.
- Dependencies: Identity; mail.

### INF-02 — Stripe integration [INFERRED]

- Surface: `Admin /orders method filter`
- Behavior/data: Stripe is a filter option; customer checkout only displayed cash.
- Verification: No Stripe checkout, callback, refund or webhook inspected.
- Backend requirement/proposal: Optional provider integration only after scope approval.
- Dependencies: Orders; payment provider.

### INF-03 — Taxonomy source [INFERRED]

- Surface: `Admin product forms; Store category filters`
- Behavior/data: Six category values, free-text subcategory and brand. No category CRUD navigation found.
- Verification: Read/select values observed; management absent.
- Backend requirement/proposal: Category lookup required; separate CRUD is not confirmed.
- Dependencies: Catalog.

### REC-01 — Audit/concurrency/idempotency [RECOMMENDED]

- Surface: `Backend design`
- Behavior/data: Record privileged changes; prevent overselling and duplicate orders; consistent money handling.
- Verification: Design proposal.
- Backend requirement/proposal: Audit, version checks, idempotency, transactions.
- Dependencies: All protected writes.

### REC-02 — Security/operations [RECOMMENDED]

- Surface: `Backend design`
- Behavior/data: Rate limits, safe media handling, session revocation, privacy-aware logs, monitoring and backups.
- Verification: Design proposal.
- Backend requirement/proposal: Cross-cutting platform controls.
- Dependencies: All modules.

## 5. Customer user flows

| Flow | Observed sequence | Tested boundary | Backend acceptance behavior proposed |
|---|---|---|---|
| Sign in/out | Login form → signed-in header/profile → Logout → protected login redirect | Admin identity only; customer role not verified | Session identity must match authenticated account; redirects allowlisted |
| Discover product | Home/category or Shop → query/filter/sort → product details → description/reviews | Search no-match, sports sort, bounds, Load More verified | Stable filtered results; consistent effective price; active/public products only |
| Manage cart | Product Add to Cart → cart line → plus → minus → trash | Temporary line 1→2→1→removed; original cart restored | Positive integer quantity, stock check, single line per product, owned cart |
| Coupon | Enter invalid code → Apply → Invalid coupon code | Valid coupon not available | Validate eligibility server-side and recalculate totals |
| Checkout | Cart → Proceed to Checkout → shipping/cash/notes → Place Order | Empty submit only; required-field messages; no order created | Reprice and recheck stock atomically; save immutable order snapshot; clear cart only on success |
| Orders | My Orders → returned/confirmed detail → progress/cancel control | Read only; no cancellation | Only owner can read/cancel; eligible transition, stock restoration exactly once |
| Profile | Profile → Edit Profile → Cancel; address form; Change Password → OTP entry → Cancel | No writes or email | Allowlisted profile fields; owned addresses; verified expiring challenge for password changes |
| Registration/recovery | Login links → registration/recovery forms | Initial screens only | Validation, duplicate handling, recovery without account enumeration; later screens unverified |
| Reviews/wishlist | Reviews tab → blank submit; Wishlist → product links | Missing-rating error and saved list verified; no publication/membership mutation | Authorize user, product existence, review policy and wishlist uniqueness |

### Checkout arithmetic and unresolved business rules

Observed original cart: `2 × 349.99 = 699.98`; displayed tax `98`; shipping `50`; total `847.98`. This is consistent with rounding `699.98 × 0.14 = 97.9972` to `98.00`. Other tested subtotals `784.98` and `869.98` displayed tax `110` and `122`, respectively, consistent with whole-unit rounding. The exact rounding algorithm remains unverified; do not silently adopt it. Text says free shipping **over** 1,000; equality at 1,000 and whether the threshold uses pre/post-discount subtotal are untested. No tax on shipping was apparent in the sample. Final tax/shipping rules must be specified by the trainer; UI text is not tax-law evidence.

Cash on Delivery is the only observed customer payment option. Stripe in an admin filter does not prove a working Stripe integration. No saved card, card entry, refund or real payment flow was discovered.

## 6. Admin user flows

| Flow | Available sequence | Submission depth |
|---|---|---|
| Product discovery | Products → search/Filters → View → Back | Read and no-match/category query verified |
| Create product | Add Product → fields/gallery/tags/flags → Create Product | Empty submit produced Product name is required; no valid create |
| Edit product | Product Edit route or Quick Edit modal → populated fields/media → save | Both forms inspected; modal cancelled; no write |
| User management | Users/search → Add User or Edit user; role toggle/delete | Search verified; panels read/closed; role/delete untouched |
| Order management | Orders/search/status/payment/method/page → row drawer → status/note → Save changes | Drawer and filters inspected; no status mutation; pagination/filter combination has unresolved behavior |
| Analytics | Dashboard → cards, status breakdown, best sellers, recent orders | Read verified; totals not independently recomputed |
| Carts/settings | Sidebar → cart empty state or settings placeholder | No populated cart or editable settings operation available |

## 7. Backend functional requirements

The API file supplies endpoint-level contracts. Requirements below describe proposed target behavior supported by the UI, not existing API guarantees.

| Module | Required responsibilities from observed UI | Primary feature IDs |
|---|---|---|
| Identity/users | Login/logout/current identity, registration, profile/address access; admin provision/list/edit/role/delete; challenge entry | AUTH-01–06, PROF-01, ADDR-01, AUSER-01–04 |
| Catalog/taxonomy/media | Public/admin product projections, query/paging, featured/category counts, detail/related, media galleries/tags/flags; product create/edit/delete controls | HOME-01, CAT-01–06, APROD-01–06 |
| Inventory | Stock on product; quantity validation; authoritative checkout decrement and cancellation rules | CAT-06, CART-01–02, CHECK-01, ORD-02 |
| Wishlist/reviews | Saved products; membership actions; product reviews and aggregate ratings | WISH-01, REV-01 |
| Cart/pricing/promotions | Owned line mutations, coupon validity, tax/shipping/effective price quote | CART-01–03 |
| Orders/payment records | Cash checkout; own history/detail/cancel; admin query/detail/status/note; separate payment status | CHECK-01, ORD-01–02, AORD-01–02 |
| Analytics | Summary, status counts, best sellers, recent orders with documented revenue semantics | ADM-01 |
| Communications | Newsletter and OTP request entry; downstream delivery inferred | NEWS-01, AUTH-04–05 |

## 8. Authentication, authorization and security

Roles visibly represented: `admin` and `customer`. Anonymous browsing is demonstrated. Server enforcement was not tested and cannot be inferred from hidden UI controls. No additional warehouse/editor/super-admin role was found.

| Actor | Proposed allowed operations | Explicit limits |
|---|---|---|
| Guest | Public active catalog/category/review reads, register/login/recovery requests | Guest add-to-cart was rejected; server must also reject protected writes |
| Signed-in shopper | Own profile/address/cart/wishlist/orders; eligible review creation and cancellation | Derive owner from session; never accept arbitrary user ID for self endpoints |
| Admin | Administrative product/user/order queries and changes; analytics; cart overview | Admin permission on every route, field allowlists, audited role/status changes |

Whether admins may purchase is a policy decision: the reference allowed storefront interaction in an admin session. Do not infer that an admin can read arbitrary customers' data through self endpoints. Role updates must not be embedded in ordinary profile patches. Recommend protecting the last active admin and preventing accidental self-demotion; these are not observed restrictions.

RECOMMENDED controls: hash passwords with a suitable adaptive password hash; use secure transport and revocable sessions with expiry; cookie sessions need Secure/HttpOnly/SameSite and CSRF protection; token-based designs need equivalent theft/revocation controls. Permit only known storefront/dashboard origins for credentialed CORS. Rate-limit login, recovery, reviews, uploads and coupon checks. Recovery challenges must be short-lived, attempt-limited, purpose-bound and stored as digests; never return them in API responses. Do not return password hashes or session secrets in user lists. Avoid email/account enumeration. Log identifiers and action outcomes without credentials, tokens, addresses or review content by default.

Validate all inputs server-side, including numeric overflow/negative quantities, object IDs, enum values, unexpected fields and media content. Treat descriptions/reviews as untrusted text; sanitize any allowed rich content. Validate actual upload MIME/signature and size, randomize media keys, and guard remote image imports against SSRF if offered. An Avatar URL field does not require fetching arbitrary remote content server-side. Order totals and roles are server-owned. Persist payment-provider references rather than card data if Stripe is later approved. No security vulnerability is proven by this UI-only inspection.

## 9. System architecture considerations

RECOMMENDED starting point: a modular backend with explicit service boundaries and one coherent API contract. Deployment topology, language, framework, persistence engine and session strategy remain undecided. Eight developers do not imply eight microservices. Shared modules: identity/authorization, validation/errors, pagination, money/pricing, media, audit and transactional coordination.

Catalog owns product descriptions/media/taxonomy associations. Inventory owns available stock and stock mutations. Cart stores user intent; pricing calculates current authoritative quotes. Orders owns historical snapshots and transition policy. Payment state is distinct from fulfillment state. Analytics consumes authoritative order/user/line data, with a clearly defined inclusion policy for cancelled/returned/unpaid orders.

Public and admin projections should reuse services but expose different fields/permissions. Full Edit and Quick Edit must share validation/update semantics. Gallery reconciliation needs explicit retained image IDs, removal intent and ordering; do not delete media before product commit. Product archival is preferable to losing referenced order history. Mail/provider effects should follow committed state with retry-safe delivery, if such integrations are in scope.

## 10. Module dependencies and development order

```mermaid
flowchart TD
  Identity["Identity and authorization"] --> Profiles["Profiles and addresses"]
  Identity --> Cart["Cart and wishlist"]
  Catalog["Catalog and media"] --> Inventory["Inventory"]
  Catalog --> Cart
  Catalog --> Reviews["Reviews"]
  Inventory --> Pricing["Pricing and checkout quote"]
  Cart --> Pricing
  Pricing --> Orders["Orders"]
  Profiles --> Orders
  Orders --> Admin["Admin operations"]
  Orders --> Analytics["Analytics"]
  Identity --> Admin
```

Arrows mean prerequisite data/policy, not required HTTP calls or separate deployable services. Wishlist is grouped with cart only for diagram readability; it can be implemented independently after identity/catalog.

1. Agree IDs, money/currency/rounding, errors, pagination, role policy and shared schemas; approve open decisions.
2. Identity/authorization and catalog/taxonomy/media establish foundations. Shared contracts let profile and catalog work proceed independently.
3. Profiles/addresses, wishlist and reviews can proceed in parallel once identity/catalog contracts stabilize; stock/query rules must already be consistent.
4. Cart and authoritative pricing/stock checks precede checkout. Coupon support needs eligibility semantics before order totals are fixed.
5. Transactional order creation/cancellation and admin status transitions share inventory/pricing contracts; integrate together.
6. Admin user/catalog interfaces reuse underlying services; analytics follows stable order/payment definitions. Communications and optional providers can be isolated behind interfaces.

No person is assigned a module. Coordination hotspots: product price field meaning; media IDs/order/removal; stock owner; profile versus admin user field ownership; checkout/order creation boundary; cancellation versus admin status updates; shared pagination; role changes versus active sessions; analytics inclusion rules. Use one source of shared request/response schemas and one owner per domain mutation, with contract reviews across affected modules. Avoid separate implementations of cart totals and order totals.

## 11. Technical risks and challenges

| Risk | Evidence | Required next decision or validation |
|---|---|---|
| Customer-role coverage | Storefront identity remained admin; nominal customer row also admin | Obtain a confirmed customer-role test session; test 401/403 and cross-owner access |
| Price discrepancy | Beauty product: catalog 52; admin Price 52/Discount Price 85; cart 85 | Define effective-price rule and reject invalid discount above price; migrate bad data explicitly |
| Currency mismatch | Dashboard/product admin show dollar signs; storefront/orders show EGP | Confirm currency; add currency code throughout; no numeric conversion inferred |
| Tax rounding | 784.98→110 tax; 869.98→122; original 699.98→98 | Choose explicit line/order rounding and preserve audit amounts |
| Admin carts empty | Storefront cart existed while /carts showed none | Determine scope/permission/API integration issue; no root cause proven |
| Pagination/filter race | Returned selected before page 2; stale rows then 10 total/no rows | Reset page on filter, cancel stale requests, verify filtered counts and terminal pages |
| Misleading product totals | Admin unfiltered first set says 10 Total; storefront loads 24+ products | Decide page count versus total count and expose both |
| Analytics omission | Six dashboard breakdown counts sum 356; total orders 366; Returned exists elsewhere | Include returned or label exclusions; verify aggregate semantics |
| Revenue/payment divergence | Delivered/returned sample orders still PENDING payment | Define recognized versus gross revenue and COD settlement policy |
| Missing related identities | Many admin order customer fields show dashes; storefront item names absent | Preserve immutable name/address/item snapshots; handle deleted references |
| Media/content quality | Some best-seller images broken; at least one image/title mismatch visible | Validate gallery ordering, placeholder behavior and asset retention |
| Shared test data | Existing catalog/roles contain unusual values | Use disposable fixtures for valid write and destructive tests |
| Loading/stale UI | Initial empty/zero states populate later; closing panels sometimes delayed navigation | Distinguish loading/error/empty; verify settled response before assertions |

## 12. Unverified features and limitations

Not inspected end-to-end: true customer-role authentication; registration; Google OAuth; recovery/OTP verification/reset; profile/address writes; review publication/edit/delete; wishlist mutations; valid coupon and removal; valid order creation/confirmation; cancellation; product create/update/delete/upload/tag persistence; user create/update/role/delete; admin status changes; populated admin carts; all payment/provider callbacks/refunds; server RBAC, sessions and persistence across devices.

No category CRUD screen, separate inventory dashboard, coupon-admin screen, notification center, editable settings, shipping carrier tracking, variants/options, returns request UI, invoice/download/export, or online checkout was discovered. These are not confirmed requirements. No guessed routes were used to manufacture coverage. Other record pages may have conditional controls not present in the inspected examples. Full boundary/combination/negative API testing remains future work.

### Evidence register

| Evidence | Captured observation | Limit |
|---|---|---|
| E01 | Login transitions, profile identity, logout redirects; user role row | No credentials recorded; no genuine customer-role guarantee |
| E02 | Home loads categories/featured; catalog filters/search/load-more/detail/reviews | Representative records; not every product |
| E03 | Cart add/increment/decrement/remove; restored cart; invalid coupon | Temporary item only; session admin |
| E04 | Checkout form and blank validation | No order submitted |
| E05 | Own order list and returned/confirmed detail | Cancellation control only |
| E06 | Dashboard metrics and best sellers/recent orders | Snapshot, not recomputation |
| E07 | Product list/filter/view/add/edit/quick-edit and first blank validation | No product/media writes |
| E08 | Users list/search/add/edit/role/delete controls | No provisioning or privilege mutation |
| E09 | Orders list/filter/search/page controls and detail/status drawer | No status mutation; pagination caveat above |
| E10 | Carts empty; Settings text-only; header icons | No populated admin cart or persisted setting |
| E11 | Register/forgot-password forms and profile OTP entry | No challenge issued or new credential entered |

Screenshots are supplementary; behavior recorded above comes from live UI interactions, not invented imagery. Screenshots avoid addresses, user-list contact details and credential fields.

_[Screenshot originally captured during the website inspection; not included in this repository.]_

_[Screenshot originally captured during the website inspection; not included in this repository.]_

_[Screenshot originally captured during the website inspection; not included in this repository.]_

_[Screenshot originally captured during the website inspection; not included in this repository.]_