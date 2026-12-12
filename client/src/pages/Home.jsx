import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CheckCircle2, ShieldCheck, Truck, Wrench } from "lucide-react";
import { Swiper, SwiperSlide } from "swiper/react";
import { Navigation, Pagination as SwiperPagination } from "swiper/modules";
import "swiper/css";
import "swiper/css/navigation";
import "swiper/css/pagination";
import { toast } from "sonner";
import { brand } from "../config/brand";
import { getCategories, getFeaturedProducts } from "../services/productService";
import { subscribeNewsletter } from "../services/newsletterService";
import { usePageTitle } from "../utils/usePageTitle";
import ProductGrid from "../components/products/ProductGrid";
import ProductCard from "../components/products/ProductCard";
import ProductImage from "../components/common/ProductImage";
import { ProductGridSkeleton } from "../components/common/Loader";
import ErrorState from "../components/common/ErrorState";
import Button from "../components/common/Button";

const PARTNER_BRANDS = [
  "Samsung",
  "LG",
  "Bosch",
  "Daikin",
  "Sony",
  "IFB",
  "Whirlpool",
  "Philips",
  "Dyson",
  "Kent",
  "Havells",
];

const TESTIMONIALS = [
  {
    name: "Ananya Sharma",
    city: "Mumbai",
    product: "Samsung 253L Inverter Refrigerator",
    quote:
      "Clear specifications, fair pricing, and installation was scheduled the very next morning without any follow-up calls.",
  },
  {
    name: "Rohan Deshmukh",
    city: "Pune",
    product: "Bosch 8 kg EcoSilence Washer",
    quote:
      "Finally an appliance store that reads like a studio catalogue instead of a noisy marketplace. Delivery team handled stairs effortlessly.",
  },
  {
    name: "Priya Nair",
    city: "Bengaluru",
    product: "Sony Bravia 55-inch 4K Google TV",
    quote:
      "Wall-mounting and GST invoice arrived right on schedule. Every specification listed on the product page matched the box.",
  },
];

export default function Home() {
  usePageTitle();
  const [categories, setCategories] = useState([]);
  const [sections, setSections] = useState(null);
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
    } catch (err) {
      setError(err.message || "Could not load storefront catalog.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let ignore = false;
    Promise.all([getCategories(), getFeaturedProducts()])
      .then(([cats, featuredData]) => {
        if (ignore) return;
        setCategories(cats);
        setSections(featuredData);
        setError(null);
      })
      .catch((err) => {
        if (!ignore) {
          setError(err.message || "Could not load storefront catalog.");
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
      const msg = res?.message || `Subscribed ${trimmed} to ${brand.name} updates.`;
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

  return (
    <div>
      {/* Hero Banner */}
      <section className="mx-auto max-w-7xl px-4 pt-6 pb-12 sm:px-6 lg:pt-10 lg:pb-16">
        <div className="grid items-center gap-8 overflow-hidden rounded-[12px] border border-bone bg-surface p-6 sm:p-10 lg:grid-cols-12 lg:gap-12 lg:p-12">
          <div className="space-y-6 lg:col-span-6">
            <span className="inline-block rounded-[6px] border border-bone bg-bg px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-accent">
              {brand.name} · {brand.descriptor}
            </span>
            <h1 className="font-serif text-3xl font-semibold leading-tight tracking-tight text-ink sm:text-4xl lg:text-[44px]">
              Appliances engineered for calmer, quieter living.
            </h1>
            <p className="max-w-lg text-base leading-relaxed text-muted">
              {brand.tagline} Discover energy-rated refrigerators, inverter air conditioners, front-load washers, and studio-grade kitchen essentials delivered across India.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link to="/products">
                <Button variant="primary" size="lg">
                  Explore catalogue
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link to="/products?sort=popularity">
                <Button variant="secondary" size="lg">
                  Shop best sellers
                </Button>
              </Link>
            </div>
            <div className="grid grid-cols-1 gap-3 border-t border-bone pt-6 text-xs text-muted sm:grid-cols-3">
              <div className="flex items-center gap-2">
                <Truck className="h-4 w-4 shrink-0 text-primary" />
                <span>Free delivery ₹1,000+</span>
              </div>
              <div className="flex items-center gap-2">
                <Wrench className="h-4 w-4 shrink-0 text-primary" />
                <span>Brand installation</span>
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 shrink-0 text-primary" />
                <span>Official GST warranty</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-[12px] border border-bone">
              <ProductImage
                src="https://images.unsplash.com/photo-1556911220-bff31c812dba?auto=format&fit=crop&w=1200&q=80"
                alt="Modern residential kitchen outfitted with refined appliances"
                aspectClass="aspect-[4/3]"
                priority
              />
            </div>
          </div>
        </div>
      </section>

      {/* Featured Categories */}
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:py-14">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
              Browse by room
            </p>
            <h2 className="mt-1 font-serif text-2xl font-semibold text-ink sm:text-3xl">
              Featured Categories
            </h2>
          </div>
          <Link
            to="/products"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
          >
            View all appliances
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {categories.slice(0, 9).map((cat) => (
            <Link
              key={cat._id}
              to={`/products?category=${encodeURIComponent(cat.name)}`}
              className="group overflow-hidden rounded-[12px] border border-bone bg-surface transition-shadow duration-200 hover:shadow-sm"
            >
              <ProductImage
                src={cat.image}
                alt={cat.name}
                aspectClass="aspect-[4/3]"
                imgClassName="object-cover transition-transform duration-200 group-hover:scale-[1.03]"
              />
              <div className="p-3.5">
                <p className="truncate text-sm font-semibold text-ink group-hover:text-primary">
                  {cat.name}
                </p>
                <p className="mt-0.5 text-xs text-muted">
                  {cat.productCount} {cat.productCount === 1 ? "model" : "models"}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {error ? (
        <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
          <ErrorState onRetry={loadHome} message={error} />
        </section>
      ) : loading ? (
        <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
          <ProductGridSkeleton count={4} />
        </section>
      ) : (
        <>
          {/* Best Sellers */}
          <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:py-14">
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
                  Customer favourites
                </p>
                <h2 className="mt-1 font-serif text-2xl font-semibold text-ink sm:text-3xl">
                  Best Sellers
                </h2>
              </div>
              <Link
                to="/products?sort=popularity"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
              >
                See all best sellers
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <ProductGrid products={(sections?.bestSellers || []).slice(0, 4)} />
          </section>

          {/* Special Offers Band (alternate bone section band) */}
          <section className="border-y border-bone bg-bone/35 py-12 lg:py-16">
            <div className="mx-auto max-w-7xl px-4 sm:px-6">
              <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-sale">
                    Limited-period savings
                  </p>
                  <h2 className="mt-1 font-serif text-2xl font-semibold text-ink sm:text-3xl">
                    Special Offers
                  </h2>
                </div>
                <Link
                  to="/products?sort=price_asc"
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
                >
                  Shop all offers
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
              <ProductGrid products={(sections?.offers || []).slice(0, 4)} />
            </div>
          </section>

          {/* Trending Carousel (Swiper) */}
          <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:py-16">
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
                  Most viewed this week
                </p>
                <h2 className="mt-1 font-serif text-2xl font-semibold text-ink sm:text-3xl">
                  Trending Now
                </h2>
              </div>
              <Link
                to="/products?sort=newest"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
              >
                Browse newest
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <Swiper
              modules={[Navigation, SwiperPagination]}
              spaceBetween={24}
              slidesPerView={1}
              navigation
              pagination={{ clickable: true }}
              breakpoints={{
                640: { slidesPerView: 2 },
                1024: { slidesPerView: 3 },
                1280: { slidesPerView: 4 },
              }}
              className="!pb-10"
            >
              {(sections?.trending || sections?.featured || []).map((product) => (
                <SwiperSlide key={product._id} className="h-auto">
                  <ProductCard product={product} />
                </SwiperSlide>
              ))}
            </Swiper>
          </section>

          {/* Recommended For Your Home */}
          <section className="mx-auto max-w-7xl px-4 pb-14 sm:px-6">
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
                  Curated picks
                </p>
                <h2 className="mt-1 font-serif text-2xl font-semibold text-ink sm:text-3xl">
                  Recommended for Your Home
                </h2>
              </div>
              <Link
                to="/products?sort=rating"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
              >
                Top rated
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <ProductGrid products={(sections?.recommended || []).slice(0, 4)} />
          </section>
        </>
      )}

      {/* Brands Strip */}
      <section className="border-y border-bone bg-surface py-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <p className="text-center text-xs font-semibold uppercase tracking-[0.14em] text-muted">
            Authorised partner brands
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-8 gap-y-4">
            {PARTNER_BRANDS.map((brandName) => (
              <Link
                key={brandName}
                to={`/products?brand=${encodeURIComponent(brandName)}`}
                className="font-serif text-lg font-semibold tracking-wide text-muted transition-colors hover:text-primary"
              >
                {brandName}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Customer Testimonials */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:py-16">
        <div className="mb-8">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
            Verified households
          </p>
          <h2 className="mt-1 font-serif text-2xl font-semibold text-ink sm:text-3xl">
            Trusted Across Indian Homes
          </h2>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {TESTIMONIALS.map((item) => (
            <blockquote
              key={item.name}
              className="flex flex-col justify-between rounded-[12px] border border-bone bg-surface p-6"
            >
              <p className="text-sm leading-relaxed text-ink">
                &ldquo;{item.quote}&rdquo;
              </p>
              <footer className="mt-6 border-t border-bone pt-4">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-success" />
                  <span className="text-sm font-semibold text-ink">{item.name}</span>
                  <span className="text-xs text-muted">· {item.city}</span>
                </div>
                <p className="mt-1 text-xs text-muted">{item.product}</p>
              </footer>
            </blockquote>
          ))}
        </div>
      </section>

      {/* Newsletter */}
      <section className="mx-auto max-w-7xl px-4 pb-14 sm:px-6">
        <div className="flex flex-col items-start justify-between gap-6 rounded-[12px] border border-bone bg-bone/40 p-6 sm:p-10 lg:flex-row lg:items-center">
          <div className="max-w-lg">
            <h2 className="font-serif text-2xl font-semibold text-ink">
              Seasonal launches & exclusive appliance guides
            </h2>
            <p className="mt-2 text-sm text-muted">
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
                className="h-11 flex-1 rounded-[8px] border border-bone bg-surface px-4 text-sm text-ink placeholder:text-muted focus:border-primary focus:outline-none disabled:opacity-60"
              />
              <Button
                type="submit"
                variant="primary"
                className="shrink-0"
                isLoading={newsletterLoading}
                disabled={newsletterLoading}
              >
                Subscribe
              </Button>
            </form>
            {newsletterFeedback && (
              <p
                className={`mt-2 text-xs font-medium ${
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
