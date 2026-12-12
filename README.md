# Koda Store — Backend Training (Group 2)

Node.js / Express / MongoDB backend for the [customer storefront](https://koda-store-3wara.vercel.app/) and [admin dashboard](https://koda-store-dashboard.vercel.app/).

## Scope and working agreement

Implement the **official SEF Academy training requirements** using the five GitHub Work Packages (WP1–WP5). Preserve frontend functionality that is actually needed, but do not add unrequested services or complicated proposal/approval stages.

When sources differ, use this order:
1. Official backend training requirements (course material supplied to the team)
2. [Agreed technical decisions](docs/DECISIONS.md)
3. [Shared API contract](docs/API_CONTRACT_DRAFT.md)
4. Assigned GitHub Issues and implemented routes

The four [historical reference reports](docs/reference/README.md) are **non-authoritative analysis**, not extra implementation tasks.

## Stack

Node.js 22+, Express, MongoDB/Mongoose, JWT, bcryptjs, Joi, Multer, Cloudinary, Nodemailer, Stripe **test mode**. One modular MVC application using **native ES Modules** (`import` / `export`). New JavaScript files must use ESM rather than CommonJS.

## Local setup

Requires Node.js 22+, npm, and MongoDB (local or Atlas).

```bash
npm ci
cp .env.example .env
# Configure MongoDB and any service credentials you use.
npm run dev
```

The project includes `package-lock.json`, so use `npm ci` for reproducible installation. Never commit `.env` or credentials.

Check `GET http://localhost:5000/api/v1/health`.

## Checks

```bash
npm run check
npm test
```

These currently provide starter syntax/health/model checks. Feature owners add focused checks for their functionality; passing the starter checks **does not prove unfinished features work**.

## Team workflow

Each member works on their own branch and opens a PR into `test`; stable reviewed work is later promoted to `main`. Link the relevant Issue, show how the change was checked, and get a teammate review. No extra proposal or approval document is needed for normal feature work. See [short branch guide](docs/BRANCH_WORKFLOW.md).

## Documentation

- [Current team, task ownership and restart priorities](docs/TEAM.md)
- [Task targets and readiness by 18 December](docs/DELIVERY_PLAN.md)

- [Architecture](docs/ARCHITECTURE.md)
- [Technical decisions](docs/DECISIONS.md)
- [Shared API contract](docs/API_CONTRACT_DRAFT.md)
- [Lightweight testing](docs/TEST_PLAN.md)
- [Archived UI-based analysis](docs/reference/README.md)

## API handoff

- Start the backend with `npm ci` and `npm start`, using Node.js 22 and the settings in `.env.example`. Use a MongoDB replica set for checkout and cancellation.
- Swagger UI is at `/api-docs`. The source is [docs/openapi.json](docs/openapi.json).
- Import the [Postman collection](docs/Ecommerce-API.postman_collection.json) and set `baseUrl`, `token` and `adminToken` for your test environment.
- After deployment, verify `GET /api/v1/health` and `GET /api-docs/openapi.json` against the public backend URL. Use only test-mode credentials for payment checks.
