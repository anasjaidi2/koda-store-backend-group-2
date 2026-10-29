# Lightweight Testing Guide

Keep tests proportional to the assigned GitHub Issue. Each feature owner checks the main successful case, important failure or unauthorized case, and any data changes that could break another module.

## Priority checks

- **Auth:** password hashing, login/JWT, role/owner access, OTP expiry and password recovery.
- **Products/Cart:** input validation, pricing/coupons, stock add/update/remove, insufficient stock.
- **Orders:** correct totals and snapshots, failed checkout rollback, cancellation stock return.
- **Stripe:** verify webhook signature and handle repeated success notifications safely.
- **Admin:** role protection, Order status changes, correct basic analytics.
- **Cloudinary/Nodemailer:** a practical success/error check with safe test credentials.

Run `npm run check` and `npm test` before a PR. Document a quick manual check when automation would add disproportionate work. Issue #29 checks the purchase flow; Issue #34 checks admin integration. Neither is a separate test-framework project.

## Login and authorization (#10)

`node --test tests/auth.test.js` exercises the actual Express application and Auth routes over HTTP. It uses real Mongoose documents, bcrypt password comparison, JWT generation/verification, and the shared `auth`/`protect` and `adminOnly` middleware. Only Mongoose query execution and document persistence are mocked with disposable in-memory records; no MongoDB credentials or real customer data are used.

Coverage includes customer/admin Login, the existing `loginAdmin` alias, credential/input failures, role/ID spoofing, missing/malformed/invalid/expired/revoked JWTs, sanitized `/auth/me`, current database roles, `401`/`403` admin access, middleware ordering, logout/session revocation and safe internal errors. Admin-only probe routes exist solely in the test harness because the actual admin resources belong to later tasks; feature owners must wire `auth, adminOnly` on those routers and add resource-specific checks.

These checks do not verify Atlas connectivity, MongoDB persistence/hooks, or storefront/dashboard integration. Run those separately with disposable development data when their configuration/source is available. Existing health/model tests remain part of `npm test`; they are limited starter checks, not proof of full model behavior.

