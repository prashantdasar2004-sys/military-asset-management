# Military Asset Management System (MAMS)

A full-stack portfolio project built with **React (Vite), Node.js, Express, MongoDB (Mongoose), JWT, and bcrypt**. All records are **made-up sample data**.

## Features
1. **Authentication & Roles** — JWT login with bcrypt-hashed passwords and protected frontend/backend routes.
   - **Admin:** manages all bases, users, assets, purchases, transfers, assignments, and history.
   - **Base Commander:** views and manages only their assigned base.
2. **Dashboard** — Total assets, available stock, stock by base, pending transfers count, low-stock alerts, and recent stock history.
3. **Assets** — Add, edit, delete, search, filter by base/category, and toggle low-stock alerts.
4. **Purchases** — Record new purchases (automatically increases asset stock and logs history) and list purchase records.
5. **Transfers** — Request transfers between bases. Stock moves **only on approval**. Only an **Admin** or the **source base's commander** can approve or reject.
6. **Assignments** — Assign assets to personnel, mark them as **returned** (restores stock) or **used**.
7. **Stock History** — Full audit log showing **who**, **what**, **before → after** quantity, and **when**.

## Folder Structure
```
military-asset-management/
├── backend/
│   ├── app.js               # Express app factory (shared by server & tests)
│   ├── server.js            # Connects to MongoDB and starts HTTP server
│   ├── seed.js              # Seeds 3 bases, 1 Admin, 2 Commanders & sample data
│   ├── .env.example         # Environment variable template
│   ├── middleware/auth.js   # JWT verification & role guard middleware
│   ├── models/              # Base, User, Asset, Purchase, Transfer, Assignment, StockHistory
│   ├── routes/              # REST API routes for each feature
│   ├── utils/history.js     # StockHistory logger & role base-scoping helpers
│   └── tests/api.test.js    # Automated tests for login, roles & transfers
├── frontend/
│   ├── vite.config.js       # Vite config with /api proxy to port 5000
│   └── src/
│       ├── api/client.js    # Fetch wrapper that attaches JWT token
│       ├── context/AuthContext.jsx
│       ├── components/      # Layout sidebar, ProtectedRoute
│       └── pages/           # Login, Dashboard, Assets, Purchases, Transfers, Assignments, History, Admin
└── README.md
```

## Setup Steps

### Prerequisites
- Node.js 18+
- MongoDB running locally on `mongodb://127.0.0.1:27017`

### 1. Backend
```powershell
cd backend
npm install
copy .env.example .env   # then set JWT_SECRET if needed
npm run seed             # seeds sample bases, users, assets, purchases, transfers, history
npm run dev              # starts API on http://localhost:5000
```

### 2. Frontend (new terminal)
```powershell
cd frontend
npm install
npm run dev              # starts React app on http://localhost:5173
```

### 3. Run Automated Tests
```powershell
cd backend
npm test
```
Tests run against an isolated database (`military_asset_management_test`) and automatically drop it afterwards, so your sample data is untouched.

## Sample Accounts (Demo Data Only)
| Role | Email | Password | Access |
| --- | --- | --- | --- |
| Admin | `admin@mams.local` | `Admin@123` | All bases & users |
| Base Commander (Alpha) | `alpha@mams.local` | `Commander@123` | Base Alpha only |
| Base Commander (Bravo) | `bravo@mams.local` | `Commander@123` | Base Bravo only |

## Database Collections
- `bases` — Military bases (`name`, `code`, `location`)
- `users` — User accounts with hashed passwords, `role` (`admin` / `base_commander`), and optional `base` ref
- `assets` — Per-base inventory items (`name`, `sku`, `category`, `base`, `unit`, `quantity`, `assignedQuantity`, `usedQuantity`, `lowStockThreshold`). Unique per `(base, sku)`. All quantities enforce `min: 0`.
- `purchases` — Incoming asset procurements linked to an `asset` and `base`
- `transfers` — Transfer requests between `fromBase` and `toBase` with `status` (`pending` / `approved` / `rejected`)
- `assignments` — Assets issued to personnel with `status` (`assigned` / `returned` / `used`)
- `stock_history` — Audit trail of every stock change (`performedBy`, `action`, `change`, `beforeQuantity`, `afterQuantity`, `details`, `createdAt`)

## API Endpoints
- **Auth:** `POST /api/auth/login`, `GET /api/auth/me`, `GET /api/auth/admin-check`
- **Dashboard:** `GET /api/dashboard`
- **Bases (write: Admin only):** `GET /api/bases`, `POST /api/bases`, `DELETE /api/bases/:id`
- **Users (Admin only):** `GET /api/users`, `POST /api/users`, `DELETE /api/users/:id`
- **Assets:** `GET /api/assets`, `POST /api/assets`, `PUT /api/assets/:id`, `DELETE /api/assets/:id`
- **Purchases:** `GET /api/purchases`, `POST /api/purchases`
- **Transfers:** `GET /api/transfers`, `POST /api/transfers`, `PATCH /api/transfers/:id/approve`, `PATCH /api/transfers/:id/reject`
- **Assignments:** `GET /api/assignments`, `POST /api/assignments`, `PATCH /api/assignments/:id/status`
- **History:** `GET /api/history`

## How Login Works (Simple Explanation)
1. You enter your email and password on the React login page.
2. Express checks the user in MongoDB and compares the password against the **bcrypt hash** stored in the database (plain passwords are never stored).
3. If it matches, the backend creates a signed **JWT token** containing your user ID and role using `JWT_SECRET` from `.env`.
4. React saves the token in `localStorage` and sends it as `Authorization: Bearer <token>` on every API call.
5. On every protected route, the `protect` middleware verifies the token and loads your user & base from MongoDB so the backend enforces permissions.

## How Transfers Work (Simple Explanation)
1. A user submits a transfer request (`POST /api/transfers`). The backend checks the source stock isn't exceeded and saves the transfer with `status: "pending"`. **No stock moves yet.**
2. Only an **Admin** or the **source base's Base Commander** can call `PATCH /api/transfers/:id/approve` or `reject`. If a destination base commander tries, the backend returns `403 Forbidden`.
3. On approval, MongoDB atomically decrements the source asset only if `quantity >= transfer.quantity` (preventing negative stock even if two people click Approve at the exact same moment), increments (or creates) the matching SKU at the destination base, marks the transfer `approved`, and writes two `stock_history` entries (`transfer_out` and `transfer_in`).

## Free Deployment Guide (MongoDB Atlas + Render + Vercel)
1. **Database — MongoDB Atlas (free tier)**
   - Create a free M0 cluster, add a database user, allow network access (`0.0.0.0/0` for Render free tier), and copy the connection string (`MONGO_URI`).
   - Seed the cloud database once from your PC:
     ```powershell
     cd backend
     $env:MONGO_URI="YOUR_ATLAS_CONNECTION_STRING"; npm run seed
     ```
2. **Backend — Render** (`render.yaml` is included)
   - Push this repo to GitHub, sign in at https://render.com, click **New → Blueprint** (or **New → Web Service** with Root Directory `backend`, Build `npm install`, Start `npm start`).
   - Set env vars: `MONGO_URI`, `JWT_SECRET` (auto-generated in Blueprint), `JWT_EXPIRES_IN=1d`, and `FRONTEND_URL` (your Vercel URL once created).
3. **Frontend — Vercel** (`frontend/vercel.json` is included for React Router)
   - Sign in at https://vercel.com, import this GitHub repo, set **Root Directory** to `frontend`.
   - Set env var: `VITE_API_URL=https://<your-render-service>.onrender.com/api`.
   - Deploy, then paste the Vercel URL into Render's `FRONTEND_URL` env var and redeploy backend.
