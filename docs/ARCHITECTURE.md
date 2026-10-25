# Backend architecture

The training requires a single Node.js/Express REST API backed by MongoDB/Mongoose, organized with MVC.

```text
index.js              server entry
app.js                Express app and global middleware
DB/                   MongoDB connection
config/               configuration for external services
models/               Mongoose schemas
controllers/          request handlers and domain logic
routes/               Express routers
middleware/           authorization, validation, errors, uploads
validation/           Joi schemas
utils/                shared pricing, mail and upload helpers
tests/                automated tests
docs/                 project documentation
```

## Responsibilities
- **WP1** owns User/OTP and auth policies.
- **WP2** owns Product, reviews and media. Coordinates stock writes with WP3.
- **WP3** owns Cart, Wishlist, coupons and the approved stock reservation rules.
- **WP4** owns Order/payment records and transactional order lifecycle.
- **WP5** builds admin projections/services against shared User/Product/Order models, without duplicating their authoritative data.

Use server-authoritative pricing, explicit role and ownership checks, snapshots for orders, and transactional stock operations. Money, inventory and order statuses have outstanding training/reference discrepancies; see [DECISIONS](DECISIONS.md).

## References
Detailed draft schemas and endpoints are preserved in `docs/reference`; they were proposals from UI inspection, not discovered server specifications.
