# Technical architecture decisions — pending approval

These are domain and API choices that affect Koda Store correctness. Proposed resolutions are not yet approved.

## ADR-001 — Inventory changes in cart vs checkout (BLOCKING)
Training instructions describe stock reduction at cart add and stock deduction during order checkout, which would double-decrement stock if both are implemented naively.

**Proposed approach:** cart-side reduction is a reservation, and checkout converts it into a sale without deducting again. Define expiration, removal, cancellation, concurrency, retry and rollback policy; obtain domain approval before stock mutation code.

## ADR-002 — Price, tax and shipping calculation
Training specifies EGP, 14% VAT, 50 EGP shipping (free at 1000 EGP threshold) and coupons SAVE10, SAVE20, SAVE50, SAVE80, OFF50. Reference UI contains an inconsistent price and currency display. Define effective price, discount/tax order, eligibility and rounding.

## ADR-003 — Canonical HTTP contract
Training API paths and inspected UI requirements use different conventions. Agree on /api/v1 paths, response envelope, pagination, error codes, and any supported aliases.

## ADR-004 — Product removal and media
Choose product archival vs deletion and media cleanup behavior. Historical orders must preserve product snapshots and not become corrupt when catalog content changes.

## ADR-005 — Integrations in scope
Training includes Stripe test mode, email OTP/updates, and analytics aggregation. Google login, newsletter persistence, category CRUD and editable settings are not demonstrated baseline flows in the inspected applications.

## ADR-006 — OTP lifecycle
Decide expiration, hashed challenge storage, retry/resend limits, temporary registration data and replay/duplicate protections.

Any decision must be reflected consistently in controllers, Mongoose schemas, Joi validation and automated tests.
