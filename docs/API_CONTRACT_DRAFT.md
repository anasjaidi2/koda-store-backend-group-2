# Proposed API contracts — draft

The [training document](reference/) defines an API outline and required workflows. The website analysis supplies a second, more detailed proposed API inventory in [KODA_API_REQUIREMENTS.md](reference/KODA_API_REQUIREMENTS.md).

These are **drafts**, not verified implementation details of the reference server. Before feature routes merge, approve ADR-003 and ensure controllers/models use one contract.

Suggested base prefix: `/api/v1`.

Domain families:
- Authentication and profiles: `/auth`, `/me`
- Public catalog, reviews: `/products`, `/categories`
- Wishlist and shopping cart: `/me/wishlist`, `/me/cart`
- Checkout and user orders: `/orders`, `/me/orders`
- Admin products/users/orders/carts/analytics: `/admin/*`

## Shared response conventions
Return consistent JSON for success and errors. Pagination metadata must include filtered totals. Derive user identity from validated authentication rather than client-provided IDs. Do not return password hashes or OTP secrets.

Stock reservation versus checkout deduction, coupon/tax precedence, order transitions and payment states remain open decisions.
