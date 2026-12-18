import { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ImagePlus, Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { productFormSchema } from "../../utils/validators";
import { uploadProductImages } from "../../services/productService";
import Input from "../common/Input";
import Button from "../common/Button";
import ProductImage from "../common/ProductImage";

function resolveCategoryId(defaultValues, categories) {
  if (defaultValues?.categoryId) return defaultValues.categoryId;
  if (
    defaultValues?.category &&
    typeof defaultValues.category === "object" &&
    defaultValues.category._id
  ) {
    return defaultValues.category._id;
  }
  if (typeof defaultValues?.category === "string") {
    const matched = categories.find(
      (cat) =>
        cat._id === defaultValues.category ||
        cat.name.toLowerCase() === defaultValues.category.toLowerCase()
    );
    if (matched) return matched._id;
  }
  return categories[0]?._id || "";
}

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
  const [uploadingImages, setUploadingImages] = useState(false);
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
    control,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(productFormSchema),
    mode: "onTouched",
    reValidateMode: "onChange",
    defaultValues: {
      name: defaultValues?.name || "",
      brand: defaultValues?.brand || "",
      category: resolveCategoryId(defaultValues, categories),
      description: defaultValues?.description || "",
      price: defaultValues?.price || "",
      originalPrice: defaultValues?.originalPrice || "",
      stockQuantity: defaultValues?.stockQuantity ?? 10,
      isFeatured: defaultValues?.isFeatured ?? false,
      isActive: defaultValues?.isActive ?? true,
    },
  });

  // Ensure a valid category ID is selected once categories finish loading.
  const [watchedCategory, watchedPrice, watchedOriginalPrice] = useWatch({
    control,
    name: ["category", "price", "originalPrice"],
  });
  useEffect(() => {
    if (!watchedCategory && categories.length > 0) {
      setValue("category", resolveCategoryId(defaultValues, categories), {
        shouldValidate: false,
      });
    }
  }, [categories, watchedCategory, defaultValues, setValue]);

  const priceVal = Number(watchedPrice || 0);
  const origVal = Number(watchedOriginalPrice || 0);
  const computedDiscount =
    origVal > priceVal && origVal > 0
      ? Math.round(((origVal - priceVal) / origVal) * 100)
      : 0;

  const handleAddImageUrl = () => {
    const trimmed = imageUrlInput.trim();
    if (!trimmed) return;
    if (!/^https?:\/\/.+/i.test(trimmed)) {
      toast.error("Please enter a valid http:// or https:// image URL.");
      return;
    }
    setImages((prev) => [
      ...prev,
      { url: trimmed, publicId: "", altText: "" },
    ]);
    setImageUrlInput("");
  };

  const handleFileUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (!files.length) return;

    if (images.length + files.length > 5) {
      toast.error("You can attach up to 5 images per product/upload batch.");
      return;
    }

    setUploadingImages(true);
    try {
      const uploaded = await uploadProductImages(files);
      if (uploaded.length > 0) {
        setImages((prev) => [...prev, ...uploaded]);
        toast.success(
          `${uploaded.length} image${uploaded.length > 1 ? "s" : ""} uploaded.`
        );
      }
    } catch (err) {
      toast.error(
        err.response?.data?.message ||
          err.message ||
          "Could not upload image(s)."
      );
    } finally {
      setUploadingImages(false);
    }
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
            {categories.length === 0 && (
              <option value="">Loading categories...</option>
            )}
            {categories.map((cat) => (
              <option key={cat._id} value={cat._id}>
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

        <div className="flex flex-wrap items-center gap-6 pt-6">
          <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-ink">
            <input
              type="checkbox"
              {...register("isActive")}
              className="h-4 w-4 accent-primary"
            />
            <span>Active on storefront</span>
          </label>

          <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-ink">
            <input
              type="checkbox"
              {...register("isFeatured")}
              className="h-4 w-4 accent-primary"
            />
            <span>Featured on homepage</span>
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
            className="h-11 w-full rounded-[8px] border border-bone bg-bg px-3.5 text-sm text-ink focus:border-primary focus:bg-surface focus:outline-none sm:flex-1"
          />
          <Button type="button" variant="secondary" onClick={handleAddImageUrl}>
            Add URL
          </Button>
          <label
            className={`inline-flex h-11 items-center justify-center gap-2 rounded-[8px] border border-bone bg-surface px-4 text-sm font-medium text-ink hover:bg-bg ${
              uploadingImages ? "cursor-wait opacity-60" : "cursor-pointer"
            }`}
          >
            {uploadingImages ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ImagePlus className="h-4 w-4" />
            )}
            <span>{uploadingImages ? "Uploading..." : "Upload file"}</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              disabled={uploadingImages}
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
                  aria-label={`Remove image ${idx + 1}`}
                  className="absolute right-2 top-2 flex h-11 w-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-surface/90 text-sale shadow-sm hover:bg-surface cursor-pointer"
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
                aria-label={`Specification attribute ${idx + 1}`}
                placeholder="Attribute (e.g., Capacity)"
                onChange={(e) =>
                  setSpecs((prev) =>
                    prev.map((s, i) => (i === idx ? { ...s, key: e.target.value } : s))
                  )
                }
                className="h-11 w-full rounded-[8px] border border-bone bg-bg px-3 text-sm text-ink focus:border-primary focus:bg-surface focus:outline-none sm:flex-1"
              />
              <input
                type="text"
                value={spec.value}
                aria-label={`Specification value ${idx + 1}`}
                placeholder="Value (e.g., 253 Litres)"
                onChange={(e) =>
                  setSpecs((prev) =>
                    prev.map((s, i) => (i === idx ? { ...s, value: e.target.value } : s))
                  )
                }
                className="h-11 w-full rounded-[8px] border border-bone bg-bg px-3 text-sm text-ink focus:border-primary focus:bg-surface focus:outline-none sm:flex-1"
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
        <Button
          type="submit"
          variant="primary"
          size="lg"
          isLoading={isSubmitting}
          disabled={uploadingImages}
        >
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
