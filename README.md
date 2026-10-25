# Koda Store — Backend API (Group 2)

A collaborative RESTful e-commerce backend developed by **Group 2** for the **SEF Academy Backend Training**. This project serves the Koda Store customer storefront and admin dashboard.

## Reference applications

- [Customer storefront](https://koda-store-3wara.vercel.app/)
- [Admin dashboard](https://koda-store-dashboard.vercel.app/)

## Tech stack

Node.js, Express.js, MongoDB, Mongoose, JWT, bcryptjs, Joi, Multer, Cloudinary, Nodemailer and Stripe (test mode). The project uses a single MVC application.

## Getting started

Requirements: Node.js 22+, npm and MongoDB (local or Atlas).

```bash
npm install
cp .env.example .env
# Configure MONGO_URI and other required variables in .env
npm run dev
```

Health check: `GET http://localhost:5000/api/v1/health`

Run `npm run check` and `npm test` before opening a Pull Request.

**Current implementation status:** The starter Express server and health check are available. Other feature endpoints are planned in GitHub Issues and are not yet implemented.

## Work packages

| Package | Area | Proposed developers |
| --- | --- | ---: |
| WP1 | Authentication, OTP, profiles and addresses | 1 |
| WP2 | Products, search, reviews and Cloudinary | 2 |
| WP3 | Cart, wishlist, coupons and inventory | 2 |
| WP4 | Checkout, orders, Stripe and emails | 2 |
| WP5 | Admin users, orders and analytics | 1 |

All Issues remain **unassigned** until the kickoff meeting; the distribution may be rebalanced.

## Project documentation

- [Architecture](docs/ARCHITECTURE.md)
- [API contract draft](docs/API_CONTRACT_DRAFT.md)
- [Work-package breakdown](docs/TASK_BREAKDOWN.md)
- [Issue catalog](docs/ISSUE_CATALOG.md)
- [Open technical decisions](docs/DECISIONS.md)
- [Four-week training roadmap](docs/ROADMAP.md)
- [Detailed execution timeline — all 34 Issues, urgent Login first](docs/EXECUTION_TIMELINE.md)
- [Test plan](docs/TEST_PLAN.md)
- [Kickoff meeting brief and member selection](docs/MEETING_BRIEF.md)
- [Kickoff meeting agenda](docs/MEETING_AGENDA.md)
- [Branch workflow — all members](docs/BRANCH_WORKFLOW.md)
- [Contributing guidelines](CONTRIBUTING.md)
- [Koda Store analysis references](docs/reference/)

## Collaboration

After the kickoff, each developer uses their existing personal branch (see [branch map](docs/BRANCH_WORKFLOW.md)). Sync from `test` before work and push changes to the personal branch. The shared `test` branch is open for team integration without mandatory approval; use a Pull Request for larger changes or when review is needed, and coordinate direct pushes to avoid conflicts. Run tests before integrating. The team leader promotes verified `test` changes to `main`. Never commit `.env` or real credentials.

**Important:** The training guide and observed application differ in cart/inventory behavior. Resolve stock handling, pricing and API paths in `docs/DECISIONS.md` before implementing dependent features.
