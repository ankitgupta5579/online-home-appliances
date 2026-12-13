import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  CheckCircle2,
  Heart,
  MapPin,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Star,
  Truck,
} from "lucide-react";
import { toast } from "sonner";

import { getProductById } from "../services/productService";
import {
  createReview,
  getProductReviews,
  getReviewEligibility,
} from "../services/reviewService";

import { formatCurrency } from "../utils/formatCurrency";
import { formatDate } from "../utils/formatDate";
import {
  indianPinRegex,
  reviewSchema,
} from "../utils/validators";

import { usePageTitle } from "../utils/usePageTitle";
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

  // Review eligibility states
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

  // ==========================================
  // LOAD PRODUCT DETAILS AND REVIEWS
  // ==========================================
  const loadDetails = useCallback(async () => {
    setLoading(true);
    setError(null);

    // Reset eligibility whenever product or authentication changes
    setReviewEligibility(null);

    if (isAuthenticated) {
      setEligibilityLoading(true);
    } else {
      setEligibilityLoading(false);
    }

    try {
      const [{ product: prod, related: rel }, revs] =
        await Promise.all([
          getProductById(id),
          getProductReviews(id),
        ]);

      setProduct(prod);
      setRelated(rel || []);

      // Backend returns reviews inside a reviews property
      setReviews(revs.reviews || []);

      // Sync rating information with backend
      setProduct((prev) => ({
        ...prev,
        rating: revs.averageRating ?? prev?.rating ?? 0,
        numReviews: revs.totalReviews ?? prev?.numReviews ?? 0,
        reviewCount: revs.totalReviews ?? prev?.reviewCount ?? 0,
      }));

      setQuantity(1);

      // Check eligibility separately so a failure here
      // does not prevent the product page from loading.
      if (isAuthenticated) {
        try {
          const eligibility = await getReviewEligibility(id);
          setReviewEligibility(eligibility);
        } catch (eligibilityError) {
          console.error(
            "Review eligibility check failed:",
            eligibilityError
          );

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
        err.response?.data?.message ||
          err.message ||
          "Could not load appliance details."
      );

      setEligibilityLoading(false);
    } finally {
      setLoading(false);
    }
  }, [id, isAuthenticated]);

  useEffect(() => {
    loadDetails();
  }, [loadDetails]);

  // ==========================================
  // CHECK DELIVERY PIN CODE
  // ==========================================
  const handleCheckPin = (e) => {
    e.preventDefault();

    if (!indianPinRegex.test(pincode.trim())) {
      setPinStatus({
        ok: false,
        text: "Enter a valid 6-digit Indian PIN code (e.g., 400050).",
      });
      return;
    }

    setPinStatus({
      ok: true,
      text: `Delivery available to ${pincode.trim()} within 2–4 business days with scheduled brand installation.`,
    });
  };

  // ==========================================
  // SUBMIT CUSTOMER REVIEW
  // ==========================================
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

      reset({
        rating: 5,
        title: "",
        comment: "",
      });
    } catch (err) {
      const status = err.response?.status;
      const message =
        err.response?.data?.message ||
        err.message ||
        "Could not submit review.";

      // Handle backend eligibility rejection
      if (status === 403) {
        setReviewEligibility({
          canReview: false,
          reason: "NOT_ELIGIBLE",
          message,
        });
      }

      // Handle duplicate review rejection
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

  // ==========================================
  // LOADING STATE
  // ==========================================
  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <DetailSkeleton />
      </div>
    );
  }

  // ==========================================
  // ERROR STATE
  // ==========================================
  if (error || !product) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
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

  const inStock = (product.stockQuantity ?? 0) > 0;
  const saved = isWishlisted(product._id);
  const specEntries = Object.entries(product.specifications || {});

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:py-12">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <BackToHomeButton />
      </div>

      {/* Breadcrumb */}
      <nav
        aria-label="Breadcrumb"
        className="mb-6 flex flex-wrap items-center gap-2 text-xs text-muted"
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

        <span className="truncate font-medium text-ink">
          {product.name}
        </span>
      </nav>

      {/* Main Product Grid */}
      <div className="grid gap-10 lg:grid-cols-12">

        <div className="lg:col-span-6">
          <ProductGallery
            images={product.images}
            productName={product.name}
            brand={product.brand}
            category={
              typeof product.category === "object"
                ? product.category?.name || ""
                : product.category || ""
            }
          />
        </div>

        <div className="space-y-6 lg:col-span-6">

          <div>
            <div className="flex flex-wrap items-center gap-3">

              <span className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">
                {product.brand}
              </span>

              <span
                className={`rounded-[6px] px-2.5 py-0.5 text-xs font-semibold ${
                  inStock
                    ? "bg-success/15 text-success"
                    : "bg-sale/10 text-sale"
                }`}
              >
                {inStock
                  ? `In stock (${product.stockQuantity} available)`
                  : "Currently out of stock"}
              </span>

            </div>

            <h1 className="mt-2 font-serif text-2xl font-semibold leading-snug text-ink sm:text-3xl">
              {product.name}
            </h1>

            <div className="mt-3">
              <ProductRating
                rating={product.rating}
                reviewCount={product.numReviews ?? reviews.length}
                size="md"
              />
            </div>
          </div>

          {/* Price */}
          <div className="rounded-[12px] border border-bone bg-surface p-5">
            <div className="flex flex-wrap items-baseline gap-3">

              <span className="text-2xl font-bold text-ink sm:text-3xl">
                {formatCurrency(product.price)}
              </span>

              {product.originalPrice > product.price && (
                <span className="text-base text-muted line-through">
                  {formatCurrency(product.originalPrice)}
                </span>
              )}

              {product.discount > 0 && (
                <span className="rounded-[6px] bg-sale px-2 py-0.5 text-xs font-semibold text-surface">
                  Save {product.discount}%
                </span>
              )}

            </div>

            <p className="mt-1 text-xs text-muted">
              Inclusive of all taxes · GST invoice provided at checkout
            </p>
          </div>

          <p className="text-sm leading-relaxed text-muted">
            {product.description}
          </p>

          {/* Quantity & Actions */}
          <div className="space-y-3">

            <div className="flex flex-wrap items-center gap-3">

              <div className="flex h-11 items-center rounded-[8px] border border-bone bg-surface">

                <button
                  type="button"
                  onClick={() =>
                    setQuantity((q) => Math.max(1, q - 1))
                  }
                  aria-label="Decrease quantity"
                  className="flex h-11 w-11 items-center justify-center text-ink hover:bg-bg cursor-pointer"
                >
                  <Minus className="h-4 w-4" />
                </button>

                <span className="w-10 text-center text-sm font-semibold text-ink">
                  {quantity}
                </span>

                <button
                  type="button"
                  onClick={() =>
                    setQuantity((q) =>
                      Math.min(product.stockQuantity || 10, q + 1)
                    )
                  }
                  aria-label="Increase quantity"
                  className="flex h-11 w-11 items-center justify-center text-ink hover:bg-bg cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                </button>

              </div>

              <Button
                variant="primary"
                size="lg"
                disabled={!inStock}
                onClick={() => addItem(product, quantity)}
                className="flex-1 min-w-[170px]"
              >
                <ShoppingBag className="h-4 w-4" />
                Add to cart
              </Button>

              <Button
                variant="secondary"
                size="lg"
                onClick={() => toggleWishlist(product)}
                aria-label={
                  saved ? "Remove from wishlist" : "Add to wishlist"
                }
              >
                <Heart
                  className={`h-4 w-4 ${
                    saved ? "fill-sale text-sale" : "text-ink"
                  }`}
                />

                <span className="hidden sm:inline">
                  {saved ? "Saved" : "Wishlist"}
                </span>
              </Button>

            </div>

            <Button
              variant="outline"
              size="lg"
              disabled={!inStock}
              className="w-full"
              onClick={async () => {
                const added = await addItem(product, quantity);
                if (added) {
                  navigate("/checkout");
                }
              }}
            >
              Buy now
            </Button>

          </div>

          {/* Delivery PIN Code Checker */}
          <div className="rounded-[12px] border border-bone bg-surface p-4">

            <form
              onSubmit={handleCheckPin}
              className="flex flex-col gap-2 sm:flex-row sm:items-center"
            >

              <div className="flex items-center gap-2 text-sm font-medium text-ink">
                <MapPin className="h-4 w-4 text-primary" />
                <span>Check delivery</span>
              </div>

              <div className="flex flex-1 gap-2">

                <input
                  type="text"
                  maxLength={6}
                  value={pincode}
                  onChange={(e) =>
                    setPincode(e.target.value.replace(/\D/g, ""))
                  }
                  placeholder="Enter 6-digit PIN code"
                  aria-label="Delivery PIN code"
                  className="h-11 flex-1 rounded-[8px] border border-bone bg-bg px-3 text-sm text-ink focus:border-primary focus:bg-surface focus:outline-none"
                />

                <Button type="submit" variant="secondary">
                  Check
                </Button>

              </div>
            </form>

            {pinStatus && (
              <p
                className={`mt-2.5 flex items-start gap-2 text-xs ${
                  pinStatus.ok ? "text-success" : "text-sale"
                }`}
              >
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{pinStatus.text}</span>
              </p>
            )}

          </div>

          {/* Service Highlights */}
          <div className="grid gap-3 text-xs text-muted sm:grid-cols-2">

            <div className="flex items-center gap-2.5 rounded-[8px] border border-bone bg-surface p-3">
              <Truck className="h-4 w-4 shrink-0 text-primary" />
              <span>Insured white-glove doorstep delivery</span>
            </div>

            <div className="flex items-center gap-2.5 rounded-[8px] border border-bone bg-surface p-3">
              <ShieldCheck className="h-4 w-4 shrink-0 text-primary" />
              <span>Manufacturer warranty & authorised service</span>
            </div>

          </div>

        </div>
      </div>

      {/* Specifications & Reviews */}
      <div className="mt-14 grid gap-10 border-t border-bone pt-12 lg:grid-cols-12">

        {/* Specifications */}
        <div className="lg:col-span-5">

          <h2 className="font-serif text-2xl font-semibold text-ink">
            Technical Specifications
          </h2>

          <div className="mt-5 overflow-hidden rounded-[12px] border border-bone bg-surface">
            <dl className="divide-y divide-bone">

              <div className="grid grid-cols-2 gap-4 px-4 py-3 text-sm">
                <dt className="font-medium text-muted">Brand</dt>
                <dd className="font-medium text-ink">
                  {product.brand}
                </dd>
              </div>

              <div className="grid grid-cols-2 gap-4 px-4 py-3 text-sm">
                <dt className="font-medium text-muted">Category</dt>
                <dd className="font-medium text-ink">
                  {typeof product.category === "object"
                    ? product.category?.name
                    : product.category}
                </dd>
              </div>

              {specEntries.map(([key, val]) => (
                <div
                  key={key}
                  className="grid grid-cols-2 gap-4 px-4 py-3 text-sm"
                >
                  <dt className="font-medium text-muted">{key}</dt>
                  <dd className="font-medium text-ink">{val}</dd>
                </div>
              ))}

            </dl>
          </div>

        </div>

        {/* Customer Reviews */}
        <div className="lg:col-span-7">

          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="font-serif text-2xl font-semibold text-ink">
              Customer Reviews ({reviews.length})
            </h2>
          </div>

          {/* Review Eligibility and Form */}
          {!isAuthenticated ? (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-bone bg-surface p-4 text-sm">

              <span className="text-muted">
                Sign in to share a review for this appliance.
              </span>

              <Link
                to="/login"
                state={{ from: `/products/${product._id}` }}
              >
                <Button variant="secondary" size="sm">
                  Sign in to review
                </Button>
              </Link>

            </div>
          ) : eligibilityLoading ? (
            <div className="mt-5 rounded-[12px] border border-bone bg-surface p-5 text-sm text-muted">
              Checking your review eligibility...
            </div>
          ) : reviewEligibility?.canReview ? (
            <form
              onSubmit={handleSubmit(handleReviewSubmit)}
              className="mt-5 space-y-4 rounded-[12px] border border-bone bg-surface p-5"
            >

              <h3 className="text-sm font-semibold text-ink">
                Write a review
              </h3>

              <div>

                <span className="mb-1.5 block text-xs font-medium text-muted">
                  Your rating
                </span>

                <div className="flex items-center gap-1">

                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() =>
                        setValue("rating", star, {
                          shouldValidate: true,
                        })
                      }
                      aria-label={`Rate ${star} stars`}
                      className="p-1 cursor-pointer"
                    >
                      <Star
                        className={`h-5 w-5 ${
                          star <= selectedRating
                            ? "fill-accent text-accent"
                            : "text-bone"
                        }`}
                      />
                    </button>
                  ))}

                </div>
              </div>

              <div>

                <input
                  type="text"
                  {...register("title")}
                  placeholder="Headline for your experience"
                  className="h-11 w-full rounded-[8px] border border-bone bg-bg px-3.5 text-sm text-ink focus:border-primary focus:bg-surface focus:outline-none"
                />

                {errors.title && (
                  <p className="mt-1 text-xs text-sale">
                    {errors.title.message}
                  </p>
                )}

              </div>

              <div>

                <textarea
                  rows={3}
                  {...register("comment")}
                  placeholder="Share how this appliance performs in daily use..."
                  className="w-full rounded-[8px] border border-bone bg-bg p-3.5 text-sm text-ink focus:border-primary focus:bg-surface focus:outline-none"
                />

                {errors.comment && (
                  <p className="mt-1 text-xs text-sale">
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
            <div className="mt-5 rounded-[12px] border border-bone bg-surface p-5">

              <div className="flex items-start gap-3">

                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-primary" />

                <div>
                  <h3 className="text-sm font-semibold text-ink">
                    {reviewEligibility?.reason === "ALREADY_REVIEWED"
                      ? "Review already submitted"
                      : reviewEligibility?.reason === "CHECK_FAILED"
                        ? "Eligibility check unavailable"
                        : "Verified purchase required"}
                  </h3>

                  <p className="mt-1 text-sm leading-relaxed text-muted">
                    {reviewEligibility?.message ||
                      "You cannot submit a review at this time."}
                  </p>

                  {reviewEligibility?.reason === "CHECK_FAILED" && (
                    <button
                      type="button"
                      onClick={loadDetails}
                      className="mt-3 text-sm font-semibold text-primary hover:underline"
                    >
                      Try again
                    </button>
                  )}
                </div>

              </div>
            </div>
          )}

          {/* Review List */}
          <div className="mt-6 space-y-4">

            {reviews.length === 0 ? (
              <p className="rounded-[12px] border border-bone bg-surface p-6 text-sm text-muted">
                No reviews yet for this model.
              </p>
            ) : (
              reviews.map((rev) => (
                <article
                  key={rev._id}
                  className="rounded-[12px] border border-bone bg-surface p-5"
                >

                  <div className="flex flex-wrap items-center justify-between gap-2">

                    <ProductRating
                      rating={rev.rating}
                      showCount={false}
                    />

                    <span className="text-xs text-muted">
                      {formatDate(rev.createdAt)}
                    </span>

                  </div>

                  <h4 className="mt-2 text-sm font-semibold text-ink">
                    {rev.title}
                  </h4>

                  <p className="mt-1.5 text-sm leading-relaxed text-muted">
                    {rev.comment}
                  </p>

                  <p className="mt-3 text-xs font-medium text-ink">
                    — {rev.user?.name || rev.userName || "Customer"}
                  </p>

                </article>
              ))
            )}

          </div>

        </div>
      </div>

      <RelatedProducts products={related} />

    </div>
  );
}
