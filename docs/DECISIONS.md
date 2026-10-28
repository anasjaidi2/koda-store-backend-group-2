# Technical Architecture Decisions

This document records the shared technical decisions for Koda Store. The official backend training requirements are the primary reference; the storefront and dashboard are used to identify additional functionality actually needed by the application.

## ADR-001 — Cart and Stock Management

**Status:** Agreed — Issues #1 and #21

### Stock Rules
- Each customer has a persistent Cart; its items remain saved across sessions.
- Adding a Product to the Cart reduces its available stock immediately.
- Increasing an item's quantity deducts only the additional units.
- Decreasing an item's quantity restores the difference.
- Removing an item or clearing the Cart restores its reserved stock.
- Successful Checkout converts the reserved Cart items into an Order; stock is **not deducted again**.
- Cancelling an eligible Order restores its stock **once**.

### Consistency and Scope
- Reject quantities greater than available stock; stock must never become negative.
- Use safe database updates and ensure failed operations do not leave incorrect stock or Order data.
- No reservation-expiration timer, extension process, or background cleanup worker is required.
- **Known limitation:** an abandoned Cart can keep stock reserved until its items are changed or cleared.
- Cart (#20), Inventory (#21), Checkout (#25), and Cancellation (#26) must apply the same rules.

## ADR-002 — Pricing, Tax, Shipping and Coupons

**Status:** Agreed — Issue #8

### Product Prices
- Currency: **EGP**.
- `price` is the original Product price.
- `discountPrice` is the final sale price, not the amount discounted.
- If `discountPrice` is missing, `null`, or `0`, use `price`.
- A positive `discountPrice` must not exceed `price`.
- Reject negative or invalid monetary amounts.

### Tax and Shipping
- VAT is **14% of the Cart subtotal**.
- Shipping costs **50 EGP** when subtotal is below **1,000 EGP**.
- Shipping is **free** when subtotal is **1,000 EGP or more**.
- Determine free-shipping eligibility using the subtotal **before coupon discounts**.
- Shipping is not included in the VAT calculation.

### Coupons
- `SAVE10`: 10% off subtotal.
- `SAVE20`: 20% off subtotal.
- `SAVE50`: 50% off subtotal.
- `SAVE80`: 80% off subtotal.
- `OFF50`: 50 EGP off subtotal.
- Allow one coupon per Cart at a time. Coupon discount cannot exceed subtotal.

### Calculation Order
1. `effectivePrice = discountPrice > 0 ? discountPrice : price`.
2. `subtotal = sum(effectivePrice × quantity)`.
3. `shipping = subtotal >= 1000 ? 0 : 50`.
4. `tax = subtotal × 0.14`.
5. `discount = coupon discount calculated from subtotal`.
6. `total = subtotal + shipping + tax - discount`.

Use the same server-side calculation for Cart (#22) and Checkout (#25). Do not trust amounts submitted by the frontend.

### Rounding Convention
- Represent and display monetary totals to **two decimal places** in EGP.
- Round the calculated tax, coupon discount, and final amount to two decimal places using ordinary decimal half-up rounding.
- This is the team's implementation convention; the training material does not specify its precise rounding method.

### Example
For a subtotal of **699.98 EGP**:

| Component | No coupon | `SAVE10` |
|---|---:|---:|
| Subtotal | 699.98 | 699.98 |
| Shipping | 50.00 | 50.00 |
| VAT (14%) | 98.00 | 98.00 |
| Coupon discount | 0.00 | 70.00 |
| **Total** | **847.98** | **777.98** |

## ADR-003 — Shared HTTP API Contract

**Status:** Working agreement — Issue #7

- Use `/api/v1` as the base URL.
- Follow the endpoint families in the training requirements: `/auth`, `/users`, `/products`, `/carts`, `/orders`, `/wishlists`, and `/admin` as applicable.
- Correct obvious route inconsistencies in the reference material; add other endpoints only when needed by the actual Koda frontend.
- Return consistent success/error JSON, including pagination metadata for paginated endpoints.
- Validate inputs, derive the current user from verified authentication, and enforce admin-only access on admin routes.
- The endpoint details live in `docs/API_CONTRACT_DRAFT.md`; update that document as working routes are implemented. No separate proposal-and-approval process is required for ordinary implementation details.

## ADR-004 — Product Deletion and Cloudinary Images

**Status:** Agreed — Issue #8

### Product Deletion
- Only an authenticated **admin** can delete a Product.
- Product deletion must remove the Product document from MongoDB and its associated images from Cloudinary, as required by the training project.
- Store the Cloudinary `public_id` alongside each image URL so images can be identified for removal.
- Handle failures from MongoDB or Cloudinary explicitly; do not report complete success when only one part was removed.
- An archival or recovery service is not required unless the actual frontend needs it.

### Historical Orders
- Orders must save snapshots of purchased item names, prices, quantities, and relevant image information.
- Removing a Product must not delete past Orders or erase their saved item information.
- Historical Orders must remain readable even if the original Product no longer exists.

### Ownership
- **#17:** Admin Product CRUD and deletion.
- **#18:** Cloudinary image upload and removal.
- **#25:** Order item snapshots.

## ADR-005 — Integrations in Scope

**Status:** Required by training scope

- Implement **Stripe test-mode payments**, email OTP/verification, order/status emails, Cloudinary product images, and admin analytics as described in the training requirements.
- Features not included in the training requirements should be added only if the real storefront or dashboard needs them.
- Do not introduce extra services, approval chains, or architectural complexity without a clear need.

## ADR-006 — OTP and Temporary Registration Data

**Status:** Implementation guidance — Issues #11 and #12

- OTP values must expire and must not be returned in normal API responses.
- Registration and password-recovery flows must verify the supplied code before taking the protected action.
- Never store a customer's plaintext password in temporary `userData`; store a password hash if temporary registration data must include a password.
- Hashing OTP codes before storing them is recommended and should be handled by the OTP generation/verification implementation.
- Keep the OTP **model definition** in #9 separate from registration/verification behavior in #11 and password recovery in #12.
- No complex resend, attempt-tracking, or background lifecycle framework is required for the simplified training scope.

## ADR-007 — Reviews and Wishlist Data Ownership

**Status:** Agreed — Issues #16 and #23

- Store Product reviews inside the **Product document**. Allow no more than one review by the same user for the same Product.
- Maintain the Product's average rating and review count consistently.
- Use **one canonical Wishlist model**, with one Wishlist per User and references to saved Products.
- Do not maintain a second independently updated copy of Wishlist items inside the User document.

## ADR-008 — Native ES Modules

**Status:** Agreed — matching the instructor's demonstrated module system

- The backend uses native ES Modules (`"type": "module"` in `package.json`).
- Use `import` / `export`, not CommonJS `require()` / `module.exports`, in JavaScript application code, scripts, and tests.
- Include `.js` extensions in relative import paths.
- Preserve existing application behavior during the module-system transition; members with ongoing work should sync the updated `test` branch and adapt their own imports/exports.

These shared rules should be applied consistently by the relevant feature owners. Keep tests focused on core behavior, with automated coverage for important authentication, stock, pricing, checkout, and payment paths.
