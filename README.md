# Koda Store — E-Commerce Backend API

REST API for the Koda Store customer storefront and admin dashboard, built with Node.js, Express.js, and MongoDB/Mongoose.

## Reference applications

- [Customer storefront](https://koda-store-3wara.vercel.app/)
- [Admin dashboard](https://koda-store-dashboard.vercel.app/)

## Tech stack

Node.js, Express.js, MongoDB, Mongoose, JWT, bcryptjs, Joi, Multer, Cloudinary, Nodemailer, and Stripe (test mode). The backend uses a single MVC application.

## Run locally

Requirements: Node.js 22+, npm and MongoDB (local or Atlas).

```bash
npm install
cp .env.example .env
# Add your own MongoDB and service credentials to .env.
npm run dev
```

The API health endpoint is `GET http://localhost:5000/api/v1/health`.

## Tests

```bash
npm run check
npm test
```

The repository currently contains the starter Express server and health check; feature endpoints are implemented incrementally. Never commit `.env`, private credentials, or real customer data.

## Technical documentation

- [Backend architecture](docs/ARCHITECTURE.md)
- [Proposed API contracts](docs/API_CONTRACT_DRAFT.md)
- [Technical decisions](docs/DECISIONS.md)
- [API testing criteria](docs/TEST_PLAN.md)
- [Storefront and admin functional analysis](docs/reference/KODA_BACKEND_ANALYSIS.md)
- [Detailed proposed API requirements](docs/reference/KODA_API_REQUIREMENTS.md)
- [Logical database design](docs/reference/KODA_DATABASE_DESIGN.md)
- [Feature and verification checklist](docs/reference/KODA_FEATURE_CHECKLIST.md)
