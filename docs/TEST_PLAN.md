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

**Current state:** the starter repository only tests JavaScript syntax and the health endpoint. These checks cannot verify future features until their tests exist.
