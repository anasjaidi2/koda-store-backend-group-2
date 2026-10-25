# Architecture decisions — approval required

The following issues are intentionally open. Do not assume a proposed resolution is already approved.

## ADR-001 — Stock in cart and checkout (BLOCKING)
The training document says adding to cart immediately reduces stock, but its order transaction instructions also describe stock deduction at checkout. Naively implementing both deducts stock twice.

**Proposal:** treat cart-stock reduction as a reservation, and have checkout atomically convert the reservation into a sale *without another deduction*. Define cart expiry, removal, cancellation, concurrency and retry rules. Confirm with instructor before implementing stock mutations.

## ADR-002 — Pricing and currency
Training specifies EGP, VAT 14% on subtotal, shipping 50 EGP or free when subtotal >= 1000 EGP, and static coupons SAVE10, SAVE20, SAVE50, SAVE80 and OFF50. UI observations include currency symbols inconsistent with EGP and one product price discrepancy. Decide order of discount/tax/shipping calculations, rounding and effective price.

## ADR-003 — Canonical HTTP routes
Training API tables contain inconsistent paths; website analysis proposes `/api/v1` endpoints, not verified reference backend paths. Adopt one consistent routing plan and document any aliases.

## ADR-004 — Product deletion and images
Training describes Cloudinary image deletion on product removal; order history must retain item snapshots. Decide archive-versus-delete and image cleanup policy.

## ADR-005 — Scope
Training specifically includes Stripe test payments, OTP/email notification, and dashboard aggregation. Google sign-in, newsletter persistence, category CRUD and settings are not confirmed baseline requirements.

## ADR-006 — Trainer evaluation
Published weights in training PDF sum to 90%, not 100%. Confirm official scoring with instructor. The team management workbook uses a separate 5-criterion rubric.

## ADR-007 — OTP registration lifecycle
Define expiry, hashed OTP storage, retries, resend limits, temporary registration data, and duplicate-email protections.

## Resolution process
Record decision, date, rationale, affected modules and instructor confirmation where applicable. Changes to contracts must be communicated to all teams.
