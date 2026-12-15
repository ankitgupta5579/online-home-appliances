# NIVAAS — Home Appliances E-Commerce Platform

A full-stack **MERN (MongoDB, Express, React, Node.js)** e-commerce web application built for selling home appliances in India, featuring Razorpay online payments, automated PDF GST-style invoice generation, transactional emails, and dual **Google Gemini AI** capabilities for both shoppers and store administrators.

- **Live Storefront (Vercel):** https://nivaas-one.vercel.app/
- **Backend API (Render):** https://nivaas-backend-71sd.onrender.com/
- **Repository:** https://github.com/ankitgupta5579/online-home-appliances

> **Note:** The backend runs on Render's free tier, so the first request after inactivity may take ~50 seconds while the server wakes up.

---

## Key Features

### Customer Storefront
- **Appliance Catalogue & Filtering:** Category tabs, brand filtering, price range filtering, rating filters, sorting, search bar, and pagination.
- **Product Details:** Multi-image gallery, technical specifications table, live stock indicators (`In stock` / `Only N left`), verified ratings/reviews, and related appliances.
- **Authentication & Account:** Email/password registration and login, **Firebase Google Sign-In**, HTTP-only JWT cookie sessions + double-submit CSRF protection, forgot/reset password flow, saved delivery addresses, wishlist, and order tracking.
- **Cart, Coupons & Checkout:** Persistent database cart, free-delivery eligibility indicator (`₹1,000+`), server-validated flat and percentage coupons with per-user and global usage limits, and **Cash on Delivery (COD)** or **Razorpay** payments.
- **PDF Invoices & Transactional Emails:**
  - Automatically generates an itemised **PDF invoice** (`pdfkit`) upon order confirmation / verified payment and emails it as an attachment via HTTPS email API (**Brevo** / **Resend**) or SMTP fallback.
  - Sends account registration, login confirmation, password reset, and order lifecycle notification emails.
  - Customers and admins can also download PDF invoices directly from order details.

### Dual Google Gemini AI Integration
- **Customer — Nivaas Assistant (`Ask Nivaas AI`):**
  - Grounded strictly in active MongoDB products (prices, stock counts, ratings, specifications) so the model does not invent catalog entries.
  - Supports multi-turn conversation history, budget comparisons, and renders **clickable in-app `/products/:id` product links** that navigate shoppers directly to the product page.
- **Admin — AI Business Insights (`/admin/analytics`):**
  - Summarizes aggregated non-PII store metrics (`paidRevenue`, `pendingCodAmount`, `paymentBreakdown`, `statusBreakdown`, `bestSelling`, `categorySales`) across `30d` / `90d` / `180d` periods into an actionable 4-point executive brief.

### Admin Panel
- **Dashboard & Sales Analytics:** KPI cards, interactive charts (`Recharts`), range filters (`30d`, `90d`, `180d`), and AI Business Insights summary.
- **Product & Category Management:** Create/edit/delete appliances, Cloudinary single and bulk image uploads, visibility toggles, and dynamic key-value specifications.
- **Order Management:** Server-side search, status/payment/date filtering, enforced status transitions, COD payment settlement, and PDF invoice download.
- **Coupon Management:** Quick templates, conditional flat vs. percentage cap fields, live discount rule preview, search/status tabs (`All`, `Active`, `Inactive`, `Expired`), and usage tracking.
- **Customers & Reviews Moderation:** Customer order summaries, account activation/suspension, and review approval/hiding/deletion.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, Vite 8, Tailwind CSS 4, React Router 7, React Hook Form, Zod, Axios, Lucide React, Recharts, React Markdown, Firebase Web SDK, Sonner |
| **Backend** | Node.js, Express 5, MongoDB & Mongoose 9, JSON Web Tokens (`jsonwebtoken`), `bcryptjs`, `cookie-parser` |
| **AI & Media** | `@google/genai` (Gemini API), Cloudinary, Multer |
| **Payments & Email** | Razorpay (Orders, Signature & Webhook verification), `pdfkit`, Brevo / Resend HTTPS Email APIs, Nodemailer |
| **Testing & Tooling** | Node built-in test runner (`node --test`), ESLint 10 |

---

## Project Structure

```text
online-home-appliances/
├── client/                     # React + Vite frontend
│   ├── public/                 # Brand assets, favicons, manifest, robots.txt
│   ├── src/
│   │   ├── components/         # UI, storefront, cart, admin & AI assistant components
│   │   ├── context/            # Auth & Cart React contexts
│   │   ├── data/               # Static fallback / dev mock product data
│   │   ├── pages/              # Storefront, Account, Auth & Admin pages
│   │   ├── routes/             # Router & protected/admin route guards
│   │   ├── services/           # Axios API clients & unit tests
│   │   └── utils/              # Zod validators, formatters & helpers
│   ├── .env.example
│   └── package.json
├── server/                     # Node.js + Express backend
│   ├── config/                 # MongoDB, Cloudinary & Razorpay setup
│   ├── controllers/            # Request handlers & analytics
│   ├── middleware/             # JWT auth, role guard, CSRF, rate limiting & upload validation
│   ├── models/                 # Mongoose schemas (User, Product, Category, Order, Coupon, etc.)
│   ├── routes/                 # Express REST endpoints
│   ├── services/               # Gemini AI, Razorpay, PDF invoice, email, cache & stock logic
│   ├── tests/                  # Automated unit & API tests
│   ├── .env.example
│   └── server.js
└── README.md
```

---

## API Overview

| Prefix | Purpose |
| :--- | :--- |
| `/api/health` | Fast zero-DB health check |
| `/api/auth` | Register, login, logout, Google Sign-In, forgot/reset password, CSRF token |
| `/api/users` | Customer profile, admin customer listing & status toggle |
| `/api/products` | Storefront & admin product CRUD, search & filtering |
| `/api/categories` | Category listing & admin management |
| `/api/uploads` | Admin Cloudinary image upload & deletion |
| `/api/cart` | Authenticated cart operations |
| `/api/wishlist` | Customer wishlist add/remove |
| `/api/addresses` | Saved delivery address management |
| `/api/orders` | Order creation, history, invoice PDF download, admin fulfillment & analytics |
| `/api/payments` | Razorpay order creation & signature verification |
| `/api/webhooks` | Raw-body verified Razorpay webhooks |
| `/api/reviews` | Product reviews & admin moderation |
| `/api/coupons` | Cart coupon validation & admin coupon CRUD |
| `/api/newsletter` | Newsletter subscribe / unsubscribe |
| `/api/ai` | Customer Gemini chat (`/chat`) & Admin AI analytics summary (`/admin/analytics-summary`) |

---

## Local Setup

### Prerequisites
- **Node.js** (v20+ recommended) & **npm**
- **MongoDB Atlas** URI
- Accounts / API keys for **Cloudinary**, **Razorpay (Test Mode)**, **Google Gemini (`GEMINI_API_KEY`)**, **Firebase** (optional Google Sign-In), and **Brevo / Resend / SMTP** (optional emails)

### 1. Clone the repository
```bash
git clone https://github.com/ankitgupta5579/online-home-appliances.git
cd online-home-appliances
```

### 2. Configure & start the Backend (`server/`)
```bash
cd server
npm install
```
Copy `server/.env.example` to `server/.env` and fill in your credentials (`PORT`, `CLIENT_URL`, `MONGO_URI`, `JWT_SECRET`, `GEMINI_API_KEY`, `CLOUDINARY_*`, `RAZORPAY_*`, email provider variables, and Firebase Admin variables if using Google Sign-In).

```bash
npm run dev   # or: npm start
```

### 3. Configure & start the Frontend (`client/`)
```bash
cd ../client
npm install
```
Copy `client/.env.example` to `client/.env` and set `VITE_API_URL=http://localhost:5000/api`, `VITE_RAZORPAY_KEY_ID`, and optional Firebase Web SDK / footer support variables.

```bash
npm run dev
```

---

## Testing & Verification Commands

Run backend tests:
```bash
cd server
npm test
```

Run frontend linter, unit tests, and production build:
```bash
cd client
npm run lint
npm test
npm run build
```

---

## Security Highlights
- **HTTP-only JWT Cookies + CSRF:** Authentication tokens are stored in `HttpOnly` cookies (never `localStorage`) paired with double-submit CSRF checks on `/api` mutations and per-user `tokenVersion` revocation.
- **No Exposed Secrets:** Razorpay secrets, webhook verification secrets, Cloudinary API secrets, database credentials, and `GEMINI_API_KEY` remain strictly on the backend.
- **Server-Side Payment Verification:** Orders are marked `PAID` only after HMAC SHA-256 Razorpay signature verification or verified webhook events, with atomic stock management and idempotency checks.
