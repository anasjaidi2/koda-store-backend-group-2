# Technical architecture decisions — pending approval

These are domain and API choices that affect Koda Store correctness. Proposed resolutions are not yet approved.
## ADR-001: Cart Reservation and Stock Management

**Status:** Proposed — Pending Trainer and Team Approval

## Context

The training documentation specifies stock deduction when adding items to the cart and also during order creation. Applying both independently could deduct stock twice. A clear reservation policy is needed to prevent overselling and keep inventory consistent.

## Proposed Decision

- **Cart Persistence:** Cart items remain saved in the database across sessions, even if the user closes the website.
- **Stock Reservation:** Adding an item reserves its quantity by reducing available stock. Updating quantities adjusts the reservation by the difference only.
- **Reservation Expiration:** Reservations expire after an agreed period. Expired reservations release stock, but cart items remain visible temporarily.
- **Checkout:** If checkout starts before expiration, the reservation is extended for an agreed period. Successful checkout converts the reservation into an order allocation without deducting stock again.
- **Expired Reservations:** Before checkout, the system rechecks availability and creates a new reservation if enough stock remains. Otherwise, checkout is blocked for the unavailable quantity.
- **Cart Cleanup:** Inactive carts may be deleted after an agreed period. Carts involved in an active checkout must not be deleted automatically.
- **Removal and Cancellation:** Removing cart items, clearing the cart, or cancelling an eligible order must restore stock exactly once when applicable.

## Consistency Requirements

Inventory updates must be atomic, and available stock must never become negative. Concurrent checkout, reservation expiration, or retries must not cause duplicate stock deductions or restorations. Failed database transactions must roll back consistently, and payment failures must not cause inconsistent inventory states.

## Open Questions

1. What should the reservation and checkout extension periods be?
2. How long should an inactive cart be retained?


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
