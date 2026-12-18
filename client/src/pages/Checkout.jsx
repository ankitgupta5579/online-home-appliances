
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
import CouponSuggestions from "../components/cart/CouponSuggestions";

import EmptyState from "../components/common/EmptyState";
import ErrorState from "../components/common/ErrorState";
import Button from "../components/common/Button";
import BackToHomeButton from "../components/common/BackToHomeButton";
import { SkeletonBlock } from "../components/common/Loader";

// -----------------------------------
// RAZORPAY SDK LOADER
// -----------------------------------

const loadRazorpayScript = () => {
  return new Promise((resolve) => {
    if (typeof window.Razorpay === "function") {
      resolve(true);
      return;
    }

    const scriptUrl =
      "https://checkout.razorpay.com/v1/checkout.js";

    let script = document.querySelector(
      `script[src="${scriptUrl}"]`
    );

    if (script?.dataset.loaded === "true") {
      resolve(typeof window.Razorpay === "function");
      return;
    }

    if (!script) {
      script = document.createElement("script");
      script.src = scriptUrl;
      script.async = true;
      document.head.appendChild(script);
    }

    const handleLoad = () => {
      script.dataset.loaded = "true";
      resolve(typeof window.Razorpay === "function");
    };

    const handleError = () => {
      resolve(false);
    };

    script.addEventListener("load", handleLoad, {
      once: true
    });

    script.addEventListener("error", handleError, {
      once: true
    });

    if (typeof window.Razorpay === "function") {
      resolve(true);
    }
  });
};

export default function Checkout() {
  usePageTitle("Checkout");

  const navigate = useNavigate();
  const { user } = useAuth();

  // -----------------------------------
  // CART AND COUPON CONTEXT
  // -----------------------------------

  const {
    items,
    clearCart,
    appliedCoupon,
    applyCoupon,
    removeCoupon
  } = useCart();

  // -----------------------------------
  // ADDRESS STATES
  // -----------------------------------

  const [addresses, setAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] =
    useState("");

  const [showNewAddress, setShowNewAddress] =
    useState(false);

  const [addressLoading, setAddressLoading] =
    useState(true);

  const [addressError, setAddressError] =
    useState(null);

  // -----------------------------------
  // CHECKOUT STATES
  // -----------------------------------

  const [paymentMethod, setPaymentMethod] =
    useState("razorpay");

  const [preview, setPreview] = useState(null);
  const [previewLoading, setPreviewLoading] =
    useState(true);
  const [previewError, setPreviewError] =
    useState(null);
  const [previewRetryKey, setPreviewRetryKey] =
    useState(0);

  const [placingOrder, setPlacingOrder] =
    useState(false);
  const [pendingOrder, setPendingOrder] =
    useState(null);

  // -----------------------------------
  // COUPON STATES
  // -----------------------------------

  const [couponInput, setCouponInput] = useState("");
  const [couponLoading, setCouponLoading] =
    useState(false);

  const [couponError, setCouponError] =
    useState("");

  // -----------------------------------
  // LOAD SAVED ADDRESSES
  // -----------------------------------

  const loadAddresses = useCallback(async () => {
    setAddressLoading(true);
    setAddressError(null);

    try {
      const list = await userService.getAddresses();

      setAddresses(list);

      const defaultAddress =
        list.find((address) => address.isDefault) ||
        list[0];

      if (defaultAddress) {
        setSelectedAddressId(defaultAddress._id);
      }

      if (list.length === 0) {
        setShowNewAddress(true);
      }
    } catch (error) {
      setAddressError(
        error.response?.data?.message ||
          error.message ||
          "Could not load saved addresses."
      );
    } finally {
      setAddressLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    const fetchAddresses = async () => {
      try {
        const list = await userService.getAddresses();

        if (cancelled) return;

        setAddresses(list);

        const defaultAddress =
          list.find((address) => address.isDefault) ||
          list[0];

        if (defaultAddress) {
          setSelectedAddressId(defaultAddress._id);
        }

        if (list.length === 0) {
          setShowNewAddress(true);
        }
      } catch (error) {
        if (!cancelled) {
          setAddressError(
            error.response?.data?.message ||
              error.message ||
              "Could not load saved addresses."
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

  // -----------------------------------
  // APPLY COUPON
  // -----------------------------------

  const handleApplyCoupon = async (overrideCode) => {
    const rawCode =
      typeof overrideCode === "string" ? overrideCode : couponInput;
    const code = rawCode.trim().toUpperCase();

    if (!code) {
      setCouponError("Please enter a coupon code.");
      return;
    }

    if (couponLoading) return;

    setCouponLoading(true);
    setCouponError("");

    try {
      await applyCoupon(code);

      setCouponInput(code);
    } catch (error) {
      setCouponError(
        error.message || "Could not apply coupon."
      );
    } finally {
      setCouponLoading(false);
    }
  };

  // -----------------------------------
  // REMOVE COUPON
  // -----------------------------------

  const handleRemoveCoupon = async () => {
    if (couponLoading) return;

    setCouponLoading(true);

    try {
      await removeCoupon();

      setCouponInput("");
      setCouponError("");
    } catch (error) {
      toast.error(
        error.message || "Could not remove coupon."
      );
    } finally {
      setCouponLoading(false);
    }
  };

  // -----------------------------------
  // CALCULATE ORDER PREVIEW
  // -----------------------------------

  useEffect(() => {
    let cancelled = false;

    const loadPreview = async () => {
      if (!items.length) {
        setPreview(null);
        setPreviewError(null);
        setPreviewLoading(false);
        return;
      }

      setPreviewLoading(true);
      setPreviewError(null);

      try {
        const data =
          await orderService.calculateOrderPreview({
            items: items.map((item) => ({
              productId: item._id,
              quantity: item.quantity,
              price: item.price
            })),

            couponCode: appliedCoupon?.code || null
          });

        if (!cancelled) {
          setPreview(data);
        }
      } catch (error) {
        if (!cancelled) {
          const msg =
            error.response?.data?.message ||
            error.message ||
            "Could not calculate order summary.";
          setPreview(null);
          setPreviewError(msg);

          toast.error(msg);
        }
      } finally {
        if (!cancelled) {
          setPreviewLoading(false);
        }
      }
    };

    loadPreview();

    return () => {
      cancelled = true;
    };
  }, [items, appliedCoupon?.code, previewRetryKey]);

  // -----------------------------------
  // SAVE NEW DELIVERY ADDRESS
  // -----------------------------------

  const handleSaveNewAddress = async (values) => {
    try {
      const created =
        await userService.addAddress(values);

      setAddresses((previous) => [
        created,
        ...previous.map((addr) =>
          created.isDefault ? { ...addr, isDefault: false } : addr
        ),
      ]);

      setSelectedAddressId(created._id);
      setShowNewAddress(false);

      toast.success("Delivery address saved.");
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
          error.message ||
          "Could not save address."
      );
    }
  };

  // -----------------------------------
  // HANDLE SUCCESSFUL ORDER
  // -----------------------------------

  const handleOrderSuccess = async (order, message) => {
    try {
      await clearCart();
    } catch (error) {
      console.error("Cart clearing error:", error);
    }

    setPendingOrder(null);
    toast.success(message);

    navigate("/order-success", {
      state: { order },
      replace: true
    });
  };

  // -----------------------------------
  // PLACE ORDER
  // -----------------------------------

  const handlePlaceOrder = async () => {
    if (placingOrder) return;

    if (!selectedAddressId) {
      toast.error(
        "Please select or add a delivery address."
      );
      return;
    }

    if (!preview || previewLoading) {
      toast.error(
        "Please wait for your order summary to load."
      );
      return;
    }

    if (paymentMethod === "razorpay" && Number(preview.totalAmount) < 1) {
      toast.error(
        "Online payment requires an order total of at least ₹1. Please choose Cash on Delivery."
      );
      return;
    }

    const activeCouponCode = appliedCoupon?.code || null;
    const selectedAddress = addresses.find(
      (addr) => addr._id === selectedAddressId
    );
    const canReusePendingOrder =
      paymentMethod === "razorpay" &&
      pendingOrder &&
      pendingOrder.addressId === selectedAddressId &&
      pendingOrder.couponCode === activeCouponCode &&
      Number(pendingOrder.totalAmount) === Number(preview.totalAmount);

    setPlacingOrder(true);

    try {
      // STEP 1: CREATE ORDER (OR REUSE UNPAID PENDING ORDER ON RETRY)
      let localOrder = canReusePendingOrder ? pendingOrder.order : null;

      if (!localOrder?._id) {
        const orderResponse =
          await orderService.createOrder({
            addressId: selectedAddressId,

            paymentMethod:
              paymentMethod === "cod"
                ? "COD"
                : "RAZORPAY",

            couponCode: activeCouponCode
          });

        localOrder =
          orderResponse.order || orderResponse;

        if (!localOrder?._id) {
          throw new Error(
            "The server did not return a valid order."
          );
        }

        if (paymentMethod === "razorpay") {
          setPendingOrder({
            order: localOrder,
            addressId: selectedAddressId,
            couponCode: activeCouponCode,
            totalAmount: preview.totalAmount
          });
        }
      }

      // STEP 2: CASH ON DELIVERY

      if (paymentMethod === "cod") {
        await handleOrderSuccess(
          localOrder,
          `Order ${localOrder.orderNumber} confirmed`
        );

        return;
      }

      // STEP 3: CREATE RAZORPAY PAYMENT ORDER

      const rzpOrder =
        await paymentService.createPaymentOrder(
          localOrder._id
        );

      if (
        !rzpOrder?.razorpayOrderId ||
        !rzpOrder?.keyId
      ) {
        throw new Error(
          "Could not initialize Razorpay payment."
        );
      }

      // STEP 4: LOAD RAZORPAY SDK

      const razorpayLoaded =
        await loadRazorpayScript();

      if (!razorpayLoaded) {
        throw new Error(
          "Unable to load Razorpay Checkout. Check your internet connection, browser extensions, or network settings."
        );
      }

      // STEP 5: CONFIGURE RAZORPAY

      const options = {
        key: rzpOrder.keyId,

        amount: rzpOrder.amount,
        currency: rzpOrder.currency,

        name: brand.name,

        description:
          `${brand.name} appliance purchase`,

        order_id: rzpOrder.razorpayOrderId,

        prefill: {
          name: user?.name || selectedAddress?.fullName || "",
          email: user?.email || "",
          contact: selectedAddress?.phone || user?.phone || ""
        },

        // STEP 6: VERIFY PAYMENT

        handler: async (response) => {
          try {
            const result =
              await paymentService.verifyPayment({
                orderId: localOrder._id,

                razorpay_order_id:
                  response.razorpay_order_id,

                razorpay_payment_id:
                  response.razorpay_payment_id,

                razorpay_signature:
                  response.razorpay_signature
              });

            if (!result.success || !result.order) {
              throw new Error(
                result.message ||
                  "Payment verification failed."
              );
            }

            const successMessage = result.refund
              ? result.message ||
                "Payment received after order timeout. A refund has been initiated."
              : "Payment successful! Your order is confirmed.";

            await handleOrderSuccess(
              result.order,
              successMessage
            );
          } catch (error) {
            console.error(
              "Payment Verification Error:",
              error
            );

            toast.error(
              error.response?.data?.message ||
                error.message ||
                "Payment verification failed."
            );

            setPlacingOrder(false);
          }
        },

        // PAYMENT MODAL DISMISSED

        modal: {
          ondismiss: () => {
            setPlacingOrder(false);

            toast.info(
              "Payment window closed. Your order is still pending."
            );
          }
        },

        theme: {
          color: "#10202D"
        }
      };

      // STEP 7: OPEN RAZORPAY CHECKOUT

      const razorpayInstance =
        new window.Razorpay(options);

      razorpayInstance.on(
        "payment.failed",
        (response) => {
          toast.error(
            response.error?.description ||
              "Payment failed. Please try again."
          );

          setPlacingOrder(false);
        }
      );

      razorpayInstance.open();
    } catch (error) {
      console.error("Checkout Error:", error);

      toast.error(
        error.response?.data?.message ||
          error.message ||
          "Could not place your order."
      );

      setPlacingOrder(false);
    }
  };

  // -----------------------------------
  // EMPTY CART
  // -----------------------------------

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <div className="mb-4">
          <BackToHomeButton />
        </div>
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

  // -----------------------------------
  // CHECKOUT PAGE
  // -----------------------------------

  return (
    <div className="mx-auto max-w-7xl px-4 pt-8 pb-24 sm:px-6 sm:py-8 lg:py-12">
      <div className="mb-4">
        <BackToHomeButton />
      </div>

      {/* PAGE HEADING */}

      <div className="mb-8 border-b border-border pb-6">
        <h1 className="font-serif text-[clamp(2rem,3.6vw,3rem)] font-semibold leading-[1.08] text-ink">
          Delivery & Payment
        </h1>
        <p className="mt-2 text-[15px] text-muted">
          Confirm your delivery address and choose your payment method.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">

        {/* LEFT SECTION */}

        <div className="min-w-0 space-y-8 lg:col-span-8">

          {/* CONTACT DETAILS */}

          <section className="rounded-[16px] border border-border bg-white p-6 shadow-[0_6px_24px_rgba(16,32,45,0.06)]">
            <h2 className="font-serif text-xl font-semibold text-ink">
              1. Contact Details
            </h2>

            <div className="mt-4 grid gap-4 text-[15px] sm:grid-cols-2">
              <div className="min-w-0">
                <p className="text-[14px] text-muted">
                  Signed in as
                </p>

                <p className="mt-0.5 break-words font-semibold text-ink">
                  {user?.name}
                </p>
              </div>

              <div className="min-w-0">
                <p className="text-[14px] text-muted">
                  Email for GST invoice & updates
                </p>

                <p className="mt-0.5 break-all font-semibold text-ink">
                  {user?.email}
                </p>
              </div>
            </div>
          </section>

          {/* DELIVERY ADDRESS */}

          <section className="rounded-[16px] border border-border bg-white p-6 shadow-[0_6px_24px_rgba(16,32,45,0.06)]">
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

                {/* SAVED ADDRESSES */}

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
                              ? "border-primary bg-surface-alt"
                              : "border-border bg-white hover:border-accent hover:bg-surface-alt"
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

                          <div className="min-w-0 text-[15px]">
                            <div className="flex items-center gap-2">
                              <MapPin className="h-3.5 w-3.5 text-primary" />

                              <span className="font-semibold text-ink">
                                {address.label}
                              </span>

                              {address.isDefault && (
                                <span className="rounded border border-border bg-surface-alt px-2 py-0.5 text-[14px] font-medium text-ink">
                                  Default
                                </span>
                              )}
                            </div>

                            <p className="mt-1 font-medium text-ink">
                              {address.fullName}
                            </p>

                            <p className="mt-0.5 text-[14px] leading-relaxed text-muted">
                              {address.line1}
                              {address.line2
                                ? `, ${address.line2}`
                                : ""}
                              , {address.city}, {address.state}
                              {" — "}
                              {address.pincode}
                            </p>

                            <p className="mt-1 text-[14px] text-muted">
                              Phone: {address.phone}
                            </p>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                )}

                {/* NEW ADDRESS FORM */}

                {showNewAddress && (
                  <div className="rounded-[12px] border border-border bg-surface-alt p-5">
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

          {/* PAYMENT METHOD */}

          <section className="rounded-[16px] border border-border bg-white p-6 shadow-[0_6px_24px_rgba(16,32,45,0.06)]">
            <h2 className="mb-4 font-serif text-xl font-semibold text-ink">
              3. Payment Method
            </h2>

            <PaymentMethod
              value={paymentMethod}
              onChange={setPaymentMethod}
            />
          </section>
        </div>

        {/* RIGHT SECTION */}

        <div className="min-w-0 lg:col-span-4">
          <div className="sticky top-32">

            {/* COUPON SECTION */}

            <section className="mb-5 rounded-[16px] border border-border bg-white p-5 shadow-[0_6px_24px_rgba(16,32,45,0.06)]">
              <h2 className="font-sans text-[18px] font-semibold text-ink">
                Have a coupon code?
              </h2>

              <p className="mt-1 text-[14px] text-muted">
                Apply a coupon to get a discount on your order.
              </p>

              {appliedCoupon ? (
                <div className="mt-4 flex items-center justify-between gap-3 rounded-[10px] border border-primary/30 bg-surface-alt p-3">
                  <div>
                    <p className="text-[15px] font-semibold text-ink">
                      {appliedCoupon.code}
                    </p>

                    <p className="text-[14px] text-muted">
                      Coupon successfully applied
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleRemoveCoupon}
                    disabled={couponLoading}
                    className="min-h-[44px] px-2 text-[14px] font-semibold text-sale hover:underline disabled:opacity-50 cursor-pointer"
                  >
                    {couponLoading ? "Removing..." : "Remove"}
                  </button>
                </div>
              ) : (
                <>
                  <div className="mt-4 flex gap-2">
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(event) => {
                        setCouponInput(
                          event.target.value.toUpperCase()
                        );

                        setCouponError("");
                      }}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          event.preventDefault();
                          handleApplyCoupon();
                        }
                      }}
                      placeholder="Enter coupon code"
                      aria-label="Coupon code"
                      className="h-11 min-w-0 flex-1 rounded-[10px] border border-border bg-white px-3 text-[15px] text-ink placeholder:text-muted focus:border-accent focus:outline-none"
                    />

                    <button
                      type="button"
                      onClick={handleApplyCoupon}
                      disabled={
                        couponLoading || !couponInput.trim()
                      }
                      className="min-h-[44px] rounded-[10px] border border-transparent bg-primary px-4 py-2 text-[14px] font-medium text-white transition hover:border-accent hover:bg-primary-deep disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                    >
                      {couponLoading ? "Applying..." : "Apply"}
                    </button>
                  </div>

                  {couponError && (
                    <p role="alert" className="mt-2 text-[14px] font-medium text-sale">
                      {couponError}
                    </p>
                  )}

                  <CouponSuggestions
                    subtotal={
                      preview?.subtotal ??
                      items.reduce(
                        (sum, item) =>
                          sum + Number(item.price || 0) * Number(item.quantity || 0),
                        0
                      )
                    }
                    appliedCode={appliedCoupon?.code || ""}
                    onSelectCoupon={(code) => handleApplyCoupon(code)}
                    disabled={couponLoading}
                  />
                </>
              )}
            </section>

            {/* ORDER SUMMARY */}

            <OrderSummary
              items={items}
              preview={preview}
              previewLoading={previewLoading}
              previewError={previewError}
              onRetryPreview={() => setPreviewRetryKey((k) => k + 1)}
              onPlaceOrder={handlePlaceOrder}
              placingOrder={placingOrder}
              paymentMethod={paymentMethod}
              hasPendingOrder={Boolean(
                paymentMethod === "razorpay" &&
                pendingOrder &&
                pendingOrder.addressId === selectedAddressId &&
                pendingOrder.couponCode === (appliedCoupon?.code || null)
              )}
              disabled={
                !selectedAddressId ||
                addressLoading ||
                Boolean(addressError)
              }
            />
          </div>
        </div>
      </div>
    </div>
  );
}
