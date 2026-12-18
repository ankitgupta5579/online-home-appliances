import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Images,
  Loader2,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { bulkUploadImages } from "../../services/productService";
import Modal from "../common/Modal";
import Button from "../common/Button";

const MAX_FILES_PER_BATCH = 20;
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

function formatBytes(bytes) {
  if (!bytes) return "0 KB";
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function BulkImageUploadModal({
  isOpen,
  onClose,
  categories = [],
  products = [],
  onUploaded,
}) {
  const [targetType, setTargetType] = useState("products");
  const [categoryId, setCategoryId] = useState(undefined);
  const [assignmentMode, setAssignmentMode] = useState("shared"); // shared | per-file
  const [sharedProductId, setSharedProductId] = useState("");
  const [mode, setMode] = useState("append"); // append | replace
  const [queuedFiles, setQueuedFiles] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [uploadReport, setUploadReport] = useState(null);

  const previewsRef = useRef([]);

  const clearQueue = () => {
    previewsRef.current.forEach((url) => URL.revokeObjectURL(url));
    previewsRef.current = [];
    setQueuedFiles([]);
  };

  useEffect(() => {
    return () => {
      previewsRef.current.forEach((url) => URL.revokeObjectURL(url));
      previewsRef.current = [];
    };
  }, []);

  const effectiveCategoryId =
    targetType === "categories"
      ? categoryId && categories.some((c) => c._id === categoryId)
        ? categoryId
        : categories[0]?._id || ""
      : categoryId === undefined
        ? categories[0]?._id || ""
        : categoryId;

  const selectedCategory = useMemo(
    () => categories.find((c) => c._id === effectiveCategoryId) || null,
    [categories, effectiveCategoryId]
  );

  const filteredProducts = useMemo(() => {
    if (!selectedCategory) return products;
    const catMatches = products.filter(
      (p) =>
        p.categoryId === selectedCategory._id ||
        p.category === selectedCategory.name
    );
    return catMatches.length > 0 ? catMatches : products;
  }, [products, selectedCategory]);

  const folderPreview = useMemo(() => {
    const slug = selectedCategory?.slug || "general";
    return `nivaas/${targetType}/${slug}`;
  }, [selectedCategory, targetType]);

  const handleClose = () => {
    if (uploading) return;
    clearQueue();
    setUploadReport(null);
    onClose();
  };

  const handleSelectFiles = (e) => {
    const selected = Array.from(e.target.files || []);
    e.target.value = "";
    if (!selected.length) return;

    const validToAdd = [];
    const rejectedMessages = [];

    for (const file of selected) {
      if (!ALLOWED_MIME_TYPES.has(file.type)) {
        rejectedMessages.push(`${file.name}: only JPG, PNG, and WEBP are allowed.`);
        continue;
      }
      if (file.size > MAX_FILE_BYTES) {
        rejectedMessages.push(`${file.name}: exceeds 5 MB limit.`);
        continue;
      }
      const previewUrl = URL.createObjectURL(file);
      previewsRef.current.push(previewUrl);
      validToAdd.push({
        id: `${file.name}-${file.size}-${Math.random().toString(36).slice(2)}`,
        file,
        previewUrl,
        productId: sharedProductId || "",
      });
    }

    if (rejectedMessages.length > 0) {
      toast.error(rejectedMessages[0]);
    }

    setQueuedFiles((prev) => {
      const combined = [...prev, ...validToAdd];
      const maxFiles = targetType === "categories" ? 1 : MAX_FILES_PER_BATCH;
      if (combined.length > maxFiles) {
        toast.error(
          targetType === "categories"
            ? "Category cover upload uses 1 image at a time."
            : `Maximum ${MAX_FILES_PER_BATCH} images can be uploaded per batch.`
        );
        const overflow = combined.slice(maxFiles);
        overflow.forEach((item) => URL.revokeObjectURL(item.previewUrl));
        return combined.slice(0, maxFiles);
      }
      return combined;
    });
    setUploadReport(null);
  };

  const handleRemoveQueued = (id) => {
    setQueuedFiles((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target?.previewUrl) {
        URL.revokeObjectURL(target.previewUrl);
        previewsRef.current = previewsRef.current.filter(
          (url) => url !== target.previewUrl
        );
      }
      return prev.filter((item) => item.id !== id);
    });
  };

  const handlePerFileProductChange = (id, nextProductId) => {
    setQueuedFiles((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, productId: nextProductId } : item
      )
    );
  };

  const handleSubmit = async () => {
    if (uploading || queuedFiles.length === 0) return;

    setUploading(true);
    setUploadReport(null);

    try {
      const res = await bulkUploadImages({
        files: queuedFiles.map((q) => q.file),
        categoryId: selectedCategory?._id || "",
        categorySlug: selectedCategory?.slug || "",
        targetType,
        mode,
        productId:
          targetType === "products" && assignmentMode === "shared"
            ? sharedProductId
            : "",
        productIds:
          targetType === "products" && assignmentMode === "per-file"
            ? queuedFiles.map((q) => q.productId || "")
            : [],
      });

      setUploadReport(res);

      if (res?.summary?.failed > 0) {
        toast.error(
          res.message ||
            `${res.summary.uploaded} uploaded, ${res.summary.failed} failed.`
        );
      } else {
        toast.success(
          res.message ||
            `Uploaded ${res?.summary?.uploaded || queuedFiles.length} image(s).`
        );
      }

      if (typeof onUploaded === "function" && res?.summary?.uploaded > 0) {
        await onUploaded();
      }
    } catch (err) {
      const errData = err.response?.data;
      if (errData?.results) {
        setUploadReport(errData);
      }
      toast.error(
        errData?.message || err.message || "Bulk upload failed."
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Bulk Upload & Associate Images"
      maxWidthClass="max-w-3xl"
    >
      <div className="space-y-5">
        {/* Destination Configuration */}
        <div className="grid gap-4 rounded-[10px] border border-bone bg-bg p-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="bulk-target-type"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted"
            >
              Upload target
            </label>
            <select
              id="bulk-target-type"
              value={targetType}
              onChange={(e) => {
                const nextType = e.target.value;
                setTargetType(nextType);
                if (nextType === "categories" && queuedFiles.length > 1) {
                  setQueuedFiles((prev) => {
                    prev.slice(1).forEach((item) => URL.revokeObjectURL(item.previewUrl));
                    return prev.slice(0, 1);
                  });
                }
              }}
              disabled={uploading}
              className="h-10 w-full rounded-[8px] border border-bone bg-surface px-3 text-sm text-ink focus:border-primary focus:outline-none"
            >
              <option value="products">Product images (nivaas/products/...)</option>
              <option value="categories">Category cover image (nivaas/categories/...)</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="bulk-category"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted"
            >
              Category folder
            </label>
            <select
              id="bulk-category"
              value={effectiveCategoryId}
              onChange={(e) => {
                setCategoryId(e.target.value);
                setSharedProductId("");
              }}
              disabled={uploading}
              className="h-10 w-full rounded-[8px] border border-bone bg-surface px-3 text-sm text-ink focus:border-primary focus:outline-none"
            >
              {targetType !== "categories" && (
                <option value="">General folder (unassigned)</option>
              )}
              {categories.map((cat) => (
                <option key={cat._id} value={cat._id}>
                  {cat.name}
                </option>
              ))}
            </select>
            <p className="mt-1 text-[11px] text-muted">
              Cloudinary folder: <code className="text-ink">{folderPreview}</code>
            </p>
          </div>

          {targetType === "products" && (
            <>
              <div>
                <label
                  htmlFor="bulk-assignment-mode"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted"
                >
                  Product assignment
                </label>
                <select
                  id="bulk-assignment-mode"
                  value={assignmentMode}
                  onChange={(e) => setAssignmentMode(e.target.value)}
                  disabled={uploading}
                  className="h-10 w-full rounded-[8px] border border-bone bg-surface px-3 text-sm text-ink focus:border-primary focus:outline-none"
                >
                  <option value="shared">Assign whole batch to one product</option>
                  <option value="per-file">Map each image to a product</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="bulk-write-mode"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted"
                >
                  Existing image handling
                </label>
                <select
                  id="bulk-write-mode"
                  value={mode}
                  onChange={(e) => setMode(e.target.value)}
                  disabled={uploading}
                  className="h-10 w-full rounded-[8px] border border-bone bg-surface px-3 text-sm text-ink focus:border-primary focus:outline-none"
                >
                  <option value="append">Append to existing product images</option>
                  <option value="replace">Replace existing product images</option>
                </select>
              </div>

              {assignmentMode === "shared" && (
                <div className="sm:col-span-2">
                  <label
                    htmlFor="bulk-shared-product"
                    className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted"
                  >
                    Target product (optional)
                  </label>
                  <select
                    id="bulk-shared-product"
                    value={sharedProductId}
                    onChange={(e) => setSharedProductId(e.target.value)}
                    disabled={uploading}
                    className="h-10 w-full rounded-[8px] border border-bone bg-surface px-3 text-sm text-ink focus:border-primary focus:outline-none"
                  >
                    <option value="">
                      Upload to Cloudinary only (do not attach to a product yet)
                    </option>
                    {filteredProducts.map((prod) => (
                      <option key={prod._id} value={prod._id}>
                        {prod.name} ({prod.brand})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </>
          )}
        </div>

        {/* File Selector */}
        <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-[10px] border border-dashed border-bone bg-surface px-4 py-6 text-center transition-colors hover:border-primary">
          <input
            type="file"
            multiple={targetType !== "categories"}
            accept="image/jpeg,image/png,image/webp"
            onChange={handleSelectFiles}
            disabled={uploading}
            className="hidden"
          />
          <Images className="h-6 w-6 text-primary" />
          <div>
            <p className="text-sm font-medium text-ink">
              {targetType === "categories"
                ? "Select 1 category cover image"
                : `Select up to ${MAX_FILES_PER_BATCH} appliance images`}
            </p>
            <p className="mt-0.5 text-xs text-muted">
              JPG, PNG, or WEBP up to 5 MB per file
            </p>
          </div>
        </label>

        {/* Queued Files Preview */}
        {queuedFiles.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                Queued images ({queuedFiles.length})
              </p>
              <button
                type="button"
                onClick={() => {
                  clearQueue();
                  setUploadReport(null);
                }}
                disabled={uploading}
                className="text-xs font-medium text-sale hover:underline cursor-pointer disabled:opacity-50"
              >
                Clear queue
              </button>
            </div>

            <ul className="max-h-64 divide-y divide-bone overflow-y-auto rounded-[8px] border border-bone bg-surface">
              {queuedFiles.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-wrap items-center gap-3 p-3 sm:flex-nowrap"
                >
                  <img
                    src={item.previewUrl}
                    alt={item.file.name}
                    className="h-12 w-12 shrink-0 rounded-[6px] border border-bone bg-bg object-contain"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-ink">
                      {item.file.name}
                    </p>
                    <p className="text-xs text-muted">
                      {formatBytes(item.file.size)}
                    </p>
                  </div>

                  {targetType === "products" && assignmentMode === "per-file" && (
                    <select
                      aria-label={`Assign product for ${item.file.name}`}
                      value={item.productId}
                      onChange={(e) =>
                        handlePerFileProductChange(item.id, e.target.value)
                      }
                      disabled={uploading}
                      className="h-9 w-full rounded-[6px] border border-bone bg-bg px-2.5 text-xs text-ink focus:border-primary focus:outline-none sm:w-56"
                    >
                      <option value="">Folder upload only</option>
                      {products.map((prod) => (
                        <option key={prod._id} value={prod._id}>
                          {prod.name}
                        </option>
                      ))}
                    </select>
                  )}

                  <button
                    type="button"
                    onClick={() => handleRemoveQueued(item.id)}
                    disabled={uploading}
                    aria-label={`Remove ${item.file.name}`}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] text-muted hover:bg-sale/10 hover:text-sale cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Per-file Results Report */}
        {uploadReport && (
          <div className="space-y-2 rounded-[10px] border border-bone bg-bg p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-ink">
                Upload Verification Results
              </p>
              {uploadReport.summary && (
                <p className="text-xs text-muted">
                  Uploaded {uploadReport.summary.uploaded}/{uploadReport.summary.total}
                  {uploadReport.summary.failed > 0
                    ? ` · ${uploadReport.summary.failed} failed`
                    : ""}
                </p>
              )}
            </div>

            <ul className="max-h-56 divide-y divide-bone overflow-y-auto rounded-[8px] border border-bone bg-surface">
              {(uploadReport.results || []).map((entry, idx) => (
                <li
                  key={`${entry.originalName}-${idx}`}
                  className="flex items-start justify-between gap-3 px-3.5 py-2.5 text-xs"
                >
                  <div className="flex min-w-0 items-start gap-2">
                    {entry.status === "uploaded" ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                    ) : (
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-sale" />
                    )}
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-ink">
                        {entry.originalName}
                      </p>
                      {entry.status === "uploaded" ? (
                        <p className="mt-0.5 break-all text-muted">
                          {entry.publicId}
                          {entry.productName ? ` · Linked to ${entry.productName}` : ""}
                        </p>
                      ) : (
                        <p className="mt-0.5 text-sale">
                          {entry.error || "Upload failed"}
                        </p>
                      )}
                    </div>
                  </div>
                  {entry.url && (
                    <a
                      href={entry.url}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`Open ${entry.originalName} on Cloudinary`}
                      className="inline-flex shrink-0 items-center gap-1 font-medium text-primary hover:underline"
                    >
                      View
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-bone pt-4">
          <Button
            type="button"
            variant="ghost"
            onClick={handleClose}
            disabled={uploading}
          >
            Close
          </Button>
          <Button
            type="button"
            variant="primary"
            onClick={handleSubmit}
            disabled={uploading || queuedFiles.length === 0}
          >
            {uploading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Uploading & verifying...
              </>
            ) : (
              <>
                <Upload className="h-4 w-4" />
                Upload {queuedFiles.length > 0 ? `${queuedFiles.length} ` : ""}
                image{queuedFiles.length === 1 ? "" : "s"}
              </>
            )}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
