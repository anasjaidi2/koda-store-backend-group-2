# Koda Store — Backend API (Group 2)

RESTful e-commerce backend for SEF Academy Backend Training. **Active team: six developers and Anas as team leader/developer (7 total).**

## Reference apps
- [Customer storefront](https://koda-store-3wara.vercel.app/)
- [Admin dashboard](https://koda-store-dashboard.vercel.app/)

## Stack
Node.js, Express, MongoDB/Mongoose, JWT, bcryptjs, Joi, Multer, Cloudinary, Nodemailer and Stripe (sandbox). One MVC application.

## Getting started
```bash
npm install
cp .env.example .env
npm run dev
npm run check
npm test
```
Set MONGO_URI and other environment variables locally; never commit `.env`. Health: `GET /api/v1/health`.

## Work and deadlines
**[Current seven-person issue ownership, workload and timelines](docs/TEAM_ALLOCATION_7.md)**

The 5 original work packages remain the planning structure; actual tasks are distributed across modules by ability to parallelize and effort. Every actionable Issue includes start/due dates and owner branch, with the common planned window **2026-10-26 to 2026-11-22**. Member GitHub usernames remain pending verification, except team leader `anasjaidi2`.

**Login first:** implement #9 User/OTP model, then #10 JWT Login/Logout/me/RBAC before protected routes. Resolve blocking [inventory decision #1](https://github.com/anasjaidi2/koda-store-backend-group-2/issues/1) before stock mutations.

## Technical references
- [Architecture](docs/ARCHITECTURE.md)
- [API contract](docs/API_CONTRACT_DRAFT.md)
- [Seven-person task breakdown](docs/TASK_BREAKDOWN.md)
- [Issue catalog](docs/ISSUE_CATALOG.md)
- [Open decisions](docs/DECISIONS.md)
- [Test plan](docs/TEST_PLAN.md)
- [Branch workflow](docs/BRANCH_WORKFLOW.md)
- [Contributing](CONTRIBUTING.md)

**Workflow:** personal branch → PR into shared `test` → tests and review → leader integrates stable `test` into `main`. Avoid direct commits to main. Starter Express health endpoint exists; other implementation remains in GitHub Issues.
