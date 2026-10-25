# Testing and definition of done

## Baseline
- Each endpoint has a positive/negative case and appropriate HTTP status.
- All authenticated endpoints enforce JWT validity; admin endpoints enforce admin role.
- Owner-only operations reject cross-user access.
- Joi rejects malformed input, invalid quantities and unsupported enum values.
- Money calculations match approved VAT/shipping/coupon rules.
- Stock mutations cannot double deduct, oversell, or restore twice.
- Checkout transaction rollback leaves no partial orders or broken cart state.
- Stripe webhook signatures are checked; duplicate webhooks are safe.
- Cloudinary uploads validate type and size, and image updates maintain associations.
- Dashboard aggregations document inclusion of cancelled/returned/unpaid orders.
- PRs reference their issue, include tests and pass CI.

## Initial smoke test
The starter repository currently provides `GET /api/v1/health` and a Node test. Feature-specific tests are work-package tasks.
