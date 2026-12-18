import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  CheckCircle2,
  Lock,
  ShieldCheck,
  Truck,
  Wrench,
} from "lucide-react";
import { Swiper, SwiperSlide } from "swiper/react";
import { A11y, Navigation, Pagination as SwiperPagination } from "swiper/modules";
import "swiper/css";
import "swiper/css/navigation";
import "swiper/css/pagination";
import { toast } from "sonner";
import { brand } from "../config/brand";
import { USE_MOCK } from "../services/api";
import { getCategories, getFeaturedProducts } from "../services/productService";
import { getProductReviews } from "../services/reviewService";
import { subscribeNewsletter } from "../services/newsletterService";
import { usePageTitle } from "../utils/usePageTitle";
import { formatDate } from "../utils/formatDate";
import ProductGrid from "../components/products/ProductGrid";
import ProductCard from "../components/products/ProductCard";
import ProductRating from "../components/products/ProductRating";
import ProductImage from "../components/common/ProductImage";
import { ProductGridSkeleton } from "../components/common/Loader";
import ErrorState from "../components/common/ErrorState";
import Button from "../components/common/Button";

const HERO_IMAGE_URL =
  "https://images.unsplash.com/photo-1556911220-bff31c812dba?auto=format&fit=crop&w=1200&q=80";

const TRUST_ITEMS = [
  { label: "Free delivery on orders above ₹1,000", icon: Truck },
  // TODO: Confirm brand-wise installation charges/timelines per category and region.
  { label: "Brand installation", icon: Wrench },
  { label: "Official GST warranty", icon: ShieldCheck },
  { label: "Secure payments (Razorpay)", icon: Lock },
];

async function fetchRealStorefrontReviews(featuredData) {
  if (USE_MOCK || !featuredData) return [];

  const buckets = [
    ...(featuredData.bestSellers || []),
    ...(featuredData.featured || []),
    ...(featuredData.trending || []),
    ...(featuredData.recommended || []),
    ...(featuredData.offers || []),
  ];

  const uniqueReviewedProducts = [];
  const seenIds = new Set();

  for (const product of buckets) {
    if (!product?._id || seenIds.has(product._id)) continue;
    const count = product.numReviews ?? product.reviewCount ?? 0;
    if (count > 0) {
      seenIds.add(product._id);
      uniqueReviewedProducts.push(product);
    }
    if (uniqueReviewedProducts.length >= 4) break;
  }

  if (uniqueReviewedProducts.length === 0) return [];

  const settled = await Promise.allSettled(
    uniqueReviewedProducts.map(async (product) => {
      const res = await getProductReviews(product._id);
      const list = Array.isArray(res?.reviews) ? res.reviews : [];
      return list.map((rev) => ({
        ...rev,
        productId: product._id,
        productName: product.name,
      }));
    })
  );

  const collected = [];
  const seenReviewIds = new Set();

  for (const result of settled) {
    if (result.status !== "fulfilled") continue;
    for (const rev of result.value) {
      if (!rev?._id || seenReviewIds.has(rev._id) || !rev.comment) continue;
      seenReviewIds.add(rev._id);
      collected.push(rev);
    }
  }

  return collected.slice(0, 3);
}

export default function Home() {
  usePageTitle();
  const [categories, setCategories] = useState([]);
  const [sections, setSections] = useState(null);
  const [customerReviews, setCustomerReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [newsletterEmail, setNewsletterEmail] = useState("");
  const [newsletterLoading, setNewsletterLoading] = useState(false);
  const [newsletterFeedback, setNewsletterFeedback] = useState(null);

  const loadHome = async () => {
    setLoading(true);
    setError(null);
    try {
      const [cats, featuredData] = await Promise.all([
        getCategories(),
        getFeaturedProducts(),
      ]);
      setCategories(cats);
      setSections(featuredData);
      const realReviews = await fetchRealStorefrontReviews(featuredData);
      setCustomerReviews(realReviews);
    } catch (err) {
      setError(
        err?.message === "Network Error" || !err?.response
          ? "Our store server is waking up. Please tap Try again in a few seconds."
          : err.response?.data?.message ||
              err.message ||
              "Could not load storefront catalog."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let ignore = false;
    Promise.all([getCategories(), getFeaturedProducts()])
      .then(async ([cats, featuredData]) => {
        if (ignore) return;
        setCategories(cats);
        setSections(featuredData);
        setError(null);
        const realReviews = await fetchRealStorefrontReviews(featuredData);
        if (!ignore) {
          setCustomerReviews(realReviews);
        }
      })
      .catch((err) => {
        if (!ignore) {
          setError(
            err?.message === "Network Error" || !err?.response
              ? "Our store server is waking up. Please tap Try again in a few seconds."
              : err.response?.data?.message ||
                  err.message ||
                  "Could not load storefront catalog."
          );
        }
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, []);

  const handleNewsletterSubmit = async (e) => {
    e.preventDefault();
    if (newsletterLoading) return;

    const trimmed = newsletterEmail.trim();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setNewsletterFeedback({
        type: "error",
        text: "Please enter a valid email address.",
      });
      toast.error("Please enter a valid email address.");
      return;
    }

    setNewsletterLoading(true);
    setNewsletterFeedback(null);

    try {
      const res = await subscribeNewsletter(trimmed, "homepage");
      const msg =
        res?.message || `Subscribed ${trimmed} to ${brand.name} updates.`;
      toast.success(msg);
      setNewsletterFeedback({ type: "success", text: msg });
      setNewsletterEmail("");
    } catch (err) {
      const status = err.response?.status;
      const msg =
        err.response?.data?.message ||
        err.message ||
        "Could not subscribe right now. Please try again.";
      if (status === 409) {
        toast.info(msg);
        setNewsletterFeedback({ type: "info", text: msg });
      } else {
        toast.error(msg);
        setNewsletterFeedback({ type: "error", text: msg });
      }
    } finally {
      setNewsletterLoading(false);
    }
  };

  const visibleCategories = categories
    .filter((cat) => (cat.productCount ?? 0) > 0)
    .slice(0, 8);

  return (
    <div className="bg-white">
      {/* Hero Section */}
      <section className="mx-auto max-w-7xl px-4 pt-6 pb-6 sm:px-6 sm:pt-8 sm:pb-8 lg:pt-10 lg:pb-8">
        <div className="hero-fade-up grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12">
          <div className="min-w-0 space-y-5 lg:col-span-6">
            <h1 className="max-w-[16ch] font-serif text-[clamp(2.125rem,5vw,4.25rem)] font-semibold leading-[1.04] tracking-[-0.02em] text-primary">
              Appliances engineered for calmer, quieter living.
            </h1>
            <p className="max-w-xl text-[17px] leading-[1.65] text-muted">
              {brand.tagline} Discover energy-rated refrigerators, inverter air
              conditioners, front-load washers, and kitchen essentials delivered
              across India.
            </p>
            <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
              <Button
                to="/products"
                variant="primary"
                size="lg"
                className="min-h-[52px] w-full px-7 text-[15px] sm:w-auto sm:px-8"
              >
                Explore catalogue
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
              <Button
                to="/products?sort=popularity"
                variant="secondary"
                size="lg"
                className="min-h-[52px] w-full px-5 text-[15px] sm:w-auto sm:px-6"
              >
                Shop best sellers
              </Button>
            </div>
          </div>

          <div className="min-w-0 lg:col-span-6">
            <div className="overflow-hidden rounded-[16px] border border-accent bg-white p-3 shadow-[0_6px_24px_rgba(16,32,45,0.06)] sm:p-4">
              <ProductImage
                src={HERO_IMAGE_URL}
                alt="Modern residential kitchen outfitted with refined appliances"
                aspectClass="aspect-[4/3]"
                bgClass="bg-white"
                fitMode="cover"
                className="rounded-[12px]"
                width={1200}
                height={900}
                priority
              />
            </div>
          </div>
        </div>
      </section>

      {/* Trust Row under Hero */}
      <section
        aria-label="Service assurances"
        className="border-t border-border bg-white"
      >
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-4 px-4 py-5 sm:grid-cols-2 sm:gap-5 sm:px-6 lg:grid-cols-[1.28fr_1fr_1fr_1.08fr]">
          {TRUST_ITEMS.map(({ label, icon: Icon }) => (
            <div key={label} className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-accent/45 bg-surface-alt text-accent">
                <Icon className="h-5 w-5 stroke-[1.75]" aria-hidden="true" />
              </span>
              <span className="text-[15px] font-medium leading-snug text-ink">{label}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Featured Categories */}
      {visibleCategories.length > 0 && (
        <section className="bg-white">
          <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:py-20">
            <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="font-serif text-[clamp(2rem,3.6vw,3rem)] font-semibold leading-[1.12] text-primary">
                  Featured Categories
                </h2>
                <p className="mt-2 text-[17px] text-muted">
                  Browse essential home appliances curated by room and daily use.
                </p>
              </div>
              <Link
                to="/products"
                className="inline-flex min-h-[44px] items-center gap-1.5 text-[15px] font-medium text-primary underline decoration-accent/60 underline-offset-4 transition-colors hover:decoration-accent"
              >
                View all appliances
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 sm:gap-6 lg:grid-cols-4">
              {visibleCategories.map((cat) => (
                <Link
                  key={cat._id}
                  to={`/products?category=${encodeURIComponent(cat.name)}`}
                  className="group overflow-hidden rounded-[16px] border border-border bg-white shadow-[0_6px_24px_rgba(16,32,45,0.06)] transition-all duration-200 hover:border-accent hover:shadow-[0_10px_30px_rgba(16,32,45,0.10)]"
                >
                  <ProductImage
                    src={cat.image}
                    alt={cat.name}
                    aspectClass="aspect-[4/3]"
                    bgClass="bg-white"
                    fitMode="contain"
                    paddingClass="p-4 sm:p-5"
                    className="border-b border-border/60"
                    width={640}
                    height={480}
                    imgClassName="transition-transform duration-200 group-hover:scale-[1.03]"
                  />
                  <div className="p-3.5 sm:p-4">
                    <p className="text-[15px] font-semibold leading-snug text-ink decoration-accent decoration-2 underline-offset-4 group-hover:underline sm:text-[17px]">
                      {cat.name}
                    </p>
                    <p className="mt-1 text-[14px] text-muted">
                      {cat.productCount}{" "}
                      {cat.productCount === 1 ? "model" : "models"}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {error ? (
        <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:py-20">
          <ErrorState onRetry={loadHome} message={error} />
        </section>
      ) : loading ? (
        <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:py-20">
          <ProductGridSkeleton count={4} />
        </section>
      ) : (
        <>
          {/* Best Sellers */}
          {(sections?.bestSellers || []).length > 0 && (
          <section className="bg-white">
            <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:py-20">
              <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h2 className="font-serif text-[clamp(2rem,3.6vw,3rem)] font-semibold leading-[1.12] text-primary">
                    Best Sellers
                  </h2>
                  <p className="mt-2 text-[17px] text-muted">
                    Popular models trusted across Indian homes for quiet performance and lower running costs.
                  </p>
                </div>
                <Link
                  to="/products?sort=popularity"
                  className="inline-flex min-h-[44px] items-center gap-1.5 text-[15px] font-medium text-primary underline decoration-accent/60 underline-offset-4 transition-colors hover:decoration-accent"
                >
                  See all best sellers
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
              <ProductGrid products={(sections?.bestSellers || []).slice(0, 4)} />
            </div>
          </section>
          )}

          {/* Special Offers Band */}
          {(sections?.offers || []).length > 0 && (
          <section className="bg-surface-alt py-12 lg:py-20">
            <div className="mx-auto max-w-7xl px-4 sm:px-6">
              <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h2 className="font-serif text-[clamp(2rem,3.6vw,3rem)] font-semibold leading-[1.12] text-primary">
                    Special Offers
                  </h2>
                  <p className="mt-2 text-[17px] text-muted">
                    Direct savings on energy-efficient inverter models with full manufacturer warranty.
                  </p>
                </div>
                <Link
                  to="/products?sort=price_asc"
                  className="inline-flex min-h-[44px] items-center gap-1.5 text-[15px] font-medium text-primary underline decoration-accent/60 underline-offset-4 transition-colors hover:decoration-accent"
                >
                  Shop all offers
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
              <ProductGrid products={(sections?.offers || []).slice(0, 4)} />
            </div>
          </section>
          )}

          {/* Trending Carousel (Swiper) */}
          {(sections?.trending?.length ? sections.trending : sections?.featured || []).length > 0 && (
          <section className="bg-white">
            <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:py-20">
              <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h2 className="font-serif text-[clamp(2rem,3.6vw,3rem)] font-semibold leading-[1.12] text-primary">
                    Trending Now
                  </h2>
                  <p className="mt-2 text-[17px] text-muted">
                    Recent arrivals and frequently compared appliances in our studio collection.
                  </p>
                </div>
                <Link
                  to="/products?sort=newest"
                  className="inline-flex min-h-[44px] items-center gap-1.5 text-[15px] font-medium text-primary underline decoration-accent/60 underline-offset-4 transition-colors hover:decoration-accent"
                >
                  Browse newest
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>

              <Swiper
                modules={[A11y, Navigation, SwiperPagination]}
                spaceBetween={24}
                slidesPerView={1}
                navigation
                pagination={{ clickable: true }}
                a11y={{
                  enabled: true,
                  prevSlideMessage: "Previous trending appliances",
                  nextSlideMessage: "Next trending appliances",
                  paginationBulletMessage: "Go to slide {{index}}",
                }}
                breakpoints={{
                  640: { slidesPerView: 2 },
                  1024: { slidesPerView: 3 },
                  1280: { slidesPerView: 4 },
                }}
                className="!pb-12"
              >
                {(sections?.trending?.length ? sections.trending : sections?.featured || []).map((product) => (
                  <SwiperSlide key={product._id} className="h-auto">
                    <ProductCard product={product} />
                  </SwiperSlide>
                ))}
              </Swiper>
            </div>
          </section>
          )}

          {/* Recommended For Your Home */}
          {(sections?.recommended || []).length > 0 && (
          <section className="bg-white">
            <div className="mx-auto max-w-7xl px-4 pb-12 sm:px-6 lg:pb-20">
              <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h2 className="font-serif text-[clamp(2rem,3.6vw,3rem)] font-semibold leading-[1.12] text-primary">
                    Recommended for Your Home
                  </h2>
                  <p className="mt-2 text-[17px] text-muted">
                    Balanced capacity, durable build quality, and verified ratings for everyday reliability.
                  </p>
                </div>
                <Link
                  to="/products?sort=rating"
                  className="inline-flex min-h-[44px] items-center gap-1.5 text-[15px] font-medium text-primary underline decoration-accent/60 underline-offset-4 transition-colors hover:decoration-accent"
                >
                  Top rated
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
              <ProductGrid products={(sections?.recommended || []).slice(0, 4)} />
            </div>
          </section>
          )}
        </>
      )}

      {/* Brands Strip: dynamically rendered from active store brands so every link opens real products */}
      {(sections?.availableBrands || []).length > 0 && (
        <section className="bg-surface-alt py-12 lg:py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <p className="text-center text-[15px] font-medium text-muted">
              Brands in our collection
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-x-8 gap-y-4">
              {(sections?.availableBrands || []).map((brandName) => (
                <Link
                  key={brandName}
                  to={`/products?brand=${encodeURIComponent(brandName)}`}
                  className="inline-flex min-h-[44px] items-center font-serif text-[20px] font-semibold tracking-wide text-muted transition-colors hover:text-primary"
                >
                  {brandName}
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Social Proof: render ONLY when real approved customer reviews exist in DB */}
      {customerReviews.length > 0 && (
        <section className="bg-surface-alt pb-12 sm:pb-16 lg:pb-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="mb-10">
              <h2 className="font-serif text-[clamp(2rem,3.6vw,3rem)] font-semibold leading-[1.12] text-primary">
                What customers say
              </h2>
              <p className="mt-2 text-[17px] text-muted">
                Verified reviews shared by homeowners after delivery and installation.
              </p>
            </div>

            <div
              className={`grid gap-6 ${
                customerReviews.length === 1
                  ? "mx-auto max-w-xl grid-cols-1"
                  : customerReviews.length === 2
                    ? "md:grid-cols-2"
                    : "md:grid-cols-3"
              }`}
            >
              {customerReviews.map((rev) => (
                <blockquote
                  key={rev._id}
                  className="flex flex-col justify-between rounded-[16px] border border-border bg-white p-6 shadow-[0_6px_24px_rgba(16,32,45,0.06)]"
                >
                  <div>
                    <ProductRating
                      rating={rev.rating}
                      showCount={false}
                      size="md"
                    />
                    {rev.title && (
                      <p className="mt-3 font-serif text-[20px] font-semibold text-primary">
                        {rev.title}
                      </p>
                    )}
                    <p className="mt-2 text-[16px] leading-relaxed text-ink">
                      &ldquo;{rev.comment}&rdquo;
                    </p>
                  </div>
                  <footer className="mt-6 border-t border-border pt-4">
                    <div className="flex flex-wrap items-center gap-2 text-[15px]">
                      <CheckCircle2
                        className="h-4 w-4 shrink-0 text-primary"
                        aria-hidden="true"
                      />
                      <span className="font-semibold text-ink">
                        {rev.userName || "Verified Buyer"}
                      </span>
                      {rev.createdAt && (
                        <span className="text-[14px] text-muted">
                          · {formatDate(rev.createdAt)}
                        </span>
                      )}
                    </div>
                    {rev.productName && rev.productId && (
                      <Link
                        to={`/products/${rev.productId}`}
                        className="mt-1.5 inline-block text-[14px] text-primary underline decoration-accent/60 underline-offset-4 hover:decoration-accent"
                      >
                        {rev.productName}
                      </Link>
                    )}
                  </footer>
                </blockquote>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Newsletter */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:py-20">
        <div className="flex flex-col items-start justify-between gap-8 rounded-[16px] border border-border bg-white p-5 shadow-[0_6px_24px_rgba(16,32,45,0.06)] sm:p-8 lg:flex-row lg:items-center lg:p-10">
          <div className="max-w-lg">
            <h2 className="font-serif text-[clamp(2rem,3.6vw,3rem)] font-semibold leading-[1.12] text-primary">
              Seasonal launches &amp; appliance guides
            </h2>
            <p className="mt-2 text-[17px] text-muted">
              Receive buying notes, energy-efficiency tips, and early access to festival offers from {brand.name}.
            </p>
          </div>
          <div className="w-full max-w-md">
            <form
              onSubmit={handleNewsletterSubmit}
              className="flex w-full flex-col gap-3 sm:flex-row"
              noValidate
            >
              <input
                id="newsletter-email"
                name="newsletterEmail"
                type="email"
                value={newsletterEmail}
                disabled={newsletterLoading}
                onChange={(e) => {
                  setNewsletterEmail(e.target.value);
                  if (newsletterFeedback) setNewsletterFeedback(null);
                }}
                placeholder="Enter your email address"
                aria-label="Email address for newsletter"
                className="h-12 flex-1 rounded-[10px] border border-border bg-white px-4 text-[15px] text-ink placeholder:text-muted focus:border-accent focus:outline-none disabled:opacity-60"
              />
              <Button
                type="submit"
                variant="primary"
                size="lg"
                className="min-h-[48px] shrink-0"
                isLoading={newsletterLoading}
                disabled={newsletterLoading}
              >
                Subscribe
              </Button>
            </form>
            {newsletterFeedback && (
              <p
                className={`mt-2 text-[14px] font-medium ${
                  newsletterFeedback.type === "error"
                    ? "text-sale"
                    : newsletterFeedback.type === "info"
                      ? "text-primary"
                      : "text-success"
                }`}
              >
                {newsletterFeedback.text}
              </p>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
