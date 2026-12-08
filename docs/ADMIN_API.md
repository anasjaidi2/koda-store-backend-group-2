# Admin users and orders

Send requests under `/api/v1/admin` with `Authorization: Bearer <admin access token>` from the existing login endpoint. Start the backend using the existing MongoDB and JWT configuration. These routes require no additional environment variables.

| Method | Path | Input |
|---|---|---|
| GET | `/users` | Optional `search`, `role`, `page`, `limit` |
| POST | `/users` | Required `username`, `email`, `password`. Optional `phone`, `avatar`, `role` |
| GET | `/users/:id` | User ID |
| PATCH | `/users/:id` | Any of the create fields. A role or password change revokes existing sessions |
| DELETE | `/users/:id` | User ID. Returns 204 |
| GET | `/orders` | Optional `search`, `status`, `paymentMethod`, `paymentStatus`, ISO `from` and `to`, `sort`, `page`, `limit` |
| GET | `/orders/:id` | Order ID. Returns customer details and saved shipping and item snapshots |

Users can have the `customer` or `admin` role. User search matches username, email or phone. Order search matches the order ID, a customer's username or email, or the saved shipping name or phone. Sorting accepts `newest`, `oldest`, `totalAsc` or `totalDesc`. Date bounds are inclusive timestamps. The default page size is 15.

Example request

```http
GET /api/v1/admin/orders?paymentMethod=cash&status=pending&page=1&limit=15
Authorization: Bearer <admin access token>
```

Example empty response

```json
{"data":[],"meta":{"page":1,"limit":15,"total":0,"totalPages":0}}
```

Missing authentication returns 401. Customers receive 403. Unknown records return 404, duplicate email returns 409, and invalid fields return 422.

## Order status and notes

`PATCH /orders/:id/status` accepts `status`, `adminNote` (up to 1000 characters), or both. The fulfillment path is pending → confirmed → processing → shipped → delivered. Delivered orders can be marked returned. Pending and confirmed orders can be cancelled. Cancellation restores inventory for surviving products once and requires MongoDB configured as a replica set. Repeating the same status is safe. Invalid transitions return 409. The endpoint leaves payment status unchanged. Status email wiring depends on the shared #28 helper.

## Integration checks still pending

- **#29 checkout:** In a disposable environment, add items to a cart, verify reservation and coupon totals, create a cash order, and confirm the cart clears without a second stock deduction. Check a failed checkout leaves cart and inventory consistent. Cancel an eligible order and verify stock is restored exactly once. When #27 and #28 are integrated, check a Stripe test callback and order/status mail delivery.
- **#34 admin:** The new tests cover the Users and Orders access matrix and common queries. Verify customer and guest access against Product CRUD, admin Cart/Wishlist and dashboard analytics once their routes land. Finish dashboard examples using shared fixtures.
