import ProductGrid from "./ProductGrid";

export default function RelatedProducts({ products = [] }) {
  if (!products.length) return null;

  return (
    <section className="mt-16 border-t border-bone pt-12">
      <div className="mb-8">
        <h2 className="font-serif text-[clamp(1.875rem,3vw,2.375rem)] font-semibold text-ink">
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
