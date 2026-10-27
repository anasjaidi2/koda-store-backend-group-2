# Proposed API contracts — draft

The [training document](reference/) defines an API outline and required workflows. The website analysis supplies a second, more detailed proposed API inventory in [KODA_API_REQUIREMENTS.md](reference/KODA_API_REQUIREMENTS.md).

These are **drafts**, not verified implementation details of the reference server. Before feature routes merge, approve ADR-003 and ensure controllers/models use one contract.

Suggested base prefix: `/api/v1`.

Domain families:
- Authentication and profiles: `/auth`, `/me`
- Public catalog, reviews: `/products`, `/categories`
- Wishlist and shopping cart: `/me/wishlist`, `/me/cart`
- Checkout and user orders: `/orders`, `/me/orders`
- Admin products/users/orders/carts/analytics: `/admin/*`

## Shared response conventions
Return consistent JSON for success and errors. Pagination metadata must include filtered totals. Derive user identity from validated authentication rather than client-provided IDs. Do not return password hashes or OTP secrets.

Stock reservation versus checkout deduction, coupon/tax precedence, order transitions and payment states remain open decisions.

## Authentication API Contract

Base URL: `/api/v1`

| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | `/auth/login` | Public | Authenticate user |
| POST | `/auth/logout` | Authenticated | Log out current user |
| GET | `/auth/me` | Authenticated | Get current user information |

**Status:** Proposed — pending team approval.

### Login Request

**Endpoint:** `POST /api/v1/auth/login`

**Request Body:**

```json
{
  "email": "user@example.com",
  "password": "examplePassword123"
}
```

**Required Fields:**
- `email`: User email address.
- `password`: User password.


### Login Response

**Status:** `200 OK`

**Response Body:**

```json
{
  "data": {
    "user": {
      "id": "123",
      "email": "user@example.com",
      "role": "customer"
    },
    "accessToken": "<JWT_ACCESS_TOKEN>"
  }
}
```

**Response Fields:**
- `user`: Authenticated user information.
- `accessToken`: JWT used for authenticated requests.


### Login Error Response

**Status:** `401 Unauthorized`

**Response Body:**

```json
{
  "error": {
    "code": "INVALID_CREDENTIALS",
    "message": "Invalid email or password"
  }
}
```

**Security Rules:**
- Do not reveal whether the email exists.
- Never return the password or password hash.
- Return the same error for an incorrect email or password.



### JWT Authentication

**Authentication Type:** Bearer Token (JWT)

**Request Header:**

`Authorization: Bearer <accessToken>`

**Authentication Rules:**
- Public endpoints do not require authentication.
- Protected endpoints require a valid JWT.
- Admin endpoints require a valid JWT with the `admin` role.
- Expired or invalid tokens return `401 Unauthorized`.
- Authenticated users without sufficient permissions receive `403 Forbidden`.
- Never include JWT tokens in URL parameters.

**Status:** Proposed — pending frontend integration verification.


### Get Current User

**Endpoint:** `GET /api/v1/auth/me`

**Access:** Authenticated users only

**Required Header:**

`Authorization: Bearer <accessToken>`

**Success Status:** `200 OK`

**Response Body:**

```json
{
  "data": {
    "id": "123",
    "email": "user@example.com",
    "role": "customer"
  }
}
```

**Error Status:** `401 Unauthorized`

**Rules:**
- Extract the user identity from the verified JWT.
- Never trust a user ID provided by the client.
- Never return passwords or password hashes.
- Return `401` if the token is missing, invalid, or expired.

**Status:** Proposed — pending team approval.

## Model Ownership

Each database model has one primary owner responsible for its schema and core business rules.

| Model | Responsible Developer | Issue |
|---|---|---|
| User / OTP | Anmar | #9 |
| Product | Amr | #14 |
| Review | Zainab | #16 |
| Cart | Mai | #20 |
| Inventory | Habiba | #21 |
| Coupon / Pricing | Habiba | #22 |
| Wishlist | Mai | #23 |
| Order | Anmar | #25 |
| Payment | Anmar | #27 |

### Ownership Rules

- Each model has one primary owner.
- Other developers can use shared models but must coordinate schema changes with their owners.
- Avoid duplicate models and business logic.
- Shared schema changes must be reviewed before merging.
- Admin and customer APIs must use the same underlying models.

**Status:** Proposed — pending team approval.

## Pagination Contract

All paginated APIs must follow the same structure.

### Query Parameters

- `page`: Page number (default: 1).
- `limit`: Number of items per page.
- `sort`: Sorting option.
- `search`: Optional search keyword.

### Example Request

`GET /api/v1/products?page=1&limit=12`

### Success Response

```json
{
  "data": [
    {
      "id": "123",
      "name": "T-Shirt",
      "price": 250
    }
  ],
  "meta": {
    "page": 1,
    "limit": 12,
    "total": 100,
    "totalPages": 9
  }
}
```

### Pagination Rules

- Page numbers start at 1.
- The maximum allowed limit is 100.
- Total represents the number of matching records.
- TotalPages is calculated using Math.ceil(total / limit).
- Empty results return an empty data array.
- All paginated endpoints must return the same metadata structure.

**Status:** Proposed — pending team approval.

## Validation Contract

All API input validation must use Joi.

### Validation Rules

- Validate request body, query parameters, and route parameters.
- Reject invalid input before executing controller logic.
- Use HTTP status `422` for field validation errors.
- Use consistent error codes and messages.
- Never expose passwords, tokens, or sensitive data in errors.

### Validation Error Response

**Status:** `422 Unprocessable Entity`

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid request data",
    "fields": {
      "email": ["Email is required"]
    }
  }
}
```

**Status:** Proposed — pending team approval.