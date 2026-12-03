# Shared API Contract — Working Guide

This guide coordinates development across WP1–WP5. The official backend training requirements are the reference; [DECISIONS.md](DECISIONS.md) records resolved ambiguities. This guide is a **working contract**, not a claim that all routes have been implemented, and does not require a separate proposal/approval step for ordinary changes.

**Prefix:** `/api/v1`

## Route families

| Family | Typical operations | Main Issues |
|---|---|---|
| `/auth` | Register/send OTP, verify OTP, login, logout, current user, forgot-password OTP | #10–#12 |
| `/users` | User management (admin), customer profile/addresses where appropriate | #13, #30 |
| `/products` | Product listing, search, details and reviews | #15, #16 |
| `/admin/products` | Product create/update/delete and admin listing | #17, #19 |
| `/carts` | Get Cart, add/update/remove/clear items, apply/remove coupon | #20–#22 |
| `/wishlists` | User Wishlist read/add/remove/clear | #23 |
| `/orders` | Checkout, customer history/details/cancel | #25, #26 |
| `/admin` | Admin carts/wishlists, users, orders and dashboard analytics | #24, #30–#33 |
| Payment routes | Stripe PaymentIntent and verified webhook; exact route set by #27 | #27 |

Use the route names from the training document as the default. Correct obvious training-document typos (notably admin Order endpoints incorrectly labeled as Cart/dashboard endpoints). Do not introduce alternate `/me/cart` or `/me/wishlist` families as separate backends unless frontend integration actually requires an alias.

## Authentication example

**POST** `/api/v1/auth/login`

```json
{"email":"user@example.com","password":"examplePassword123"}
```

Example success (`200`):

```json
{"data":{"user":{"id":"123","email":"user@example.com","role":"customer"},"accessToken":"<JWT_ACCESS_TOKEN>"}}
```

Example bad credentials (`401`):

```json
{"error":{"code":"INVALID_CREDENTIALS","message":"Invalid email or password"}}
```

**GET** `/api/v1/auth/me` requires `Authorization: Bearer <accessToken>` and returns the current user's safe details; **POST** `/api/v1/auth/logout` follows the team's JWT design. Never reveal passwords, password hashes, OTP values or credentials. Invalid or expired JWTs yield `401`; authenticated users lacking permission yield `403`. Do not trust client-submitted user IDs or amounts.

## Common response conventions

- Success: `{"data": ...}`; errors: `{"error":{"code":"...","message":"..."}}`.
- Use Joi for input validation. For invalid fields use `422` and optionally `error.fields`.
- Lists can include `meta: {"page":1,"limit":12,"total":100,"totalPages":9}`; count only matching records and return `[]` for empty results.
- Use consistent status codes and avoid leaking internal errors.
- Prefer one simple route per behavior. Add frontend-only reads only when demonstrated to be necessary.

## Model ownership and coordination

| Data or feature | Owner (Issue) | Important coordination |
|---|---|---|
| User and OTP models | Anmar (#9) | Youssef (#10–#12), Aya (#13) |
| Product model | Amr (#14) | Amr (#16 embedded reviews), Aya (#17/#18), Habiba (#20/#21) |
| Cart model / CRUD | Habiba (#20) | Shared with her #21 stock and #22 pricing; Anmar (#25 checkout) |
| Wishlist model | Mai (#23), with Anas supporting kickoff | Habiba (#24 admin reads) |
| Order model / checkout | Anmar (#25) | Aya (#26), Stripe (#27), Habiba (#21/#22), Youssef (#28) |
| Admin orders and analytics | Anas (#31/#32), unassigned (#33) | Order and User owners |

Current team assignments are recorded in [TEAM.md](TEAM.md); task targets are in [DELIVERY_PLAN.md](DELIVERY_PLAN.md). Aya owns media (#18), Habiba owns Cart (#20), Mai focuses on Wishlist (#23) after her exams, and Anas coordinates purchase-flow checks (#29).

Reviews are **embedded in Product**, not a standalone Review collection. Inventory, coupon/pricing and payment do **not** require separate database collections merely because there are separate Issues. Wishlist has one canonical collection; do not duplicate independently updated product lists in User.

## Agreed behavior

- Stock deducts when added to Cart; quantity decreases/removals return it; checkout does not deduct twice; eligible cancellation restores once. No reservation TTL worker is required (known abandoned-cart limitation).
- Currency EGP; shipping, VAT, coupon sequence and rounding follow [DECISIONS.md](DECISIONS.md).
- Admin Product deletion removes Product and Cloudinary media, while historical Order snapshots remain readable.
- Stripe operates in test mode; verify webhook signatures; Nodemailer sends OTP and Order notifications.

Each owner updates the relevant contract example when a route is implemented or deliberately changed. Keep this document concise and consistent with working code.
