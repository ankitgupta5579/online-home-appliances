import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  CheckCircle2,
  Heart,
  Lock,
  MapPin,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Star,
  Wrench,
} from "lucide-react";
import { toast } from "sonner";

import { getStorefrontErrorMessage } from "../services/api";
import { getProductById } from "../services/productService";
import {
  createReview,
  getProductReviews,
  getReviewEligibility,
} from "../services/reviewService";

import { formatCurrency } from "../utils/formatCurrency";
import { formatDate } from "../utils/formatDate";
import { indianPinRegex, reviewSchema } from "../utils/validators";
import { SHOW_EMI } from "../config/storefront";

import { usePageTitle } from "../utils/usePageTitle";
import { useWakeUpRetry } from "../hooks/useWakeUpRetry";
import { useCart } from "../hooks/useCart";
import { useWishlist } from "../hooks/useWishlist";
import { useAuth } from "../hooks/useAuth";

import ProductGallery from "../components/products/ProductGallery";
import ProductRating from "../components/products/ProductRating";
import RelatedProducts from "../components/products/RelatedProducts";
import { DetailSkeleton } from "../components/common/Loader";
import ErrorState from "../components/common/ErrorState";
import Button from "../components/common/Button";
import BackToHomeButton from "../components/common/BackToHomeButton";

export default function ProductDetails() {
  const { id } = useParams();
  const navigate = useNavigate();

  const { addItem } = useCart();
  const { isWishlisted, toggleWishlist } = useWishlist();
  const { isAuthenticated } = useAuth();

  const [product, setProduct] = useState(null);
  const [related, setRelated] = useState([]);
  const [reviews, setReviews] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [quantity, setQuantity] = useState(1);

  const [pincode, setPincode] = useState("");
  const [pinStatus, setPinStatus] = useState(null);

  const [reviewEligibility, setReviewEligibility] = useState(null);
  const [eligibilityLoading, setEligibilityLoading] = useState(false);

  usePageTitle(product?.name || "Appliance Details");

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(reviewSchema),
    defaultValues: {
      rating: 5,
      title: "",
      comment: "",
    },
  });

  const selectedRating = watch("rating");

  const loadDetails = useCallback(async () => {
    setLoading(true);
    setError(null);
    setReviewEligibility(null);

    if (isAuthenticated) {
      setEligibilityLoading(true);
    } else {
      setEligibilityLoading(false);
    }

    try {
      const [{ product: prod, related: rel }, revs] = await Promise.all([
        getProductById(id),
        getProductReviews(id),
      ]);

      setProduct(prod);
      setRelated(rel || []);
      setReviews(revs.reviews || []);

      setProduct((prev) => ({
        ...prev,
        rating: revs.averageRating ?? prev?.rating ?? 0,
        numReviews: revs.totalReviews ?? prev?.numReviews ?? 0,
        reviewCount: revs.totalReviews ?? prev?.reviewCount ?? 0,
      }));

      setQuantity(1);

      if (isAuthenticated) {
        try {
          const eligibility = await getReviewEligibility(id);
          setReviewEligibility(eligibility);
        } catch (eligibilityError) {
          console.error("Review eligibility check failed:", eligibilityError);
          setReviewEligibility({
            canReview: false,
            reason: "CHECK_FAILED",
            message:
              "We could not verify your review eligibility. Please refresh the page and try again.",
          });
        } finally {
          setEligibilityLoading(false);
        }
      }
    } catch (err) {
      setError(
        getStorefrontErrorMessage(err, "Could not load appliance details.")
      );
      setEligibilityLoading(false);
    } finally {
      setLoading(false);
    }
  }, [id, isAuthenticated]);

  useWakeUpRetry(error, loadDetails);

  useEffect(() => {
    loadDetails();
  }, [loadDetails]);

  const handleCheckPin = (e) => {
    e.preventDefault();

    if (!indianPinRegex.test(pincode.trim())) {
      setPinStatus({
        ok: false,
        text: "Enter a valid 6-digit Indian PIN code (e.g., 400050).",
      });
      return;
    }

    // TODO: Connect PIN checker to a live courier serviceability API once logistics partner is integrated.
    setPinStatus({
      ok: true,
      text: `Serviceable PIN ${pincode.trim()} — brand installation and standard delivery scheduled after order confirmation.`,
    });
  };

  const handleReviewSubmit = async (values) => {
    try {
      const response = await createReview(product._id, {
        rating: values.rating,
        title: values.title,
        comment: values.comment,
      });

      const createdReview = response.review;

      if (createdReview?.status === "approved") {
        setReviews((prev) => [createdReview, ...prev]);
        setProduct((prev) => ({
          ...prev,
          rating: response.rating,
          numReviews: response.numReviews,
          reviewCount: response.numReviews,
        }));
        toast.success("Thank you for sharing your review.");
      } else {
        toast.success(
          response.message ||
            "Thank you! Your review has been submitted for moderation."
        );
      }

      reset({ rating: 5, title: "", comment: "" });
      setReviewEligibility({
        canReview: false,
        reason: "ALREADY_REVIEWED",
        message: "You have already submitted a review for this product.",
      });
    } catch (err) {
      const status = err.response?.status;
      const message =
        err.response?.data?.message || err.message || "Could not submit review.";

      if (status === 403) {
        setReviewEligibility({
          canReview: false,
          reason: "NOT_ELIGIBLE",
          message,
        });
      }

      if (status === 409) {
        setReviewEligibility({
          canReview: false,
          reason: "ALREADY_REVIEWED",
          message: "You have already reviewed this product.",
        });
      }

      toast.error(message);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:py-20">
        <DetailSkeleton />
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:py-20">
        <div className="mb-4">
          <BackToHomeButton />
        </div>
        <ErrorState
          message={error || "Appliance not found."}
          onRetry={loadDetails}
        />
      </div>
    );
  }

  const stockCount = Number(product.stockQuantity ?? 0);
  const inStock = stockCount > 0;
  const lowStock = inStock && stockCount <= 5;
  const saved = isWishlisted(product._id);
  const specEntries = Object.entries(product.specifications || {});
  const keySpecs = specEntries.slice(0, 5);
  const reviewTotal = Number(product.numReviews ?? reviews.length ?? 0);
  const savings =
    product.originalPrice > product.price
      ? product.originalPrice - product.price
      : 0;
  const estimatedEmi = SHOW_EMI
    ? Math.max(1, Math.round(product.price / 12))
    : 0;

  return (
    <div className="mx-auto max-w-7xl px-4 pt-5 pb-36 sm:px-6 lg:py-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <BackToHomeButton />

        {/* Breadcrumb */}
        <nav
          aria-label="Breadcrumb"
          className="flex min-w-0 flex-wrap items-center gap-2 text-[14px] text-muted"
        >
          <Link to="/" className="hover:text-primary">
            Home
          </Link>
          <span>/</span>
          <Link
            to={`/products?category=${encodeURIComponent(
              typeof product.category === "object"
                ? product.category?.name || ""
                : product.category || ""
            )}`}
            className="hover:text-primary"
          >
            {typeof product.category === "object"
              ? product.category?.name
              : product.category}
          </Link>
          <span>/</span>
          <span className="min-w-0 max-w-full truncate font-medium text-ink">
            {product.name}
          </span>
        </nav>
      </div>

      {/* Main Two-Column Product Layout */}
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
        {/* Left Column: Gallery */}
        <div className="min-w-0 space-y-8 lg:col-span-6">
          <ProductGallery
            key={product._id}
            images={product.images}
            productName={product.name}
          />

          <div className="rounded-[16px] border border-border bg-white p-6 shadow-[0_6px_24px_rgba(16,32,45,0.06)]">
            <h2 className="font-serif text-[24px] font-semibold text-primary">
              Overview
            </h2>
            <p className="mt-3 text-[17px] leading-[1.65] text-muted">
              {product.description}
            </p>
          </div>
        </div>

        {/* Right Column: Sticky Buy Box */}
        <div className="min-w-0 lg:sticky lg:top-28 lg:col-span-6">
          <div className="space-y-3 rounded-[16px] border border-border bg-white p-5 shadow-[0_6px_24px_rgba(16,32,45,0.06)]">
            {/* 1. Brand & Stock */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-[14px] font-medium text-accent-text">
                {product.brand}
              </span>
              {!inStock ? (
                <span className="text-[14px] font-medium text-muted">
                  Currently out of stock
                </span>
              ) : lowStock ? (
                <span className="text-[14px] font-medium text-accent-text">
                  Only {stockCount} left
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-[14px] font-medium text-ink">
                  <span
                    className="h-2 w-2 rounded-full bg-success"
                    aria-hidden="true"
                  />
                  In stock
                </span>
              )}
            </div>

            {/* 2. Title */}
            <h1 className="font-serif text-[clamp(1.625rem,2.5vw,2.125rem)] font-semibold leading-[1.12] text-primary">
              {product.name}
            </h1>

            {/* 3. Rating (only if real reviews exist) */}
            {reviewTotal > 0 && (
              <div>
                <ProductRating
                  rating={product.rating}
                  reviewCount={reviewTotal}
                  size="md"
                  hideEmpty
                />
              </div>
            )}

            {/* 4. Price + Savings */}
            <div className="border-y border-border py-2.5">
              <div className="flex flex-wrap items-baseline gap-3">
                <span className="font-sans text-[36px] font-semibold leading-none tracking-tight text-ink tabular-nums">
                  {formatCurrency(product.price)}
                </span>

                {product.originalPrice > product.price && (
                  <span className="text-[17px] text-muted line-through tabular-nums">
                    {formatCurrency(product.originalPrice)}
                  </span>
                )}

                {product.discount > 0 && (
                  <span className="rounded-[6px] bg-accent px-2.5 py-1 text-[13px] font-semibold text-primary">
                    {product.discount}% off
                  </span>
                )}
              </div>

              {savings > 0 && (
                <p className="mt-2 text-[15px] font-medium text-success tabular-nums">
                  You save {formatCurrency(savings)}
                </p>
              )}

              {SHOW_EMI && (
                <p className="mt-1.5 text-[15px] text-muted tabular-nums">
                  EMI from {formatCurrency(estimatedEmi)}/mo
                </p>
              )}

              <p className="mt-1.5 text-[14px] text-muted">
                Inclusive of all taxes · Official GST invoice at checkout
              </p>
            </div>

            {/* 5. Key Specs (3-5 bullet highlights) */}
            {keySpecs.length > 0 && (
              <div>
                <p className="text-[15px] font-medium text-ink">
                  Key specifications
                </p>
                <ul className="mt-2 grid grid-cols-1 gap-x-4 gap-y-1 text-[14px] text-muted sm:grid-cols-2">
                  {keySpecs.map(([specKey, specVal]) => (
                    <li key={specKey} className="flex items-start gap-2.5">
                      <span
                        className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent"
                        aria-hidden="true"
                      />
                      <span>
                        <strong className="font-medium text-ink">
                          {specKey}:
                        </strong>{" "}
                        {specVal}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* 6. Quantity + Wishlist + Primary/Secondary CTAs */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="text-[14px] font-medium text-muted">Qty</span>
                  <div className="flex h-11 items-center rounded-[10px] border border-border bg-white">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      aria-label="Decrease quantity"
                      className="flex h-11 w-11 min-w-[44px] cursor-pointer items-center justify-center text-ink hover:bg-surface-alt"
                    >
                      <Minus className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <span className="w-10 text-center text-[15px] font-semibold text-ink tabular-nums">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setQuantity((q) =>
                          Math.min(product.stockQuantity ?? 10, q + 1)
                        )
                      }
                      disabled={!inStock || quantity >= (product.stockQuantity ?? 10)}
                      aria-label="Increase quantity"
                      className="flex h-11 w-11 min-w-[44px] cursor-pointer items-center justify-center text-ink hover:bg-surface-alt disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <Button
                  variant="secondary"
                  size="md"
                  onClick={() => toggleWishlist(product)}
                  aria-label={
                    saved ? "Remove from wishlist" : "Add to wishlist"
                  }
                  className="min-h-[44px] min-w-[44px]"
                >
                  <Heart
                    className={`h-4 w-4 ${
                      saved ? "fill-accent text-accent" : "text-ink"
                    }`}
                    aria-hidden="true"
                  />
                  <span>{saved ? "Saved" : "Save"}</span>
                </Button>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <Button
                  variant="primary"
                  size="lg"
                  disabled={!inStock}
                  onClick={() => addItem(product, quantity)}
                  className="min-h-[52px] w-full whitespace-nowrap"
                >
                  <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                  {inStock ? "Add to cart" : "Out of stock"}
                </Button>

                <Button
                  variant="secondary"
                  size="lg"
                  disabled={!inStock}
                  className="min-h-[52px] w-full whitespace-nowrap"
                  onClick={async () => {
                    const added = await addItem(product, quantity, {
                      silent: true,
                    });
                    if (added) {
                      navigate("/checkout");
                    }
                  }}
                >
                  Buy now
                </Button>
              </div>
            </div>

            {/* 7. Trust Strip directly beneath CTA buttons */}
            {/* TODO: Add return/replacement policy highlight here once Nivaas return policy terms are finalized. */}
            <div className="grid grid-cols-1 gap-3 border-t border-border pt-5 sm:grid-cols-3">
              <div className="flex items-center gap-2.5 text-[14px] text-ink">
                <ShieldCheck
                  className="h-4 w-4 shrink-0 text-accent"
                  aria-hidden="true"
                />
                <span>Official warranty</span>
              </div>
              <div className="flex items-center gap-2.5 text-[14px] text-ink">
                <Wrench
                  className="h-4 w-4 shrink-0 text-accent"
                  aria-hidden="true"
                />
                <span>Free installation</span>
              </div>
              <div className="flex items-center gap-2.5 text-[14px] text-ink">
                <Lock
                  className="h-4 w-4 shrink-0 text-accent"
                  aria-hidden="true"
                />
                <span>Secure payment</span>
              </div>
            </div>

            {/* Delivery PIN Code Checker */}
            <div className="rounded-[12px] border border-border bg-white p-4">
              <form
                onSubmit={handleCheckPin}
                className="flex flex-col gap-2 sm:flex-row sm:items-center"
              >
                <div className="flex items-center gap-2 text-[14px] font-medium text-ink">
                  <MapPin className="h-4 w-4 text-primary" aria-hidden="true" />
                  <span>Check delivery</span>
                </div>

                <div className="flex flex-1 gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={pincode}
                    onChange={(e) =>
                      setPincode(e.target.value.replace(/\D/g, ""))
                    }
                    placeholder="6-digit PIN code"
                    aria-label="Delivery PIN code"
                    className="h-11 min-w-0 flex-1 rounded-[10px] border border-border bg-white px-3 text-[15px] text-ink placeholder:text-muted focus:border-accent focus:outline-none"
                  />
                  <Button type="submit" variant="secondary">
                    Check
                  </Button>
                </div>
              </form>

              {pinStatus && (
                <p
                  className={`mt-2.5 flex items-start gap-2 text-[14px] ${
                    pinStatus.ok ? "text-primary" : "text-sale"
                  }`}
                >
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{pinStatus.text}</span>
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Specifications & Reviews */}
      <div className="mt-16 grid grid-cols-1 gap-10 border-t border-border pt-12 lg:grid-cols-12">
        {/* Full Technical Specifications */}
        <div className="min-w-0 lg:col-span-5">
          <h2 className="font-serif text-[clamp(2rem,3vw,2.5rem)] font-semibold text-primary">
            Technical Specifications
          </h2>

          <div className="mt-5 overflow-hidden rounded-[16px] border border-border bg-white shadow-[0_6px_24px_rgba(16,32,45,0.06)]">
            <dl className="divide-y divide-border">
              <div className="grid grid-cols-2 gap-4 px-4 py-3 text-[15px]">
                <dt className="min-w-0 break-words font-medium text-muted">Brand</dt>
                <dd className="min-w-0 break-words font-medium text-ink">{product.brand}</dd>
              </div>
              <div className="grid grid-cols-2 gap-4 px-4 py-3 text-[15px]">
                <dt className="min-w-0 break-words font-medium text-muted">Category</dt>
                <dd className="min-w-0 break-words font-medium text-ink">
                  {typeof product.category === "object"
                    ? product.category?.name
                    : product.category}
                </dd>
              </div>
              {specEntries.map(([key, val]) => (
                <div
                  key={key}
                  className="grid grid-cols-2 gap-4 px-4 py-3 text-[15px]"
                >
                  <dt className="min-w-0 break-words font-medium text-muted">{key}</dt>
                  <dd className="min-w-0 break-words font-medium text-ink">{val}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>

        {/* Customer Reviews */}
        <div className="min-w-0 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="font-serif text-[clamp(2rem,3vw,2.5rem)] font-semibold text-primary">
              Customer Reviews ({reviews.length})
            </h2>
          </div>

          {!isAuthenticated ? (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-border bg-white p-5 text-[15px]">
              <span className="text-muted">
                Sign in to share a review for this appliance.
              </span>
              <Button
                to="/login"
                state={{ from: `/products/${product._id}` }}
                variant="secondary"
                size="sm"
              >
                Sign in to review
              </Button>
            </div>
          ) : eligibilityLoading ? (
            <div className="mt-5 rounded-[16px] border border-border bg-white p-5 text-[15px] text-muted">
              Checking your review eligibility...
            </div>
          ) : reviewEligibility?.canReview ? (
            <form
              onSubmit={handleSubmit(handleReviewSubmit)}
              className="mt-5 space-y-4 rounded-[16px] border border-border bg-white p-5 shadow-[0_6px_24px_rgba(16,32,45,0.06)]"
            >
              <h3 className="font-serif text-[24px] font-semibold text-primary">
                Write a review
              </h3>

              <div>
                <span className="mb-1.5 block text-[14px] font-medium text-muted">
                  Your rating
                </span>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() =>
                        setValue("rating", star, { shouldValidate: true })
                      }
                      aria-label={`Rate ${star} stars`}
                      className="flex h-11 w-11 items-center justify-center rounded-[8px] cursor-pointer"
                    >
                      <Star
                        className={`h-5 w-5 ${
                          star <= selectedRating
                            ? "fill-accent text-accent"
                            : "text-border"
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="review-title" className="sr-only">
                  Review headline
                </label>
                <input
                  id="review-title"
                  type="text"
                  {...register("title")}
                  placeholder="Headline for your experience"
                  className="h-11 w-full rounded-[10px] border border-border bg-white px-3.5 text-[15px] text-ink placeholder:text-muted focus:border-accent focus:outline-none"
                />
                {errors.title && (
                  <p className="mt-1 text-[14px] text-sale">
                    {errors.title.message}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="review-comment" className="sr-only">
                  Review comment
                </label>
                <textarea
                  id="review-comment"
                  rows={3}
                  {...register("comment")}
                  placeholder="Share how this appliance performs in daily use..."
                  className="w-full rounded-[10px] border border-border bg-white p-3.5 text-[15px] text-ink placeholder:text-muted focus:border-accent focus:outline-none"
                />
                {errors.comment && (
                  <p className="mt-1 text-[14px] text-sale">
                    {errors.comment.message}
                  </p>
                )}
              </div>

              <Button
                type="submit"
                variant="primary"
                isLoading={isSubmitting}
              >
                Submit review
              </Button>
            </form>
          ) : (
            <div className="mt-5 rounded-[16px] border border-border bg-white p-5">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                <div>
                  <h3 className="font-serif text-[20px] font-semibold text-primary">
                    {reviewEligibility?.reason === "ALREADY_REVIEWED"
                      ? "Review already submitted"
                      : reviewEligibility?.reason === "CHECK_FAILED"
                        ? "Eligibility check unavailable"
                        : "Verified purchase required"}
                  </h3>
                  <p className="mt-1 text-[15px] leading-relaxed text-muted">
                    {reviewEligibility?.message ||
                      "You cannot submit a review at this time."}
                  </p>
                  {reviewEligibility?.reason === "CHECK_FAILED" && (
                    <button
                      type="button"
                      onClick={loadDetails}
                      className="mt-3 text-[15px] font-semibold text-primary underline"
                    >
                      Try again
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="mt-6 space-y-4">
            {reviews.length === 0 ? (
              <p className="rounded-[16px] border border-border bg-white p-6 text-[15px] text-muted">
                No reviews yet for this model.
              </p>
            ) : (
              reviews.map((rev) => (
                <article
                  key={rev._id}
                  className="rounded-[16px] border border-border bg-white p-5 shadow-[0_6px_24px_rgba(16,32,45,0.06)]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <ProductRating rating={rev.rating} showCount={false} />
                    <span className="text-[14px] text-muted">
                      {formatDate(rev.createdAt)}
                    </span>
                  </div>
                  <p className="mt-2 text-[17px] font-semibold text-ink">
                    {rev.title}
                  </p>
                  <p className="mt-1.5 text-[15px] leading-relaxed text-muted">
                    {rev.comment}
                  </p>
                  <p className="mt-3 text-[14px] font-medium text-ink">
                    — {rev.user?.name || rev.userName || "Customer"}
                  </p>
                </article>
              ))
            )}
          </div>
        </div>
      </div>

      <RelatedProducts products={related} />

      {/* Mobile Sticky Bottom Bar (price + Add to cart, safe-area inset aware) */}
      <div
        className="fixed inset-x-0 bottom-[calc(58px+env(safe-area-inset-bottom))] z-[35] border-t border-border bg-white px-4 py-3 shadow-[0_-10px_30px_-15px_rgba(16,32,45,0.2)] lg:hidden"
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="font-sans text-[20px] font-semibold leading-tight text-ink tabular-nums sm:text-[22px]">
              {formatCurrency(product.price)}
            </p>
            {savings > 0 && (
              <p className="truncate text-[14px] font-medium text-success tabular-nums">
                You save {formatCurrency(savings)}
              </p>
            )}
          </div>

          <Button
            variant="primary"
            size="lg"
            disabled={!inStock}
            onClick={() => addItem(product, quantity)}
            className="min-h-[48px] shrink-0 whitespace-nowrap px-4 text-[14px] sm:flex-1 sm:max-w-[220px] sm:text-[15px]"
          >
            <ShoppingBag className="h-4 w-4 shrink-0" aria-hidden="true" />
            {inStock ? "Add to cart" : "Out of stock"}
          </Button>
        </div>
      </div>
    </div>
  );
}
