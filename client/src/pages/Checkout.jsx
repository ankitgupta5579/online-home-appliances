import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { MapPin, Plus, ShoppingBag } from "lucide-react";
import { toast } from "sonner";

import { useCart } from "../hooks/useCart";
import { useAuth } from "../hooks/useAuth";
import { brand } from "../config/brand";
import { usePageTitle } from "../utils/usePageTitle";

import * as userService from "../services/userService";
import * as orderService from "../services/orderService";
import * as paymentService from "../services/paymentService";

import AddressForm from "../components/checkout/AddressForm";
import PaymentMethod from "../components/checkout/PaymentMethod";
import OrderSummary from "../components/checkout/OrderSummary";

import EmptyState from "../components/common/EmptyState";
import ErrorState from "../components/common/ErrorState";
import Button from "../components/common/Button";
import { SkeletonBlock } from "../components/common/Loader";

export default function Checkout() {
  usePageTitle("Checkout");

  const navigate = useNavigate();
  const { user } = useAuth();

  const {
    items,
    appliedCoupon,
    applyCoupon,
    removeCoupon,
    clearCart,
  } = useCart();

  // Address states
  const [addresses, setAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState("");
  const [showNewAddress, setShowNewAddress] = useState(false);
  const [addressLoading, setAddressLoading] = useState(true);
  const [addressError, setAddressError] = useState(null);

  // Checkout states
  const [paymentMethod, setPaymentMethod] = useState("razorpay");
  const [preview, setPreview] = useState(null);
  const [placingOrder, setPlacingOrder] = useState(false);

  // Load saved addresses
  const loadAddresses = useCallback(async () => {
    try {
      const list = await userService.getAddresses();

      setAddressError(null);
      setAddresses(list);

      const defaultAddress =
        list.find((address) => address.isDefault) || list[0];

      if (defaultAddress) {
        setSelectedAddressId(defaultAddress._id);
      }

      if (list.length === 0) {
        setShowNewAddress(true);
      }
    } catch (err) {
      setAddressError(
        err.message || "Could not load saved addresses."
      );
    } finally {
      setAddressLoading(false);
    }
  }, []);

  // Fetch addresses when checkout opens
useEffect(() => {
  let cancelled = false;

  const fetchAddresses = async () => {
    try {
      const list = await userService.getAddresses();

      if (cancelled) return;

      setAddressError(null);
      setAddresses(list);

      const defaultAddress =
        list.find((address) => address.isDefault) || list[0];

      if (defaultAddress) {
        setSelectedAddressId(defaultAddress._id);
      }

      if (list.length === 0) {
        setShowNewAddress(true);
      }
    } catch (err) {
      if (!cancelled) {
        setAddressError(
          err.message || "Could not load saved addresses."
        );
      }
    } finally {
      if (!cancelled) {
        setAddressLoading(false);
      }
    }
  };

  fetchAddresses();

  return () => {
    cancelled = true;
  };
}, []);

  // Calculate order preview
  useEffect(() => {
    if (!items.length) return;

    let cancelled = false;

    const loadPreview = async () => {
      try {
        const data = await orderService.calculateOrderPreview({
          items: items.map((item) => ({
            productId: item._id,
            quantity: item.quantity,
            price: item.price,
          })),
          couponCode: appliedCoupon?.code || null,
        });

        if (!cancelled) {
          setPreview(data);
        }
      } catch (err) {
        if (!cancelled) {
          toast.error(
            err.message || "Could not calculate order summary."
          );
        }
      }
    };

    loadPreview();

    return () => {
      cancelled = true;
    };
  }, [items, appliedCoupon]);

  // Save a new delivery address
  const handleSaveNewAddress = async (values) => {
    try {
      const created = await userService.addAddress(values);

      setAddresses((previous) => [created, ...previous]);
      setSelectedAddressId(created._id);
      setShowNewAddress(false);

      toast.success("Delivery address saved");
    } catch (err) {
      toast.error(err.message || "Could not save address.");
    }
  };

  // Place order
  const handlePlaceOrder = async () => {
    if (!selectedAddressId) {
      toast.error("Please select or add a delivery address.");
      return;
    }

    setPlacingOrder(true);

    try {
      // STEP 1: Create the local order in MongoDB.
      const orderResponse = await orderService.createOrder({
        addressId: selectedAddressId,
        paymentMethod: paymentMethod === "cod" ? "COD" : "RAZORPAY",
      });

      const localOrder = orderResponse.order || orderResponse;

      // STEP 2: Handle Cash on Delivery.
      if (paymentMethod === "cod") {
        clearCart();

        toast.success(`Order ${localOrder.orderNumber} confirmed`);

        navigate("/order-success", {
          state: { order: localOrder },
          replace: true,
        });

        return;
      }

      // STEP 3: Create Razorpay order using local order ID.
      const rzpOrder = await paymentService.createPaymentOrder(
        localOrder._id
      );

      // STEP 4: Check whether Razorpay Checkout is loaded.
      if (typeof window.Razorpay !== "function") {
        throw new Error(
          "Razorpay Checkout is not loaded. Please refresh the page and try again."
        );
      }

      // STEP 5: Configure Razorpay Checkout.
      const options = {
        key: rzpOrder.keyId,
        amount: rzpOrder.amount,
        currency: rzpOrder.currency,
        name: brand.name,
        description: `${brand.name} appliance purchase`,
        order_id: rzpOrder.razorpayOrderId,

        prefill: {
          name: user?.name || "",
          email: user?.email || "",
          contact: "",
        },

        // STEP 6: Verify payment on the backend.
        handler: async (response) => {
          try {
            const result = await paymentService.verifyPayment(response);

            if (!result.success) {
              throw new Error("Payment verification failed.");
            }

            clearCart();

            toast.success(
              "Payment successful! Your order is confirmed."
            );

            navigate("/order-success", {
              state: { order: result.order },
              replace: true,
            });
          } catch (error) {
            toast.error(
              error.message || "Payment verification failed."
            );

            setPlacingOrder(false);
          }
        },

        modal: {
          ondismiss: () => {
            setPlacingOrder(false);

            toast.info(
              "Payment window closed. Your order is still pending."
            );
          },
        },

        theme: {
          color: "#8B6B4A",
        },
      };

      // STEP 7: Open Razorpay Checkout.
      const razorpayInstance = new window.Razorpay(options);

      razorpayInstance.on("payment.failed", (response) => {
        toast.error(
          response.error?.description ||
            "Payment failed. Please try again."
        );

        setPlacingOrder(false);
      });

      razorpayInstance.open();
    } catch (error) {
      console.error("Checkout error:", error);

      toast.error(
        error.response?.data?.message ||
          error.message ||
          "Could not place your order."
      );

      setPlacingOrder(false);
    }
  };

  // Empty cart screen
  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <EmptyState
          icon={ShoppingBag}
          title="No items in checkout"
          description="Add appliances to your cart before proceeding to checkout."
          actionLabel="Browse appliances"
          actionTo="/products"
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:py-12">

      {/* Page heading */}
      <div className="mb-8 border-b border-bone pb-6">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
          Secure Checkout
        </p>

        <h1 className="mt-1 font-serif text-3xl font-semibold text-ink">
          Delivery & Payment
        </h1>
      </div>

      <div className="grid gap-8 lg:grid-cols-12">

        <div className="space-y-8 lg:col-span-8">

          {/* Contact Details */}
          <section className="rounded-[12px] border border-bone bg-surface p-6">
            <h2 className="font-serif text-xl font-semibold text-ink">
              1. Contact Details
            </h2>

            <div className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
              <div>
                <p className="text-xs text-muted">Signed in as</p>
                <p className="mt-0.5 font-semibold text-ink">
                  {user?.name}
                </p>
              </div>

              <div>
                <p className="text-xs text-muted">
                  Email for GST invoice & updates
                </p>
                <p className="mt-0.5 font-semibold text-ink">
                  {user?.email}
                </p>
              </div>
            </div>
          </section>

          {/* Delivery Address */}
          <section className="rounded-[12px] border border-bone bg-surface p-6">

            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-serif text-xl font-semibold text-ink">
                2. Delivery Address
              </h2>

              {!showNewAddress && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setShowNewAddress(true)}
                >
                  <Plus className="h-4 w-4" />
                  Add new address
                </Button>
              )}
            </div>

            {addressError ? (
              <div className="mt-4">
                <ErrorState
                  message={addressError}
                  onRetry={loadAddresses}
                />
              </div>
            ) : addressLoading ? (
              <div className="mt-4 space-y-3">
                <SkeletonBlock className="h-24 w-full" />
                <SkeletonBlock className="h-24 w-full" />
              </div>
            ) : (
              <div className="mt-5 space-y-4">

                {addresses.length > 0 && (
                  <div className="grid gap-4 sm:grid-cols-2">

                    {addresses.map((address) => {
                      const active =
                        selectedAddressId === address._id;

                      return (
                        <label
                          key={address._id}
                          className={`flex cursor-pointer items-start gap-3 rounded-[12px] border p-4 transition-colors ${
                            active
                              ? "border-primary bg-primary/[0.03]"
                              : "border-bone bg-bg/40 hover:bg-bg"
                          }`}
                        >
                          <input
                            type="radio"
                            name="deliveryAddress"
                            checked={active}
                            onChange={() =>
                              setSelectedAddressId(address._id)
                            }
                            className="mt-1 h-4 w-4 accent-primary"
                          />

                          <div className="min-w-0 text-sm">

                            <div className="flex items-center gap-2">
                              <MapPin className="h-3.5 w-3.5 text-primary" />

                              <span className="font-semibold text-ink">
                                {address.label}
                              </span>

                              {address.isDefault && (
                                <span className="rounded bg-bone px-1.5 py-0.5 text-[10px] font-semibold uppercase text-ink">
                                  Default
                                </span>
                              )}
                            </div>

                            <p className="mt-1 font-medium text-ink">
                              {address.fullName}
                            </p>

                            <p className="mt-0.5 text-xs leading-relaxed text-muted">
                              {address.line1}
                              {address.line2
                                ? `, ${address.line2}`
                                : ""}
                              , {address.city}, {address.state} —{" "}
                              {address.pincode}
                            </p>

                            <p className="mt-1 text-xs text-muted">
                              Phone: {address.phone}
                            </p>

                          </div>
                        </label>
                      );
                    })}

                  </div>
                )}

                {/* New Address Form */}
                {showNewAddress && (
                  <div className="rounded-[12px] border border-bone bg-bg/50 p-5">
                    <h3 className="mb-4 text-sm font-semibold text-ink">
                      New delivery address
                    </h3>

                    <AddressForm
                      onSubmit={handleSaveNewAddress}
                      onCancel={
                        addresses.length > 0
                          ? () => setShowNewAddress(false)
                          : undefined
                      }
                      submitLabel="Save & use address"
                    />
                  </div>
                )}

              </div>
            )}
          </section>

          {/* Payment Method */}
          <section className="rounded-[12px] border border-bone bg-surface p-6">
            <h2 className="mb-4 font-serif text-xl font-semibold text-ink">
              3. Payment Method
            </h2>

            <PaymentMethod
              value={paymentMethod}
              onChange={setPaymentMethod}
            />
          </section>

        </div>

        {/* Order Summary */}
        <div className="lg:col-span-4">
          <div className="sticky top-28">

            <OrderSummary
              items={items}
              preview={preview}
              previewLoading={false}
              appliedCoupon={appliedCoupon}
              onApplyCoupon={applyCoupon}
              onRemoveCoupon={removeCoupon}
              onPlaceOrder={handlePlaceOrder}
              placingOrder={placingOrder}
              disabled={!selectedAddressId}
            />

          </div>
        </div>

      </div>
    </div>
  );
}
