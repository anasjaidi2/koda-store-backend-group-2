# Backend Architecture

One Node.js / Express REST API with MongoDB/Mongoose, using simple MVC-style modules.

**Module system:** Native ES Modules (`"type": "module"`). Use `import` and `export` in JavaScript files; relative imports must include `.js` (for example, `import app from './app.js'`). Do not introduce `require()` or `module.exports` in new application code.

```text
index.js       server entry
app.js         Express application and middleware
DB/            MongoDB connection
config/        external service setup (as needed)
models/        Mongoose schemas
controllers/   route handlers and application logic
routes/        Express routers
middleware/    auth, validation and errors
validation/    Joi rules
utils/         shared helpers (as needed)
tests/         focused automated tests
docs/          agreed contracts and instructions
```

Folders may be populated incrementally. Do not create empty layers or microservices only to match a diagram.

## Work Packages

- **WP1:** User/OTP, login, JWT/admin authorization, registration, password recovery, profile and addresses.
- **WP2:** Product catalog, embedded reviews, admin Product CRUD and Cloudinary images.
- **WP3:** Cart, inventory, pricing/coupons, canonical Wishlist, admin Cart/Wishlist reads.
- **WP4:** Order/checkout, cancellation, Stripe test payments, email notifications and purchase-flow checks.
- **WP5:** Admin User/Order management, status updates, analytics and practical integration checks.

## Shared implementation rules

- Keep one source of truth for Products, pricing, Cart stock updates, Order snapshots and Wishlist.
- Cart add reserves stock; checkout must **not** deduct it again; cancellation restores it once.
- Product reviews are embedded in Product; Wishlist uses one separate canonical model.
- Historical Orders retain purchased-item and shipping-address snapshots.
- JWT and role/ownership checks protect privileged routes.
- Keep integrations within the official training scope; no extra architecture approval chain.

For exact shared behavior see [DECISIONS.md](DECISIONS.md). For routes see [API_CONTRACT_DRAFT.md](API_CONTRACT_DRAFT.md). Older UI analysis is [archived reference material](reference/README.md), **not a specification**.
