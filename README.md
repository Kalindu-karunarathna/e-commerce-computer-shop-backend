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
| `SEED_ADMIN_EMAIL` | Seed script only | — | Email address for the seeded admin account. |
| `SEED_ADMIN_PASSWORD` | Seed script only | — | Password (8–72 chars) for the seeded admin account. |

## Scripts

| Command | Description |
|---|---|
| `npm start` | Start the production server (`node index.js`). |
| `npm run dev` | Start the server with auto-reload (`node --watch index.js`). |
| `npm run seed` | Seed the admin user and 14 sample products (idempotent). |

## Creating the First Admin

Set `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` in `.env` (or pass them via environment variables) and run:

```bash
npm run seed
```

Optional flags:
- `--reset-products`: clears the `products` collection before seeding (development only).
- `--force`: required to allow seeding when `NODE_ENV=production`.

The seed script is idempotent — running it repeatedly upserts the admin user and sample products without creating duplicates.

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
- `429`: rate limit exceeded or OTP resend cooldown active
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
| `GET /api/products` | Public (Admin sees unavailable) | — | `200 Product[]` |
| `GET /api/products/search/:query` | Public | — | `200 Product[]` (available only, max 50) |
| `GET /api/products/:productId` | Public (Admin sees unavailable) | — | `200 Product` or `404` |
| `POST /api/products` | Admin | Product fields | `201 { message }` |
| `PUT /api/products/:productId` | Admin | Partial product fields | `200 { message }` |
| `DELETE /api/products/:productId` | Admin | — | `200 { message }` |
| `POST /api/orders` | Auth | `{ name?, phone, address, items: [{ productId, quantity }] }` | `201 { message, orderId }` |
| `GET /api/orders` | Auth (Admin: all, Customer: own) | — | `200 Order[]` (newest first) |
| `PUT /api/orders/:orderId` | Admin | `{ status, notes? }` (`pending \| shipped \| delivered \| cancelled`) | `200 { message }` |

## Security Notes

### Enforced
- **HTTP Hardening**: `helmet()` security headers, `100kb` JSON body size cap, strict `CORS_ORIGINS` allowlist, and configurable `TRUST_PROXY`.
- **Rate Limiting**: Global (`300 / 15 min`), auth routes (`10 / 15 min`), and OTP routes (`5 / 15 min`) via `express-rate-limit`.
- **DB-Backed JWT Auth**: Tokens expire after `JWT_EXPIRES_IN` (default `7d`) and are re-verified against MongoDB on every request, so blocking a user or changing their role takes effect immediately.
- **Credential & Password Hygiene**: Bcrypt password hashing (`cost 10`), global `toJSON` password stripping on `User`, uniform `401` login failures to avoid account enumeration, random unusable passwords for Google sign-up accounts, and verified-email enforcement on Google OAuth.
- **OTP Hardening**: Cryptographically random 6-digit OTPs (`crypto.randomInt`), HMAC-SHA256 storage, `crypto.timingSafeEqual` verification, 5-minute TTL index, 5-attempt lockout, 60-second resend cooldown, and non-enumerating responses.
- **Input Validation & Injection Protection**: Strict Zod validation stripping unknown fields (`$set`-only updates), escaped regex search queries (max 100 chars, `.limit(50)`), server-side product price lookup during checkout, and no secret/token/body logging.

### Deferred to Later Steps
- **Step 2**: Catalog pagination, sorting, category/brand/price filters.
- **Step 3**: Atomic stock validation/decrement and race-free order ID counter; server-side cart.
- **Step 4**: Payment gateway integration and transactional order/account emails.
- **Step 6**: Product reviews and ratings.
- **Step 9**: Automated unit and integration test suite (Supertest).
- **Future**: Refresh tokens / HttpOnly cookie auth (currently uses `Authorization: Bearer` tokens stored by the frontend).
