import { Suspense, lazy } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster } from "sonner";
import "./utils/configureToasts";
import { AuthProvider } from "./context/AuthContext";
import { CartProvider } from "./context/CartContext";
import { WishlistProvider } from "./context/WishlistContext";
import ProtectedRoute from "./routes/ProtectedRoute";
import AdminRoute from "./routes/AdminRoute";
import MainLayout from "./layouts/MainLayout";
import ScrollToTop from "./components/common/ScrollToTop";
import { AdminFallback } from "./components/common/Loader";

// Public & Customer pages (route-level code splitting)
const Home = lazy(() => import("./pages/Home"));
const Products = lazy(() => import("./pages/Products"));
const ProductDetails = lazy(() => import("./pages/ProductDetails"));
const SearchResults = lazy(() => import("./pages/SearchResults"));
const Cart = lazy(() => import("./pages/Cart"));
const Wishlist = lazy(() => import("./pages/Wishlist"));
const Checkout = lazy(() => import("./pages/Checkout"));
const OrderSuccess = lazy(() => import("./pages/OrderSuccess"));
const Login = lazy(() => import("./pages/Login"));
const Register = lazy(() => import("./pages/Register"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const NewsletterUnsubscribe = lazy(() => import("./pages/NewsletterUnsubscribe"));
const NotFound = lazy(() => import("./pages/NotFound"));

const AccountLayout = lazy(() => import("./layouts/AccountLayout"));
const AccountDashboard = lazy(() => import("./pages/account/AccountDashboard"));
const MyProfile = lazy(() => import("./pages/account/MyProfile"));
const MyOrders = lazy(() => import("./pages/account/MyOrders"));
const OrderDetails = lazy(() => import("./pages/account/OrderDetails"));
const MyAddresses = lazy(() => import("./pages/account/MyAddresses"));

// Code-split Admin layout and pages (isolated from storefront routes)
const AdminLayout = lazy(() => import("./layouts/AdminLayout"));
const AdminDashboard = lazy(() => import("./pages/admin/AdminDashboard"));
const AdminProducts = lazy(() => import("./pages/admin/AdminProducts"));
const AddProduct = lazy(() => import("./pages/admin/AddProduct"));
const EditProduct = lazy(() => import("./pages/admin/EditProduct"));
const AdminOrders = lazy(() => import("./pages/admin/AdminOrders"));
const AdminCustomers = lazy(() => import("./pages/admin/AdminCustomers"));
const AdminReviews = lazy(() => import("./pages/admin/AdminReviews"));
const AdminCoupons = lazy(() => import("./pages/admin/AdminCoupons"));
const AdminAnalytics = lazy(() => import("./pages/admin/AdminAnalytics"));

function AdminShellFallback() {
  return (
    <div className="mx-auto max-w-7xl p-6">
      <AdminFallback />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <AuthProvider>
        <CartProvider>
          <WishlistProvider>
            <Toaster
              position="top-right"
              visibleToasts={3}
              offset={{ top: 20, right: 20 }}
              mobileOffset={{ top: 72, right: 16, left: 16 }}
              toastOptions={{
                style: {
                  background: "#FFFFFF",
                  border: "1px solid #E6E8EA",
                  color: "#10202D",
                },
              }}
            />
            <Routes>
              {/* Storefront Routes */}
              <Route element={<MainLayout />}>
                <Route path="/" element={<Home />} />
                <Route path="/products" element={<Products />} />
                <Route path="/products/:id" element={<ProductDetails />} />
                <Route path="/search" element={<SearchResults />} />
                <Route path="/cart" element={<Cart />} />
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
                <Route path="/forgot-password" element={<ForgotPassword />} />
                <Route path="/reset-password" element={<ResetPassword />} />
                <Route path="/reset-password/:token" element={<ResetPassword />} />
                <Route path="/newsletter/unsubscribe" element={<NewsletterUnsubscribe />} />
                <Route path="/newsletter/unsubscribe/:token" element={<NewsletterUnsubscribe />} />

                {/* Customer Protected Routes */}
                <Route element={<ProtectedRoute />}>
                  <Route path="/wishlist" element={<Wishlist />} />
                  <Route path="/checkout" element={<Checkout />} />
                  <Route path="/order-success" element={<OrderSuccess />} />

                  <Route path="/account" element={<AccountLayout />}>
                    <Route index element={<AccountDashboard />} />
                    <Route path="profile" element={<MyProfile />} />
                    <Route path="orders" element={<MyOrders />} />
                    <Route path="orders/:id" element={<OrderDetails />} />
                    <Route path="addresses" element={<MyAddresses />} />
                  </Route>
                </Route>

                <Route path="*" element={<NotFound />} />
              </Route>

              {/* Admin Protected & Lazy-Loaded Routes */}
              <Route
                path="/admin"
                element={
                  <AdminRoute>
                    <Suspense fallback={<AdminShellFallback />}>
                      <AdminLayout />
                    </Suspense>
                  </AdminRoute>
                }
              >
                <Route index element={<AdminDashboard />} />
                <Route path="products" element={<AdminProducts />} />
                <Route path="products/new" element={<AddProduct />} />
                <Route path="products/edit/:id" element={<EditProduct />} />
                <Route path="orders" element={<AdminOrders />} />
                <Route path="customers" element={<AdminCustomers />} />
                <Route path="reviews" element={<AdminReviews />} />
                <Route path="coupons" element={<AdminCoupons />} />
                <Route path="analytics" element={<AdminAnalytics />} />
              </Route>
            </Routes>
          </WishlistProvider>
        </CartProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
