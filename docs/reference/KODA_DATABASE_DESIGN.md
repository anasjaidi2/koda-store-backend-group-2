# Koda Store — Preliminary Database Design

Inspection date: 24 October 2026 (Asia/Gaza). Prepared for Group 2: eight backend developers and one team leader.

Reference applications: [Storefront](https://koda-store-3wara.vercel.app/) and [Admin dashboard](https://koda-store-dashboard.vercel.app/).

**Evidence rules:** OBSERVED means a page, control, or specific response was directly inspected. It does not mean every operation behind that control succeeded. INFERRED means a suggested but unverified behavior. RECOMMENDED means a proposed design or enhancement. Verification depth is recorded separately. All API paths, schemas, database structures, constraints, and permission policies below are proposed contracts, not reverse-engineered server specifications. No network interception, source-code inspection, or direct API testing was performed. No stack or database product is selected.

**Identity limitation:** Secure sign-in completed on both sites. The storefront repeatedly displayed the admin profile rather than a distinct customer profile. The admin user table separately displayed the supplied customer account with role `admin`. This does not establish why the sign-in resolved to that profile, nor prove an authentication defect. A true customer-role session and server-side RBAC remain unverified. Credentials and third-party personal information are intentionally omitted.

## Design boundary

This is a logical data model, not a discovered schema or chosen database product. PK/FK terminology expresses logical identities/references that can be enforced with relational constraints or equivalent document-store/service invariants. ID shape in a URL is not proof of storage technology. Proposed entities below distinguish observed data from inferred integrations and recommended infrastructure.

Baseline observed domains: users/profile/address, categories/products/images/tags/stock, reviews, wishlist, cart/items, orders/items/shipping/payment fields. Authentication sessions/challenges, coupon internals and newsletter persistence require design choices. Google identities, Stripe events, idempotency/audit/stock ledger and category mutation are explicitly conditional or recommended.

## Entity dictionary

### User

- Basis: **OBSERVED data; proposed structure**.
- Purpose: Identity and editable profile; admin/customer role and verification displayed.
- API support: API-01–17; API-45–49.

| Attribute | Logical type | Key, rule or meaning |
|---|---|---|
| `id` | opaque ID | PK; immutable |
| `username` | text | Display name; required; proposed ≤120 |
| `emailNormalized` | text | Unique logical login key; normalized |
| `emailDisplay` | text | Display form if original casing retained |
| `passwordHash` | secret text, nullable | Never returned; nullable only if external-only identity permitted |
| `role` | enum | admin/customer observed; server assigned |
| `emailVerifiedAt` | timestamp nullable | Maps verified boolean; verification workflow untested |
| `phone` | text nullable | Profile/add-user optional; not numeric |
| `avatarUrl` | URL nullable | Public URL; no required server fetch |
| `state` | enum | active/deactivated RECOMMENDED for safe removal |
| `createdAt, updatedAt` | timestamp | UTC |
| `version` | integer | RECOMMENDED optimistic concurrency |

Constraints/design: Unique normalized email; username uniqueness unconfirmed. Protect final admin by service policy/transaction. Never cascade user deletion into orders. Keep role outside general profile write allowlist. Deactivation/privacy-erasure policy must be decided.

### Session

- Basis: **RECOMMENDED mechanism for OBSERVED login/logout**.
- Purpose: Revocable authentication independent of selected cookie/token transport.
- API support: API-01–03; API-07–11; API-48–49.

| Attribute | Logical type | Key, rule or meaning |
|---|---|---|
| `id` | opaque ID | PK |
| `userId` | opaque ID | FK User |
| `credentialDigest` | secret text | Unique digest/reference; never raw reusable bearer |
| `expiresAt` | timestamp | Required |
| `revokedAt` | timestamp nullable | Logout/role/password invalidation |
| `createdAt` | timestamp | UTC |
| `lastUsedAt` | timestamp nullable | Optional operational field |

Constraints/design: Expiry/revocation enforced at access time. Raw cookie/token not stored in logs. If stateless access tokens are chosen, equivalent revocation/refresh/session design is needed; a Session table is not mandatory.

### AuthChallenge

- Basis: **INFERRED completion; RECOMMENDED secure storage**.
- Purpose: OTP/reset challenge suggested by recovery/password-change entry.
- API support: API-05–09.

| Attribute | Logical type | Key, rule or meaning |
|---|---|---|
| `id` | opaque ID | PK |
| `userId` | opaque ID nullable | FK User; null for generic non-account receipt if needed |
| `purpose` | enum | password_reset/password_change; email_verify optional |
| `codeDigest` | secret text | No plaintext OTP |
| `proofDigest` | secret text nullable | Restricted completion proof if two-step verification used |
| `expiresAt` | timestamp | Short TTL |
| `attemptCount` | integer | Nonnegative; bounded |
| `consumedAt` | timestamp nullable | Single use |
| `createdAt` | timestamp | UTC |

Constraints/design: Bind challenge to purpose and subject. Consume atomically; rate limits can use separate ephemeral store. Avoid retaining raw recipient beyond delivery need. No verified email challenge format was obtained.

### ExternalIdentity

- Basis: **INFERRED**.
- Purpose: Optional Google sign-in association.
- API support: API-10–11.

| Attribute | Logical type | Key, rule or meaning |
|---|---|---|
| `id` | opaque ID | PK |
| `userId` | opaque ID | FK User |
| `provider` | enum/text | google if approved |
| `providerSubject` | text | Unique with provider |
| `createdAt` | timestamp | UTC |

Constraints/design: Unique (provider, providerSubject). Never equate unverified provider email with account ownership; token storage unnecessary for sign-in-only integration unless required.

### Address

- Basis: **OBSERVED fields; proposed structure**.
- Purpose: Saved profile addresses; separate from immutable checkout snapshot.
- API support: API-14–17; API-33–34.

| Attribute | Logical type | Key, rule or meaning |
|---|---|---|
| `id` | opaque ID | PK |
| `userId` | opaque ID | FK User; owner |
| `country` | text | Required proposed |
| `city` | text | Required proposed |
| `street` | text | Required proposed |
| `building` | text nullable | Observed input |
| `postalCode` | text nullable | Preserve leading zeros |
| `createdAt, updatedAt` | timestamp | UTC |

Constraints/design: Owner index; no observed default-address switch or recipient name/phone on saved-address form. Do not invent required isDefault. Checkout asks recipient full name/phone/address separately; adapter must map deliberately.

### Category

- Basis: **OBSERVED values; proposed entity**.
- Purpose: Stable lookup for six observed category values and counts.
- API support: API-18–21; API-38–41; API-59 optional.

| Attribute | Logical type | Key, rule or meaning |
|---|---|---|
| `id` | opaque ID | PK |
| `slug` | text | Unique stable value: electronics/phones/fashion/home/beauty/sports |
| `label` | text | Display label |
| `active` | boolean | RECOMMENDED; lookup availability |
| `position` | integer nullable | Optional display order |

Constraints/design: Category counts derived from approved active-product scope, not stored as authoritative values. No category CRUD UI observed. Separate Subcategory/Brand entities are optional; current UI accepts free text.

### Product

- Basis: **OBSERVED fields; proposed structure**.
- Purpose: Catalog content and sellability.
- API support: API-18–23; API-25; API-38–42.

| Attribute | Logical type | Key, rule or meaning |
|---|---|---|
| `id` | opaque ID | PK |
| `categoryId` | opaque ID | FK Category |
| `name` | text | Required observed error |
| `shortDescription` | text | Required label observed in Quick Edit |
| `description` | text | Required label observed in Quick Edit |
| `price` | fixed-precision decimal | Regular price; nonnegative proposed |
| `discountPrice` | fixed-precision decimal nullable | Proposed final sale price, not amount off |
| `currency` | currency code | Proposed required; EGP versus $ display unresolved |
| `sku` | text | Requiredness/uniqueness unverified; recommend unique when present |
| `subcategory` | text nullable | Free text observed |
| `brand` | text nullable | Free text observed |
| `featured` | boolean | Create default false observed |
| `active` | boolean | Create default true observed |
| `archivedAt` | timestamp nullable | RECOMMENDED removal without historical loss |
| `createdAt, updatedAt` | timestamp | UTC; newest sort |
| `version` | integer | RECOMMENDED update conflict detection |

Constraints/design: Approve discountPrice ≤ price before enforcing; existing record violates it. Effective price is derived once and shared, never independently calculated by each module. Stock belongs to InventoryBalance below; a single product stock field can replace that entity in a simpler implementation. Do not duplicate writable stock sources.

### MediaAsset

- Basis: **OBSERVED images/upload controls; proposed storage**.
- Purpose: Gallery assets and staging metadata.
- API support: API-43–44; API-40–41.

| Attribute | Logical type | Key, rule or meaning |
|---|---|---|
| `id` | opaque ID | PK |
| `storageKey` | text | Unique provider-independent key |
| `publicUrl` | URL | Derived or stored safe delivery URL |
| `mimeType` | text | Validated PNG/JPEG/WEBP |
| `sizeBytes` | integer | Nonnegative bounded |
| `createdBy` | opaque ID nullable | FK User; admin |
| `state` | enum | staged/attached/retired RECOMMENDED |
| `createdAt` | timestamp | UTC |

Constraints/design: Do not infer storage provider. File deletion after references/retention checks only; validate bytes and MIME; optional width/height metadata. Existing remote URLs may require migration rather than storageKey if no managed-media service exists.

### ProductImage

- Basis: **OBSERVED ordered galleries; proposed association**.
- Purpose: Multiple images per product.
- API support: API-19; API-39–41.

| Attribute | Logical type | Key, rule or meaning |
|---|---|---|
| `productId` | opaque ID | PK part; FK Product |
| `mediaId` | opaque ID | PK part; FK MediaAsset |
| `position` | integer | Nonnegative; unique per product |
| `altText` | text nullable | RECOMMENDED accessibility metadata |

Constraints/design: Unique (productId, position); first position primary. Keep/reorder/remove list applied atomically with product update; avoid dangling image IDs.

### ProductTag

- Basis: **OBSERVED tags; proposed association**.
- Purpose: Tag values for one product without assuming tag-management UI.
- API support: API-19; API-38–41.

| Attribute | Logical type | Key, rule or meaning |
|---|---|---|
| `productId` | opaque ID | PK part; FK Product |
| `tag` | text | PK part; trimmed normalized membership |
| `position` | integer nullable | Optional deterministic display order |

Constraints/design: Unique product/tag; bounded string/count. A separate Tag entity is optional if later taxonomy management needs it.

### InventoryBalance

- Basis: **OBSERVED stock; proposed ownership model**.
- Purpose: Current availability; single balance per product.
- API support: API-18–19; API-28–29; API-34; API-37; API-40–41; API-52.

| Attribute | Logical type | Key, rule or meaning |
|---|---|---|
| `productId` | opaque ID | PK; FK Product |
| `availableQuantity` | integer | Nonnegative |
| `version` | integer | RECOMMENDED conditional decrement/update |
| `updatedAt` | timestamp | UTC |

Constraints/design: Atomic decrement only when sufficient stock. Cart quantity does not reserve stock by default. No warehouse, SKU variants, stock reservation UI or multi-location inventory was observed.

### InventoryMovement

- Basis: **RECOMMENDED**.
- Purpose: Audit and exactly-once order/cancellation stock effects.
- API support: API-34; API-37; API-41; API-52.

| Attribute | Logical type | Key, rule or meaning |
|---|---|---|
| `id` | opaque ID | PK |
| `productId` | opaque ID | FK Product |
| `orderId` | opaque ID nullable | FK Order for checkout/cancel/approved return |
| `quantityDelta` | integer | Signed change |
| `reason` | enum/text | order/adjustment/cancellation/approved_return |
| `operationKey` | text | Unique idempotent mutation reference |
| `actorId` | opaque ID nullable | FK User |
| `createdAt` | timestamp | UTC |

Constraints/design: Movement and balance update commit together; unique operation key prevents duplicate restoration. Return status alone must not imply saleable restock.

### Review

- Basis: **OBSERVED input/counts; proposed structure**.
- Purpose: User rating/comment per product.
- API support: API-22–23; API-18–19.

| Attribute | Logical type | Key, rule or meaning |
|---|---|---|
| `id` | opaque ID | PK |
| `productId` | opaque ID | FK Product |
| `userId` | opaque ID | FK User |
| `rating` | integer | 1–5 proposed; selection required observed |
| `comment` | text nullable until policy approved | Requiredness unverified |
| `createdAt, updatedAt` | timestamp | UTC |

Constraints/design: Product and user indexes. Recommend unique user/product for one review each only after policy approval. Verified-purchase requirement not observed. Aggregate average/count can be derived; cache updates must stay consistent. No review edit/delete admin UI found.

### WishlistItem

- Basis: **OBSERVED list/heart/remove controls; proposed structure**.
- Purpose: Saved product membership; separate Wishlist entity unnecessary for a single list.
- API support: API-24–26.

| Attribute | Logical type | Key, rule or meaning |
|---|---|---|
| `userId` | opaque ID | PK part; FK User |
| `productId` | opaque ID | PK part; FK Product |
| `createdAt` | timestamp | UTC |

Constraints/design: Unique user/product. Save out-of-stock products; validate again when adding to cart. Product archival should display unavailable or remove membership by explicit policy, not orphan records.

### Cart

- Basis: **OBSERVED**.
- Purpose: One current shopping intent per user.
- API support: API-27–34; API-53.

| Attribute | Logical type | Key, rule or meaning |
|---|---|---|
| `id` | opaque ID | PK |
| `userId` | opaque ID | FK User; unique active cart |
| `couponId` | opaque ID nullable | FK Coupon; intent only |
| `version` | integer | RECOMMENDED quote/update concurrency |
| `createdAt, updatedAt` | timestamp | UTC |

Constraints/design: No anonymous cart demonstrated; do not assume guest-cart merge requirement. Totals are authoritative computed values, not client-writable fields. Decide whether checkout deletes/reuses or archives the cart.

### CartItem

- Basis: **OBSERVED**.
- Purpose: Product quantity within cart.
- API support: API-27–30; API-34; API-53.

| Attribute | Logical type | Key, rule or meaning |
|---|---|---|
| `id` | opaque ID | PK |
| `cartId` | opaque ID | FK Cart |
| `productId` | opaque ID | FK Product |
| `quantity` | integer | ≥1; stock ceiling at mutation/checkout |
| `createdAt, updatedAt` | timestamp | UTC |

Constraints/design: Unique (cartId, productId). Unit price may be quoted as an expiring cache but must not be authoritative on final checkout. Parent ownership enforced for all item IDs.

### Coupon

- Basis: **INFERRED valid model; invalid code rejection OBSERVED**.
- Purpose: Discount configuration behind cart Apply.
- API support: API-31–34.

| Attribute | Logical type | Key, rule or meaning |
|---|---|---|
| `id` | opaque ID | PK |
| `codeNormalized` | text | Unique |
| `discountType` | enum | percentage/fixed RECOMMENDED choices; not observed |
| `value` | decimal | Nonnegative; bounds by type |
| `currency` | code nullable | Required for fixed currency discount |
| `minimumSubtotal` | decimal nullable | Policy unverified |
| `startsAt, expiresAt` | timestamp nullable | Optional eligibility window |
| `maxUses, maxUsesPerUser` | integer nullable | Optional limits |
| `active` | boolean | Policy flag |

Constraints/design: Successful coupon behavior and admin management not inspected. Define scope, stacking, shipping/tax effects, rounding and eligibility before implementation. No coupon CRUD baseline endpoint is proposed.

### CouponRedemption

- Basis: **RECOMMENDED if limited coupons approved**.
- Purpose: Record committed order usage, not just cart application.
- API support: API-34; API-37.

| Attribute | Logical type | Key, rule or meaning |
|---|---|---|
| `id` | opaque ID | PK |
| `couponId` | opaque ID | FK Coupon |
| `userId` | opaque ID | FK User |
| `orderId` | opaque ID | FK Order; unique per coupon/order |
| `discountAmount` | decimal | Immutable snapshot |
| `createdAt` | timestamp | UTC |

Constraints/design: Consume limits atomically on order commit. Decide whether cancellations release usage. Do not consume on repeated quote or failed checkout.

### Order

- Basis: **OBSERVED data; proposed structure**.
- Purpose: Historical transaction aggregate.
- API support: API-34–37; API-50–52; API-54–56.

| Attribute | Logical type | Key, rule or meaning |
|---|---|---|
| `id` | opaque ID | PK |
| `userId` | opaque ID nullable | FK User; nullable only for approved retention/deletion policy |
| `reference` | text | Unique immutable display reference; avoid 8-character collision assumptions |
| `customerNameSnapshot` | text | RECOMMENDED display fallback |
| `customerEmailSnapshot` | text nullable | RECOMMENDED restricted PII fallback; retention policy |
| `status` | enum | pending/confirmed/processing/shipped/delivered/cancelled/returned observed |
| `paymentMethod` | enum | cash baseline; stripe inferred |
| `paymentStatus` | enum | pending/paid/failed observed in filter |
| `subtotal, discountTotal, shippingTotal, taxTotal, total` | decimal amounts | Immutable calculated totals, currency-specific rounding |
| `currency` | code | Required proposed |
| `taxRateSnapshot` | decimal nullable | 14% displayed; exact policy approval needed |
| `couponCodeSnapshot` | text nullable | Preserve applied offer identity |
| `notes` | text nullable | Checkout optional notes; do not mix internal admin note |
| `createdAt, updatedAt` | timestamp | Placement and mutation |
| `version` | integer | RECOMMENDED transition concurrency |

Constraints/design: Amounts ≥0; total = subtotal − discount + shipping + tax under approved rounding; no client-provided totals. Separate financial versus fulfillment transitions. Payment fields can be a projection from PaymentRecord but must have one source of truth. Customer snapshot access restricted. Never hard-cascade on user/product deletion.

### OrderItem

- Basis: **OBSERVED**.
- Purpose: Immutable product/price snapshot.
- API support: API-34–37; API-51; API-55–56.

| Attribute | Logical type | Key, rule or meaning |
|---|---|---|
| `id` | opaque ID | PK |
| `orderId` | opaque ID | FK Order |
| `productId` | opaque ID nullable | FK Product; snapshot survives archival/removal |
| `productNameSnapshot` | text | Required proposed; fixes missing-label risk |
| `skuSnapshot` | text nullable | Historical SKU |
| `imageUrlSnapshot` | URL nullable | Optional stable asset reference |
| `quantity` | integer | ≥1 |
| `regularUnitPrice, effectiveUnitPrice, lineDiscount, lineTotal` | decimal | Calculated immutable amounts |

Constraints/design: Index orderId; productId/date reporting via order. Exact allocation of discounts/tax across lines requires policy. Keep original product name even when reference missing. Currency inherits order unless future multicurrency explicitly introduced.

### OrderShippingAddress

- Basis: **OBSERVED fields; proposed snapshot**.
- Purpose: Recipient/shipping snapshot independent of mutable saved addresses.
- API support: API-33–37; API-51.

| Attribute | Logical type | Key, rule or meaning |
|---|---|---|
| `orderId` | opaque ID | PK; FK Order |
| `fullName` | text | Checkout required observed |
| `phone` | text | Checkout required observed |
| `country` | text | Required marker; Egypt default |
| `city` | text | Required observed |
| `address` | text | Required observed; combined delivery address |
| `postalCode` | text nullable | Optional observed |
| `sourceAddressId` | opaque ID nullable | Optional FK Address; SET NULL rather than losing snapshot |

Constraints/design: Exactly one snapshot per order in proposed baseline. Encrypt/access-limit according to chosen platform policy; avoid full addresses in logs. Saved-address editing cannot alter historical delivery details.

### OrderStatusEvent

- Basis: **RECOMMENDED; status/note editor OBSERVED**.
- Purpose: Transition history and accountability.
- API support: API-37; API-52.

| Attribute | Logical type | Key, rule or meaning |
|---|---|---|
| `id` | opaque ID | PK |
| `orderId` | opaque ID | FK Order |
| `fromStatus, toStatus` | enum | Observed status vocabulary |
| `actorId` | opaque ID nullable | FK User; optional system actor |
| `note` | text nullable | Admin textarea meaning inferred as note |
| `operationKey` | text nullable | Unique mutation/idempotency reference |
| `createdAt` | timestamp | UTC |

Constraints/design: Append-only history with order mutation; approved transition matrix enforced in service. User-facing and internal notes need separate visibility. No history UI was inspected.

### PaymentRecord

- Basis: **OBSERVED payment fields; proposed entity**.
- Purpose: Financial state separated from fulfillment.
- API support: API-34–36; API-50–56; API-60–61 optional.

| Attribute | Logical type | Key, rule or meaning |
|---|---|---|
| `id` | opaque ID | PK |
| `orderId` | opaque ID | FK Order |
| `method` | enum | cash; stripe only if approved |
| `status` | enum | pending/paid/failed observed |
| `amount` | decimal | Expected/order amount; authoritative |
| `currency` | code | Must match order |
| `providerReference` | text nullable | Optional unique provider identifier |
| `paidAt` | timestamp nullable | Settlement time if known |
| `createdAt, updatedAt` | timestamp | UTC |

Constraints/design: One cash record can support baseline; multiple attempts only if online provider approved. Do not store raw card data. Define cash collection and failed/returned handling. No refund schema mandated by observed UI.

### PaymentProviderEvent

- Basis: **RECOMMENDED optional**.
- Purpose: Deduplicate and audit provider notifications.
- API support: API-61 optional.

| Attribute | Logical type | Key, rule or meaning |
|---|---|---|
| `provider, providerEventId` | text | Composite PK or unique constraint |
| `paymentId` | opaque ID nullable | FK PaymentRecord after resolution |
| `payloadDigest` | text | Optional verification/audit without full sensitive payload |
| `processedAt` | timestamp nullable | Exactly-once application marker |
| `receivedAt` | timestamp | UTC |

Constraints/design: Verify signature before persistence/use; duplicate event returns safe acknowledgement. Amount/currency/order must match known transaction. Retention of raw payload requires explicit privacy policy.

### NewsletterSubscription

- Basis: **INFERRED**.
- Purpose: Subscription intent suggested by home form.
- API support: API-57–58.

| Attribute | Logical type | Key, rule or meaning |
|---|---|---|
| `id` | opaque ID | PK |
| `emailNormalized` | text | Unique |
| `status` | enum | pending/subscribed/unsubscribed proposed |
| `consentAt` | timestamp nullable | Consent policy |
| `unsubscribeTokenDigest` | secret text nullable | Restricted token |
| `createdAt, updatedAt` | timestamp | UTC |

Constraints/design: No actual subscription/double-opt-in/unsubscribe screen tested. Do not automatically subscribe registered customers.

### IdempotencyRecord

- Basis: **RECOMMENDED**.
- Purpose: Prevent duplicate checkout and consequential repeated mutations.
- API support: API-34; API-37; API-52; API-60 optional.

| Attribute | Logical type | Key, rule or meaning |
|---|---|---|
| `actorId, operation, key` | opaque/text | Composite unique scope |
| `requestHash` | text | Detect key reuse with changed input |
| `resourceId` | opaque ID nullable | Result order/mutation reference |
| `state` | enum | in_progress/completed/failed; retry semantics explicit |
| `responseStatus` | integer nullable | Optional safe cached response status |
| `expiresAt, createdAt` | timestamp | Retention window |

Constraints/design: Commit result reference with order. Concurrent same-key requests must not create separate orders; no full response PII cache required. Timeout is not proof of failure.

### AuditEvent

- Basis: **RECOMMENDED**.
- Purpose: Sensitive admin changes and troubleshooting.
- API support: API-41–42; API-48–49; API-52; API-62.

| Attribute | Logical type | Key, rule or meaning |
|---|---|---|
| `id` | opaque ID | PK |
| `actorId` | opaque ID nullable | FK User or preserved system actor |
| `action` | text | Role/product/order action |
| `targetType, targetId` | text/opaque ID | Logical reference; generic target cannot always be relational FK |
| `safeChangeSummary` | structured value | Allowlisted fields, no secrets/PII payload |
| `requestId` | text nullable | Trace correlation |
| `createdAt` | timestamp | UTC |

Constraints/design: Append-only role/stock/status/deactivation events; restrict read access and define retention. Do not duplicate credentials, addresses, tokens or full profile bodies.

## Relationships and cardinalities

| Relationship | Cardinality | Behavior |
|---|---|---|
| User → Address | 1 to 0..many | Owned mutable saved addresses |
| User → Session/AuthChallenge/ExternalIdentity | 1 to 0..many | Auth mechanisms conditional on selected design |
| Category → Product | 1 to 0..many; product one category proposed | No observed multi-category product selector |
| Product → ProductImage → MediaAsset | Product 0..many images; asset one/many associations by approved reuse policy | Ordered gallery; require minimum image count only after UI/business rule confirmation |
| Product → ProductTag | 1 to 0..many | Unique tag membership |
| Product → InventoryBalance | 1 to 1 proposed | Can be embedded stock instead; never two writable sources |
| Product/User → Review | Each 1 to 0..many | User/product uniqueness policy open |
| User/Product → WishlistItem | Each 1 to 0..many | Composite uniqueness |
| User → Cart → CartItem → Product | User at most one active cart; cart 0..many items | Cart item unique product per cart |
| Cart → Coupon | Many carts to optional coupon | Applied intent, reevaluated on checkout |
| User → Order | 1 to 0..many | Snapshot survives account deactivation |
| Order → OrderItem | 1 to 1..many | No empty committed order |
| OrderItem → Product | Many to optional live product | Immutable name/price still present |
| Order → OrderShippingAddress | 1 to 1 | Separate delivery snapshot |
| Order → PaymentRecord | 1 to 1 baseline; 1..many attempts optional | Financial state independent of status |
| Order → OrderStatusEvent/InventoryMovement | 1 to 0..many | Audited exactly-once side effects |
| Coupon/User/Order → CouponRedemption | 1 to 0..many each | Usage counted on commit |

## Preliminary ERD

The model is split into three diagrams for readability. Repeated entity names represent the same logical records. All structures are proposed; optional recommendation entities are labeled in the text above.

### Identity and catalog

```mermaid
erDiagram
  User ||--o{ Address : owns
  User ||--o{ Session : authenticates
  User ||--o{ AuthChallenge : verifies
  User ||--o{ ExternalIdentity : links
  Category ||--o{ Product : classifies
  Product ||--o{ ProductImage : displays
  MediaAsset ||--o{ ProductImage : supplies
  Product ||--o{ ProductTag : tags
  Product ||--|| InventoryBalance : stocks
```

### Shopping and reviews

```mermaid
erDiagram
  User ||--o{ Review : writes
  Product ||--o{ Review : receives
  User ||--o{ WishlistItem : saves
  Product ||--o{ WishlistItem : referenced
  User ||--o| Cart : owns_active
  Cart ||--o{ CartItem : contains
  Product ||--o{ CartItem : selected
  Coupon o|--o{ Cart : applied
```

### Orders and financial records

```mermaid
erDiagram
  User o|--o{ Order : places
  Order ||--|{ OrderItem : snapshots
  Product o|--o{ OrderItem : references
  Order ||--|| OrderShippingAddress : ships_to
  Order ||--|{ PaymentRecord : records
  Order ||--o{ OrderStatusEvent : transitions
  Order ||--o{ InventoryMovement : affects
  Product ||--o{ InventoryMovement : changes
  Order ||--o{ CouponRedemption : uses
  Coupon ||--o{ CouponRedemption : redeemed
```

User references on inventory/status actors and coupon redemptions, optional provider-event links, audit and idempotency records are omitted from diagrams to keep them readable; the dictionary specifies them.

## Suggested schema organization and ownership

| Logical namespace | Data | Coordination boundary |
|---|---|---|
| Identity | User, Session, AuthChallenge, ExternalIdentity | Owns roles, credentials and revocation; profile writes use allowlist |
| Profiles | Address; profile projection of User | No separate duplicate user table |
| Catalog | Category, Product, MediaAsset, ProductImage, ProductTag | One definition of effective price and media association |
| Inventory | InventoryBalance, optional InventoryMovement | Only authoritative stock writer; checkout/status transitions coordinate |
| Engagement | Review, WishlistItem | Depends on user/product identity; no mutation of catalog price/stock |
| Shopping | Cart, CartItem, Coupon intent | Current intent, not historical sales record |
| Promotions | Coupon, CouponRedemption | Eligibility and atomic usage accounting |
| Orders | Order, OrderItem, OrderShippingAddress, OrderStatusEvent | Immutable snapshots plus controlled status mutations |
| Payments | PaymentRecord, optional PaymentProviderEvent | Financial authority; no raw payment credentials |
| Communications/platform | NewsletterSubscription, IdempotencyRecord, AuditEvent | Optional delivery and cross-cutting safety/diagnostics |

These are logical ownership boundaries, not instructions to create separate databases or services. Keep checkout consistency achievable in the selected persistence engine. If a developer implements an admin interface, it should call the owning domain service rather than write another module's data directly.

## Constraints, indexes and calculations

- Unique normalized email; provider/subject; product SKU when non-null if approved; category slug; wishlist user/product; cart user-active constraint; cart/product; order reference; coupon code; redemption coupon/order; idempotency actor/operation/key; provider event ID.
- Foreign-key-equivalent checks for every owned relation. Restrict product/user hard deletion where history depends on them; preserve snapshots. CASCADE may fit cart items when a cart is intentionally retired, never order history by accident.
- Nonnegative fixed-precision money; explicit currency; positive quantities; nonnegative stock; rating 1–5. Price precision/range and tax rounding need agreement. Avoid binary floating-point authoritative totals.
- Index owned address/cart/wishlist/history access by user; public products by active/category/createdAt and approved price sort; admin search strategy chosen by actual data/query needs. Reviews index product/time; orders index user/time and admin status/payment/date. Composite indexes should follow measured query patterns, not blindly cover every combination.
- Rating average/count, category counts, dashboard summaries and cart totals are derived. If cached, define invalidation and rebuild paths. Analytics must distinguish order units from number of lines/orders and specify whether cancelled/returned/unpaid records contribute.
- `itemCount` is ambiguous: number of lines or total units. The observed cart badge tracked units, while order history says item(s). Expose both `lineCount` and `unitCount` if ambiguity affects the UI; settle adapter mapping.
- Avoid accepting mutable totals or arbitrary status/role fields. Save actual tax/shipping/coupon calculations as order snapshots so future policy changes do not rewrite history.

## Transaction and concurrency boundaries

1. Add/update cart: lock/conditional-update cart version as appropriate, enforce unique product line, validate quantity and refresh quote. No inventory reservation is presumed.
2. Order creation: idempotency lookup; owned cart snapshot; stock conditional decrement; order/address/line/payment creation; coupon redemption; cart clearing/version update; commit atomically. If cross-store, an explicit reliable compensation design is necessary; it is not assumed here.
3. Cancellation/status change: compare current version/status; enforce transition; write event; update order; issue one permitted stock movement; commit. Financial refunds/return condition inspection are outside observed baseline.
4. Admin stock edit: record absolute desired balance and a corresponding delta with actor/version; do not overwrite concurrent checkout decrement.
5. Role/deactivation: enforce safeguards and session revocation together; ensure current permission checks do not trust stale client role.
6. Media: stage uploads then associate in committed product update; asynchronously retire unreferenced assets. Mail and provider side effects should be retry-safe after data commit.

## Data retention and privacy

Operational contact/address data should be accessible only to owners and authorized order administrators. Avoid reproducing production-like test data in seed files/reports. Store credential/challenge digests, not raw secrets. User erasure, audit retention, order-retention periods and access logging need training-owner policy; none was discovered from the reference UI. Product archival must not erase item names, amounts or addresses in existing orders. No jurisdiction-specific legal retention requirement is inferred.

## Open design decisions

Currency; sale-price invariant; tax precision and allocation; shipping threshold equality; coupon model/usage/restoration; customer/admin purchasing policy; email verification enforcement; review eligibility/duplicate policy; anonymous carts; whether address defaults/edit/delete are in scope; new-order and return rules; COD settlement; global versus filtered metrics; deletion/archival retention; session transport; media contract; Google/Stripe/newsletter scope.

## API coverage reconciliation

Identity API-01–11 maps to User/Session/AuthChallenge/ExternalIdentity. Profiles API-12–17 maps to User/Address. Catalog API-18–21 maps to Product/Category/ProductImage/MediaAsset/ProductTag/InventoryBalance. Reviews API-22–23 and wishlist API-24–26 map to their membership records. Cart API-27–32 maps to Cart/CartItem/Coupon. Quote/order API-33–37 maps to inventory plus immutable Order/OrderItem/OrderShippingAddress/PaymentRecord and optional idempotency/redemption records. Admin product/media API-38–44 and admin users API-45–49 reuse the same domain data. Admin orders API-50–52 maps to Order/payment/status history/inventory. Admin carts API-53 reads Cart. Analytics API-54–56 derives from orders/lines/users/products. Newsletter API-57–58 is inferred/recommended. Category API-59 reuses Category; optional payments API-60–61 use PaymentRecord/PaymentProviderEvent; audit API-62 uses AuditEvent. No endpoint requires an unmodeled persistent object; theme/search expansion/settings placeholders have no mandatory persistence.