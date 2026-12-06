# Nivaas — Online Home Appliances Storefront & Admin Dashboard

Frontend application (`client/`) for **Nivaas** (*Appliances for better living.*), built with React, Vite, JavaScript, and Tailwind CSS v4.

## Tech Stack

- **UI & Build**: React 19, Vite, JavaScript
- **Styling**: Tailwind CSS v4 (`@theme` design tokens in `src/index.css`)
- **Routing**: React Router DOM (with `ProtectedRoute`, `AdminRoute`, and `React.lazy` code-split `/admin/*` routes)
- **Networking**: Axios (`src/services/api.js` central instance + `VITE_USE_MOCK` service toggle)
- **Forms & Validation**: React Hook Form + Zod (`@hookform/resolvers/zod`)
- **State**: Context API (`AuthContext`, `CartContext`, `WishlistContext`)
- **UI & Charts**: Lucide React, Sonner (toasts), Recharts (admin analytics), Swiper (trending carousel)

## Setup & Local Development

1. Install dependencies:
   ```bash
   cd client
   npm install
   ```
2. Configure environment variables by copying `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
3. Start the development server:
   ```bash
   npm run dev
   ```
4. Build for production:
   ```bash
   npm run build
   ```

## Environment Variables

| Variable | Default | Description |
| --- | --- | --- |
| `VITE_API_URL` | `http://localhost:5000/api` | Base URL for the Express/MongoDB REST API |
| `VITE_USE_MOCK` | `true` | Switches all services in `src/services/` between local mock data (`true`) and live REST APIs (`false`) |
| `VITE_RAZORPAY_KEY_ID` | `rzp_test_placeholder` | Public Razorpay Key ID only (never place the Razorpay secret in the frontend) |

## Switching from Mock Mode to Live Backend

Every API call is isolated inside `src/services/`. Pages and components never call Axios directly.

1. Start the Express/MongoDB backend on `http://localhost:5000`.
2. Update `client/.env`:
   ```env
   VITE_USE_MOCK=false
   VITE_API_URL=http://localhost:5000/api
   ```
3. Restart `npm run dev`.

## Folder Structure

```text
client/
  public/logo/          Favicon SVG (N monogram)
  src/
    config/brand.js     Single source of truth for brand copy (Nivaas)
    components/
      admin/            AdminSidebar, AdminNavbar, StatsCard, DataTable, ProductForm
      assistant/        AIChatWidget (Nivaas Assistant)
      cart/             CartItem, CartSummary, CouponInput
      checkout/         AddressForm, PaymentMethod, OrderSummary
      common/           Logo, Button, Input, Modal, ConfirmDialog, Loader, Pagination, EmptyState, ErrorState, ProductImage
      layout/           AnnouncementBar, Navbar, MobileNavigation, Footer
      products/         ProductCard, ProductGrid, ProductFilters, ProductGallery, ProductRating, RelatedProducts
    context/            AuthContext, CartContext, WishlistContext
    data/               categories, mockProducts (33), mockOrders (16), mockCustomers (22), mockReviews (32), mockCoupons (6)
    hooks/              useAuth, useCart
    layouts/            MainLayout, AccountLayout, AdminLayout
    pages/              Home, Products, ProductDetails, SearchResults, Cart, Wishlist, Checkout, OrderSuccess, Login, Register, ForgotPassword, NotFound
      account/          AccountDashboard, MyProfile, MyOrders, OrderDetails, MyAddresses
      admin/            AdminDashboard, AdminProducts, AddProduct, EditProduct, AdminOrders, AdminCustomers, AdminReviews, AdminCoupons, AdminAnalytics
    routes/             ProtectedRoute, AdminRoute
    services/           api, authService, productService, orderService, userService, paymentService, couponService, reviewService, wishlistService, cartService, aiService
    utils/              formatCurrency (INR), formatDate, validators, usePageTitle
```

## Backend Endpoints & Open Integration Items

### Existing Endpoints (wired for live API when `VITE_USE_MOCK=false`)
- `POST /api/auth/register` — `{ name, email, phone, password }`
- `POST /api/auth/login` — `{ email, password }` -> `{ token, user }`
- `GET /api/users/profile` — Bearer JWT authenticated profile

### Planned Endpoints Awaiting Backend Schema Confirmation
- **Products & Categories**: `GET/POST/PUT/DELETE /api/products`, `GET /api/products/featured`, `GET /api/products/search`, `GET/POST/DELETE /api/categories`
- **Cart & Wishlist**: `GET/POST/PUT/DELETE /api/cart`, `GET/POST/DELETE /api/wishlist`
- **Orders & Checkout Preview**: `POST /api/orders/preview` (server-authoritative totals), `POST /api/orders`, `GET /api/orders/my-orders`, `GET /api/orders/:id`, `GET /api/orders` (admin), `PUT /api/orders/:id/status` (admin)
- **Payments (Razorpay)**: `POST /api/payments/create-order`, `POST /api/payments/verify` (server-side signature verification)
- **Reviews**: `GET /api/reviews/product/:productId`, `POST /api/reviews`, `GET /api/reviews` (admin), `PUT/DELETE /api/reviews/:id`
- **Coupons**: `POST /api/coupons/validate`, `GET/POST/PUT/DELETE /api/coupons`
- **Customers & Addresses**: `GET/POST/PUT/DELETE /api/users/addresses`, `GET /api/users/customers` (admin), `PUT /api/users/customers/:id/status` (if backend supports)
- **AI Assistant**: `POST /api/ai/chat`
- **Auth Migration**: Move JWT storage from `localStorage` to HTTP-only secure cookies in production.
