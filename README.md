# Computech Backend API

REST API backend for **Computech**, an e-commerce computer shop built with Node.js (ESM), Express 5, and MongoDB/Mongoose 8.

## Prerequisites

- **Node.js** `>= 20`
- **MongoDB** (local instance or MongoDB Atlas)

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Create a `.env` file from the example template:
   ```bash
   cp .env.example .env
   ```
3. Fill in `MONGO_URL`, `JWT_KEY`, and (if seeding) `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`.
4. Start the development server:
   ```bash
   npm run dev
   ```
   The API listens at `http://localhost:3000/api` by default.

## Environment Variables

All runtime variables are validated at startup in `config/env.js`. The server exits immediately with a clear error message if required variables are missing or invalid.

| Variable | Required | Default | Description |
|---|---|---|---|
| `NODE_ENV` | No | `development` | `development`, `production`, or `test`. |
| `PORT` | No | `3000` | HTTP server port. |
| `MONGO_URL` | **Yes** | — | MongoDB connection string. |
| `JWT_KEY` | **Yes** | — | Secret used to sign and verify JWTs (minimum 32 chars in `production`). |
| `JWT_EXPIRES_IN` | No | `7d` | JWT lifetime (e.g. `7d`, `24h`). |
| `CORS_ORIGINS` | No | `http://localhost:5173` | Comma-separated list of allowed frontend origins. |
| `TRUST_PROXY` | No | `0` | Reverse proxy hops to trust (set to `1` behind Render/Railway/Nginx). |
| `EMAIL_USER` | Production only | `""` | Gmail address used to send OTP emails. |
| `GMAIL_APP_PASSWORD` | Production only | `""` | Gmail App Password for SMTP authentication. |
| `OTP_SECRET` | No | `JWT_KEY` | HMAC-SHA256 secret for hashing OTP codes. |
| `SEED_ADMIN_EMAIL` | Seed script only | — | Email address for the seeded admin account (leave empty in `.env.example`; set before seeding). |
| `SEED_ADMIN_PASSWORD` | Seed script only | — | Password (10–72 chars, cannot be a weak default or match the email local part; set before seeding). |

## Scripts

| Command | Description |
|---|---|
| `npm start` | Start the production server (`node index.js`). |
| `npm run dev` | Start the server with auto-reload (`node --watch index.js`). |
| `npm run seed` | Seed the admin user, canonical categories/brands and 32 sample products (idempotent, non-destructive). |
| `npm run migrate:step2 -- [--apply] [--yes]` | Step 2 catalog migration (dry run by default). |
| `npm run migrate:step3 -- [--apply] [--yes]` | Step 3 cart/orders migration (dry run by default). |

## Creating the First Admin

Set `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` in `.env` (or pass them via environment variables — password must be 10–72 characters and not a weak default or equal to the email local part) and run:

```bash
npm run seed
```

### Seed Script Safety Rules & Flags

- **Target confirmation**: Prints `Target database: <host>/<dbname>` (without credentials) before connecting. If the host is not `localhost` or `127.0.0.1`, the script aborts before connecting unless `--yes` is passed.
- **Non-destructive by default**:
  - Existing admin users are left unchanged unless `--reset-admin-password` is passed.
  - Existing non-admin users with `SEED_ADMIN_EMAIL` are never promoted or modified unless `--promote` is explicitly passed (and their password stays untouched unless `--reset-admin-password` is also passed).
  - Sample products use `$setOnInsert`, so edits made in the admin panel (price, stock, availability) are preserved across re-runs unless `--refresh-products` is passed.

Available flags:

| Flag | Description |
|---|---|
| `--yes` | Required when targeting a remote/non-localhost database host. |
| `--promote` | Promote an existing non-admin user matching `SEED_ADMIN_EMAIL` to `admin` (keeps existing password unless combined with `--reset-admin-password`). |
| `--reset-admin-password` | Reset the password of an existing (or newly promoted) admin user to `SEED_ADMIN_PASSWORD`. |
| `--refresh-products` | Overwrite existing sample products with the seed defaults (`$set`). |
| `--reset-products` | Delete all documents in the `products` collection before seeding (development only). |
| `--force` | Required to allow seeding when `NODE_ENV=production`. |

## Folder Structure

```text
.
├── app.js                     # Express app builder (no listen/DB connect, Supertest-ready)
├── index.js                   # Server entrypoint (DB connect, listen, graceful shutdown)
├── config/
│   ├── db.js                  # MongoDB connect/disconnect and connection status helper
│   └── env.js                 # Zod-validated frozen environment config
├── constants/
│   └── orderStatus.js         # Shared order status enum
├── controllers/
│   ├── orderControllers.js
│   ├── productControllers.js
│   └── userControllers.js
├── middleware/
│   ├── auth.js                # attachUser (DB-backed), requireAuth, requireAdmin, isAdmin
│   ├── errorHandler.js        # 404 handler and centralized error mapper
│   ├── rateLimiters.js        # Global, auth, and OTP rate limiters
│   ├── security.js            # Helmet, strict CORS allowlist, 100kb JSON limit
│   └── validate.js            # Zod validation middleware
├── models/
│   ├── order.js
│   ├── otp.js
│   ├── product.js
│   └── user.js
├── routes/
│   ├── orderRouter.js
│   ├── productRouter.js
│   └── userRoutes.js
├── scripts/
│   └── seed.js                # Idempotent admin & sample product seeder
├── services/
│   └── mailer.js              # Nodemailer SMTP transporter service
├── utils/
│   ├── httpError.js           # HttpError class
│   ├── otp.js                 # Cryptographic OTP generation, HMAC hashing & verification
│   └── token.js               # JWT payload builder, sign & verify helpers
└── validators/
    ├── orderValidators.js
    ├── productValidators.js
    └── userValidators.js
```

## API Endpoints

### Error Format

All JSON error responses follow:

```json
{
  "message": "validation failed",
  "errors": [
    { "field": "password", "message": "password must be at least 8 characters" }
  ]
}
```

- `400`: validation failed / invalid request
- `401`: missing, invalid, or expired token / invalid credentials
- `403`: forbidden (insufficient role) or blocked user
- `404`: resource or route not found
- `409`: duplicate unique resource (e.g. email or `productId`)
- `429`: rate limit exceeded
- `500`: internal server error (error details/stack are omitted in production)

### Routes

| Method & Path | Access | Request Body | Success Response |
|---|---|---|---|
| `GET /api/health` | Public | — | `200 { status, db, uptime }` |
| `POST /api/users` | Public | `{ email, password, firstName, lastName }` | `201 { message }` |
| `POST /api/users/login` | Public | `{ email, password }` | `200 { message, token, role }` |
| `GET /api/users` | Auth | — | `200 { id, email, firstName, lastName, role, isEmailVerified, image }` |
| `POST /api/users/google-login` | Public | `{ token }` (Google access token) | `200 { message, token, role }` |
| `POST /api/users/send-otp` | Public | `{ email }` | `200 { message }` |
| `POST /api/users/validate-otp` | Public | `{ email, otp, newPassword }` | `200 { message }` |
| `GET /api/users/all` | Admin | — | `200 User[]` (password excluded) |
| `PUT /api/users/toggle-block/:id` | Admin | `{ isBlocked }` | `200 { message, user }` (password excluded) |
| `GET /api/products` | Public (**available products only, for everyone**) | Query: see below | `200 { items, page, limit, total, totalPages, priceBounds }` |
| `GET /api/products/manage` | Admin | Query: see below | `200 { items, page, limit, total, totalPages, summary }` |
| `GET /api/products/search/:query` | Public | — | `200 Product[]` (**deprecated alias**; available only, max 50) |
| `GET /api/products/:productId` | Public (Admin sees unavailable) | — | `200 Product` (with `specs`, `discountPercent`, `inStock`) or `404` |
| `POST /api/products` | Admin | Product fields incl. `specs`; `category`/`brand` must exist and be active | `201 { message }` |
| `PUT /api/products/:productId` | Admin | Partial product fields | `200 { message }` |
| `DELETE /api/products/:productId` | Admin | — | `200 { message }` |
| `GET /api/categories` | Public | — | `200 Category[]` (active only, `productCount` = available products) |
| `GET /api/categories/manage` | Admin | — | `200 Category[]` (all, `productCount` = all products) |
| `POST /api/categories` | Admin | `{ name, description?, image?, sortOrder?, isActive? }` | `201 { message, category }` |
| `PUT /api/categories/:id` | Admin | Partial body; renaming cascades to products | `200 { message, category }` |
| `DELETE /api/categories/:id` | Admin | — | `200 { message }`; `409` if in use; `400` for `Others` |
| `GET /api/brands` · `GET /api/brands/manage` · `POST /api/brands` · `PUT /api/brands/:id` · `DELETE /api/brands/:id` | Public / Admin | Same rules as categories; body `{ name, logo?, isActive? }`; `Generic` is protected | see categories |
| `POST /api/contact` | Public (5 / hour / IP) | `{ name, email, subject?, message, website? }` (`website` = honeypot) | `201 { message }` |
| `GET /api/contact` | Admin | Query: `status`, `page`, `limit` | `200 { items, page, limit, total, totalPages, counts }` |
| `PUT /api/contact/:id/status` | Admin | `{ status: new\|read\|resolved }` | `200 { message }` |
| `DELETE /api/contact/:id` | Admin | — | `200 { message }` |
| `GET /api/cart` | Auth | — | `200 { items, summary }` (live prices/stock/issues; never mutates) |
| `POST /api/cart/items` | Auth | `{ productId, quantity? }` (1–100, default 1) | `200 { items, summary }` (`409` on stock cap, `400` on unavailable or >50 lines) |
| `PUT /api/cart/items/:productId` | Auth | `{ quantity }` (1–100) | `200 { items, summary }` (`404` if not in cart, `409` on stock cap) |
| `DELETE /api/cart/items/:productId` | Auth | — | `200 { items, summary }` (idempotent) |
| `DELETE /api/cart` | Auth | — | `200` empty cart |
| `POST /api/cart/merge` | Auth | `{ items: [{ productId, quantity }] }` (max 50) | `200 { items, summary, merged, skipped }` (idempotent max rule) |
| `GET /api/wishlist` | Auth | — | `200 { items, productIds, total }` (newest first, hydrated with derived fields) |
| `POST /api/wishlist/:productId` | Auth | — | `200 { message, productIds }` (`404` missing/unavailable, `409` full at 200) |
| `DELETE /api/wishlist/:productId` | Auth | — | `200 { message, productIds }` (idempotent) |
| `POST /api/orders` | Auth (15 / hour / user) | `{ name?, phone, address, notes? }` (uses server cart) | `201 { message, orderId, order }` (`400` empty cart, `409` stock conflict) |
| `GET /api/orders` | Auth (own orders only) | Query: `page` (1), `limit` (10, 1–50), `status?` | `200 { items, page, limit, total, totalPages }` (newest first) |
| `GET /api/orders/all` | Admin | Query: `page` (1), `limit` (20, 1–100), `status?`, `q?` | `200 { items, page, limit, total, totalPages, counts }` (newest first) |
| `GET /api/orders/:orderId` | Auth (owner or admin) | — | `200 Order` (`404` for non-owners) |
| `POST /api/orders/:orderId/cancel` | Auth (owner, `pending` only; 15 / hour) | `{ reason? }` (<=300) | `200 { message, order }` (`409` if no longer `pending`) |
| `PUT /api/orders/:orderId` | Admin | `{ status, notes? }` (`pending \| processing \| shipped \| delivered \| cancelled`) | `200 { message, order }` (`409` illegal transition) |

> Note: `GET /api/orders` always returns only the authenticated caller's own orders (for both customers and admins). Admins listing every customer's orders must use `GET /api/orders/all`.

### Stock, Cancellation & Delivery Fee Rules

- **Stock**: Decremented atomically (`stock: { $gte: qty }`) when an order is placed and restored exactly once via conditional cancellation (`stockRestored` guard) when cancelled by a customer (`pending` only) or admin (`pending` or `processing`).
- **Status timeline**: Forward-only (`pending -> processing -> shipped -> delivered`, skipping allowed); `delivered` and `cancelled` are final. Every order tracks `statusHistory`, `cancelledAt`, `cancelReason`, `cancelledBy`, and viewer-scoped `cancellable`.
- **Delivery fee**: Computed server-side via `services/deliveryFee.js#calculateDeliveryFee` using `FLAT_DELIVERY_FEE_LKR` in `constants/delivery.js` (0 when no payable item exists) and snapshotted on each order as `deliveryFee` + `deliveryFeeMethod: "flat"`.
- **Standalone MongoDB design (no multi-document transactions)**: Because local MongoDB runs standalone (not a replica set), order placement and cancellation use single-document atomic operators (`findOneAndUpdate` to claim carts, conditional `updateOne` with `$gte`/`$inc` on stock, atomic `Counter` for `ORD######` IDs, conditional cancel/status updates) with explicit rollback compensation if a later step fails.

### Future Enhancement: Location-Based Delivery Fee

All delivery-fee calculation flows through `services/deliveryFee.js#calculateDeliveryFee({ subtotal, itemCount, destination })`. To replace the flat fee with distance- or zone-based pricing later, add shop coordinates/zone config in `config/env.js`, geocode `destination` inside `calculateDeliveryFee`, and return `{ amount, method: "distance" | "zone" }` without changing any cart or order controller.

## Step 3 migration (existing databases)

1. **Back up first**: `mongodump --uri "<your MONGO_URL>" --out ./backup-before-step3`
2. **Dry run** (writes nothing, prints backfill & counter plan): `npm run migrate:step3` (remote hosts need `-- --yes`)
3. **Apply** (before deploying the new Step 3 backend/frontend): `npm run migrate:step3 -- --apply` (add `--yes` for a remote host)
4. Re-run `--apply` to confirm `total changes : 0`.

It backfills legacy orders with `subtotal`, `deliveryFee: 0`, `deliveryFeeMethod: "flat"`, a baseline `statusHistory` entry, and `stockRestored: true`; seeds the atomic `order` counter from the highest existing `ORD######` id without lowering an existing counter; and ensures indexes on `Cart`, `Wishlist`, `Counter`, and `Order`.

**Legacy `stockRestored` semantics**: Orders created before Step 3 never decremented product stock, so the migration marks all legacy orders (regardless of status) with `stockRestored: true` ("no stock owed") and also repairs any non-cancelled legacy orders that an earlier run marked `stockRestored: false`. Cancellation restores stock only when `stockRestored === false` (set explicitly on new Step 3+ orders), preventing stock inflation if a legacy order is later cancelled.

## Breaking changes in Step 3

- `POST /api/orders` creates orders exclusively from the server-side cart (the `items` field in the request body is no longer accepted/used).
- `GET /api/orders` and `GET /api/orders/all` return paginated envelopes instead of plain arrays.
- Order objects include `subtotal`, `deliveryFee`, `deliveryFeeMethod`, `statusHistory`, `cancelledAt`, `cancelReason`, `cancelledBy`, and `cancellable`; `processing` is a new status.
- `PUT /api/orders/:orderId` now returns `{ message: "order updated successfully", order }`.

### Catalog query parameters

`GET /api/products` (all optional): `page` (1), `limit` (12, 1-48), `q`, `category` / `brand` (comma separated **slugs**, max 20), `minPrice`, `maxPrice` (`minPrice <= maxPrice`), `inStock=true`, `onSale=true`, `exclude=<productId>`, `sort` = `newest` (default) | `price_asc` | `price_desc` | `name_asc` | `name_desc` | `discount_desc`. `priceBounds` is the min/max price of the matches ignoring the price filters (`null` if nothing matches).

`GET /api/products/manage` (admin): `page`, `limit` (20, 1-100), `q`, `category`, `brand` (slugs), `availability` = `all` | `available` | `unavailable`, `stock` = `all` | `low` (1-5) | `out`, `sort` = `newest` | `name_asc` | `name_desc` | `price_asc` | `price_desc` | `stock_asc`. `summary` always counts the whole collection.

## Step 2 migration (existing databases)

1. **Back up first**: `mongodump --uri "<your MONGO_URL>" --out ./backup-before-step2`
2. **Dry run** (writes nothing, prints the mapping table): `npm run migrate:step2` (remote hosts need `-- --yes`)
3. **Apply**: `npm run migrate:step2 -- --apply` (add `--yes` for a remote host)
4. A second `--apply` reports `total changes : 0`.

It maps legacy categories (`CPU`->Processors, `RAM`->Memory, `Storage Devices`->Storage, `Cooling Solutions`->Cooling, `Computer Cases`->Cases, `Mouse and Keyboards`->Peripherals, `Computers`->Desktops), creates a category for every unknown value, merges brand spelling variants, ensures `Generic`, and sets `specs: []`.

## Breaking changes in Step 2

- `GET /api/products` returns a paginated envelope instead of an array and never returns unavailable products (admins use `GET /api/products/manage`).
- `category` and `brand` must exist in the Category/Brand collections when creating/updating products; stored values are canonical names.
- `GET /api/products/search/:query` is deprecated.

## Security Notes

### Enforced
- **HTTP Hardening**: `helmet()` security headers, `100kb` JSON body size cap, strict `CORS_ORIGINS` allowlist, and configurable `TRUST_PROXY`.
- **Rate Limiting**: Tiered per-route limits via `express-rate-limit` (all disabled when `NODE_ENV=test`):
  - Global: `600 / 15 min` per IP
  - `POST /api/users/login`: `10` failed attempts `/ 15 min` per IP + normalized email (`skipSuccessfulRequests: true`)
  - `POST /api/users/google-login`: `20` failed attempts `/ 15 min` per IP (`skipSuccessfulRequests: true`)
  - `POST /api/users` (register): `10 / hour` per IP
  - `POST /api/users/send-otp`: `5 / 15 min` per IP + normalized email
  - `POST /api/users/validate-otp`: `10 / 15 min` per IP + normalized email
  - `POST /api/contact`: `5 / hour` per IP
  - `POST /api/orders` & `POST /api/orders/:orderId/cancel`: `15 / hour` per user (falls back to IP)
- **DB-Backed JWT Auth**: Tokens expire after `JWT_EXPIRES_IN` (default `7d`) and are re-verified against MongoDB on every request, so blocking a user or changing their role takes effect immediately.
- **Credential & Password Hygiene**: Bcrypt password hashing (`cost 10`), global `toJSON` password stripping on `User`, uniform `401` login failures to avoid account enumeration, random unusable passwords for Google sign-up accounts, and verified-email enforcement on Google OAuth.
- **OTP Hardening**: Cryptographically random 6-digit OTPs (`crypto.randomInt`), HMAC-SHA256 storage, `crypto.timingSafeEqual` verification, 5-minute TTL index, 5-attempt lockout, silent 60-second resend cooldown (returns the same generic `200`), and non-enumerating responses even on mail transport errors.
- **Input Validation & Injection Protection**: Strict Zod validation stripping unknown fields (`$set`-only updates), escaped regex search queries (max 100 chars, `.limit(50)`), server-side product price lookup during checkout, and no secret/token/body logging.

### Deferred to Later Steps
- **Step 4**: Payment gateway integration and transactional order/account/contact emails.
- **Step 6**: Product reviews and ratings.
- **Step 7**: Coupons and discounts.
- **Step 8**: Recommendation service.
- **Step 9**: Automated unit and integration test suite (Supertest).
- **Future**: Location-based delivery fee (`services/deliveryFee.js`), refresh tokens / HttpOnly cookie auth.
