import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ImagePlus, Plus, Trash2 } from "lucide-react";
import { productFormSchema } from "../../utils/validators";
import Input from "../common/Input";
import Button from "../common/Button";
import ProductImage from "../common/ProductImage";

export default function ProductForm({
  categories = [],
  defaultValues,
  onSubmit,
  submitLabel = "Save appliance",
}) {
  const [images, setImages] = useState(
    defaultValues?.images?.length ? defaultValues.images : []
  );
  const [imageUrlInput, setImageUrlInput] = useState("");
  const [specs, setSpecs] = useState(() =>
    defaultValues?.specifications
      ? Object.entries(defaultValues.specifications).map(([key, value]) => ({
          key,
          value,
        }))
      : [{ key: "Warranty", value: "1 Year Product" }]
  );

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(productFormSchema),
    defaultValues: {
      name: defaultValues?.name || "",
      brand: defaultValues?.brand || "",
      category: defaultValues?.category || categories[0]?.name || "Refrigerators",
      description: defaultValues?.description || "",
      price: defaultValues?.price || "",
      originalPrice: defaultValues?.originalPrice || "",
      stockQuantity: defaultValues?.stockQuantity ?? 10,
      isActive: defaultValues?.isActive ?? true,
    },
  });

  const priceVal = Number(watch("price") || 0);
  const origVal = Number(watch("originalPrice") || 0);
  const computedDiscount =
    origVal > priceVal && origVal > 0
      ? Math.round(((origVal - priceVal) / origVal) * 100)
      : 0;

  const handleAddImageUrl = () => {
    const trimmed = imageUrlInput.trim();
    if (!trimmed) return;
    setImages((prev) => [...prev, trimmed]);
    setImageUrlInput("");
  };

  const handleFileUpload = (e) => {
    const files = Array.from(e.target.files || []);
    files.forEach((file) => {
      const previewUrl = URL.createObjectURL(file);
      setImages((prev) => [...prev, previewUrl]);
    });
    e.target.value = "";
  };

  const handleFormSubmit = async (values) => {
    const specMap = {};
    specs.forEach(({ key, value }) => {
      if (key.trim() && value.trim()) {
        specMap[key.trim()] = value.trim();
      }
    });
    await onSubmit({
      ...values,
      images,
      specifications: specMap,
    });
  };

  return (
    <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-6" noValidate>
      <div className="grid gap-6 rounded-[12px] border border-bone bg-surface p-6 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Input
            label="Appliance name"
            placeholder="e.g., Samsung 253L 3 Star Digital Inverter Refrigerator"
            error={errors.name?.message}
            {...register("name")}
          />
        </div>

        <Input
          label="Brand"
          placeholder="Samsung, LG, Bosch..."
          error={errors.brand?.message}
          {...register("brand")}
        />

        <div>
          <label
            htmlFor="product-category"
            className="mb-1.5 block text-sm font-medium text-ink"
          >
            Category
          </label>
          <select
            id="product-category"
            {...register("category")}
            className="h-11 w-full rounded-[8px] border border-bone bg-surface px-3.5 text-sm text-ink focus:border-primary focus:outline-none"
          >
            {categories.map((cat) => (
              <option key={cat._id} value={cat.name}>
                {cat.name}
              </option>
            ))}
          </select>
          {errors.category && (
            <p className="mt-1 text-xs text-sale">{errors.category.message}</p>
          )}
        </div>

        <div className="sm:col-span-2">
          <label
            htmlFor="product-description"
            className="mb-1.5 block text-sm font-medium text-ink"
          >
            Description
          </label>
          <textarea
            id="product-description"
            rows={3}
            {...register("description")}
            className="w-full rounded-[8px] border border-bone bg-surface p-3.5 text-sm text-ink focus:border-primary focus:outline-none"
          />
          {errors.description && (
            <p className="mt-1 text-xs text-sale">{errors.description.message}</p>
          )}
        </div>

        <Input
          label="Selling Price (INR)"
          type="number"
          error={errors.price?.message}
          {...register("price")}
        />

        <Input
          label="Original MRP (INR)"
          type="number"
          error={errors.originalPrice?.message}
          helperText={
            computedDiscount > 0 ? `Calculated discount: ${computedDiscount}% OFF` : undefined
          }
          {...register("originalPrice")}
        />

        <Input
          label="Available Stock Quantity"
          type="number"
          error={errors.stockQuantity?.message}
          {...register("stockQuantity")}
        />

        <div className="flex items-center pt-6">
          <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-ink">
            <input
              type="checkbox"
              {...register("isActive")}
              className="h-4 w-4 accent-primary"
            />
            <span>Active on storefront</span>
          </label>
        </div>
      </div>

      {/* Image Upload & Previews */}
      <div className="rounded-[12px] border border-bone bg-surface p-6 space-y-4">
        <h2 className="font-serif text-lg font-semibold text-ink">
          Product Images
        </h2>
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            type="url"
            value={imageUrlInput}
            onChange={(e) => setImageUrlInput(e.target.value)}
            placeholder="Paste an image URL (https://...)"
            aria-label="Product image URL"
            className="h-11 flex-1 rounded-[8px] border border-bone bg-bg px-3.5 text-sm text-ink focus:border-primary focus:bg-surface focus:outline-none"
          />
          <Button type="button" variant="secondary" onClick={handleAddImageUrl}>
            Add URL
          </Button>
          <label className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-[8px] border border-bone bg-surface px-4 text-sm font-medium text-ink hover:bg-bg">
            <ImagePlus className="h-4 w-4" />
            <span>Upload file</span>
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>
        </div>

        {images.length > 0 && (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {images.map((src, idx) => (
              <div
                key={idx}
                className="relative overflow-hidden rounded-[8px] border border-bone"
              >
                <ProductImage src={src} alt={`Preview ${idx + 1}`} aspectClass="aspect-[4/3]" />
                <button
                  type="button"
                  onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                  aria-label="Remove image"
                  className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-surface/90 text-sale shadow-sm hover:bg-surface cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Specifications */}
      <div className="rounded-[12px] border border-bone bg-surface p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-lg font-semibold text-ink">
            Specifications
          </h2>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setSpecs((prev) => [...prev, { key: "", value: "" }])}
          >
            <Plus className="h-4 w-4" />
            Add spec
          </Button>
        </div>
        <div className="space-y-3">
          {specs.map((spec, idx) => (
            <div key={idx} className="flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                value={spec.key}
                placeholder="Attribute (e.g., Capacity)"
                onChange={(e) =>
                  setSpecs((prev) =>
                    prev.map((s, i) => (i === idx ? { ...s, key: e.target.value } : s))
                  )
                }
                className="h-11 flex-1 rounded-[8px] border border-bone bg-bg px-3 text-sm text-ink focus:border-primary focus:bg-surface focus:outline-none"
              />
              <input
                type="text"
                value={spec.value}
                placeholder="Value (e.g., 253 Litres)"
                onChange={(e) =>
                  setSpecs((prev) =>
                    prev.map((s, i) => (i === idx ? { ...s, value: e.target.value } : s))
                  )
                }
                className="h-11 flex-1 rounded-[8px] border border-bone bg-bg px-3 text-sm text-ink focus:border-primary focus:bg-surface focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setSpecs((prev) => prev.filter((_, i) => i !== idx))}
                aria-label="Remove specification"
                className="flex h-11 w-11 items-center justify-center rounded-[8px] border border-bone text-sale hover:bg-sale/5 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="flex justify-end">
        <Button type="submit" variant="primary" size="lg" isLoading={isSubmitting}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
