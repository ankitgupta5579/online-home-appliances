import ProductGrid from "./ProductGrid";

export default function RelatedProducts({ products = [] }) {
  if (!products.length) return null;

  return (
    <section className="mt-16 border-t border-border pt-12">
      <div className="mb-8">
        <h2 className="font-serif text-[clamp(2rem,3.6vw,3rem)] font-semibold text-ink">
          Related Appliances
        </h2>
        <p className="mt-2 text-[17px] text-muted">
          Similar models selected for comparison and capacity.
        </p>
      </div>
      <ProductGrid products={products} />
    </section>
  );
}
