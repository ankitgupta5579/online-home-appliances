import ProductGrid from "./ProductGrid";

export default function RelatedProducts({ products = [] }) {
  if (!products.length) return null;

  return (
    <section className="mt-14 border-t border-bone pt-12">
      <div className="mb-6">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
          Continue exploring
        </p>
        <h2 className="mt-1 font-serif text-2xl font-semibold text-ink">
          Related Appliances
        </h2>
      </div>
      <ProductGrid products={products} />
    </section>
  );
}
