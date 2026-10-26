# Backend architecture

The backend is one Node.js / Express.js REST API with MongoDB/Mongoose, organized into MVC modules.

```text
index.js              server entry
app.js                Express app and global middleware
DB/                   MongoDB connection
config/               external service configuration
models/               Mongoose schemas
controllers/          request handlers and business logic
routes/               Express routers
middleware/           authentication, authorization, validation and errors
validation/           Joi schemas
utils/                shared pricing, mail and image helpers
tests/                automated tests
docs/                 technical API and data model documentation
```

## Modules

- **Identity:** users, OTP verification, JWT/session rules, roles and profile/address access.
- **Catalog:** products, category, search, reviews, images and product administration.
- **Cart and inventory:** owned carts, wishlist, coupons, stock checks and pricing totals.
- **Orders and payments:** checkout, immutable snapshots, cancellation, payment events and notifications.
- **Administration and analytics:** authorized user/order views, status changes and aggregate reporting.

Define one authoritative implementation for pricing and stock mutation. Admin endpoints must call the same underlying domain services as storefront endpoints; do not maintain duplicate sources of truth. Order items and shipping addresses must preserve historical snapshots.

## Requirements references

The four files in [docs/reference](reference/) describe the reference storefront and admin interfaces, proposed endpoints and logical data structures. They are technical **drafts based on UI inspection**, not verified documentation of the existing server. Any discrepancies with training instructions are tracked in [technical decisions](DECISIONS.md).
