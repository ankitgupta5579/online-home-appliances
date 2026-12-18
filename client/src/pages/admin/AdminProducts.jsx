import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Edit2, FolderTree, Images, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  createCategory,
  deleteCategory,
  deleteProduct,
  getCategories,
  getProducts,
  updateProduct,
} from "../../services/productService";
import { formatCurrency } from "../../utils/formatCurrency";
import { usePageTitle } from "../../utils/usePageTitle";
import BulkImageUploadModal from "../../components/admin/BulkImageUploadModal";
import DataTable from "../../components/admin/DataTable";
import Button from "../../components/common/Button";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import Modal from "../../components/common/Modal";
import Pagination from "../../components/common/Pagination";
import ProductImage from "../../components/common/ProductImage";
import { TableSkeleton } from "../../components/common/Loader";
import ErrorState from "../../components/common/ErrorState";

export default function AdminProducts() {
  usePageTitle("Admin Products");
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalProducts, setTotalProducts] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const requestSeqRef = useRef(0);

  const loadData = useCallback(async () => {
    const requestSeq = requestSeqRef.current + 1;
    requestSeqRef.current = requestSeq;
    setLoading(true);
    setError(null);
    try {
      const [prodRes, catList] = await Promise.all([
        getProducts({ page, limit: 20, includeInactive: true, search }),
        getCategories(),
      ]);
      if (requestSeqRef.current !== requestSeq) return;
      setProducts(prodRes?.items || []);
      setTotalPages(Math.max(1, prodRes?.totalPages || 1));
      setTotalProducts(prodRes?.total ?? prodRes?.items?.length ?? 0);
      setCategories(catList || []);
    } catch (err) {
      if (requestSeqRef.current !== requestSeq) return;
      setError(
        err.response?.data?.message || err.message || "Could not load products."
      );
    } finally {
      if (requestSeqRef.current === requestSeq) {
        setLoading(false);
      }
    }
  }, [page, search]);

  useEffect(() => {
    const timer = setTimeout(loadData, 200);
    return () => clearTimeout(timer);
  }, [loadData]);

  const handleDeleteProduct = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await deleteProduct(deleteTarget._id);
      toast.success("Product deleted");
      setDeleteTarget(null);
      if (products.length === 1 && page > 1) {
        setPage((prev) => Math.max(1, prev - 1));
      } else {
        loadData();
      }
    } catch (err) {
      toast.error(
        err.response?.data?.message || err.message || "Could not delete product."
      );
    } finally {
      setDeleting(false);
    }
  };

  const handleToggleActive = async (prod) => {
    try {
      await updateProduct(prod._id, { isActive: !prod.isActive });
      toast.success(
        `${prod.name} marked ${!prod.isActive ? "active" : "unavailable"}`
      );
      loadData();
    } catch (err) {
      toast.error(
        err.response?.data?.message ||
          err.message ||
          "Could not update availability."
      );
    }
  };

  const handleAddCategory = async (e) => {
    e.preventDefault();
    const trimmed = newCategoryName.trim();
    if (trimmed.length < 2) {
      toast.error("Category name must be at least 2 characters.");
      return;
    }
    try {
      await createCategory({ name: trimmed });
      setNewCategoryName("");
      toast.success("Category added");
      loadData();
    } catch (err) {
      toast.error(
        err.response?.data?.message || err.message || "Could not add category."
      );
    }
  };

  const handleDeleteCategory = async (catId) => {
    try {
      await deleteCategory(catId);
      toast.success("Category removed");
      loadData();
    } catch (err) {
      toast.error(
        err.response?.data?.message ||
          err.message ||
          "Could not remove category."
      );
    }
  };

  const columns = [
    {
      key: "name",
      header: "Appliance",
      render: (row) => (
        <div className="flex items-center gap-3 min-w-[240px]">
          <div className="w-12 shrink-0">
            <ProductImage
              src={row.images?.[0]}
              alt={row.name}
              aspectClass="aspect-square"
              paddingClass="p-1"
              size="sm"
              className="rounded-[6px]"
            />
          </div>
          <div className="min-w-0">
            <p className="truncate max-w-[260px] font-semibold text-ink">
              {row.name}
            </p>
            <p className="text-xs text-muted">
              {row.brand} · {row.category}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: "price",
      header: "Price",
      render: (row) => (
        <div>
          <p className="font-semibold text-ink">{formatCurrency(row.price)}</p>
          {row.discount > 0 && (
            <p className="text-[11px] text-sale">{row.discount}% off</p>
          )}
        </div>
      ),
    },
    {
      key: "stockQuantity",
      header: "Stock",
      render: (row) => (
        <span className={row.stockQuantity > 0 ? "text-success font-medium" : "text-sale font-medium"}>
          {row.stockQuantity} units
        </span>
      ),
    },
    {
      key: "isActive",
      header: "Visibility",
      render: (row) => (
        <button
          type="button"
          onClick={() => handleToggleActive(row)}
          className={`rounded-[6px] px-2.5 py-1 text-xs font-semibold cursor-pointer ${
            row.isActive
              ? "bg-success/15 text-success"
              : "bg-bone text-muted"
          }`}
        >
          {row.isActive ? "Active" : "Hidden"}
        </button>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      render: (row) => (
        <div className="flex items-center gap-2">
          <Link
            to={`/admin/products/edit/${row._id}`}
            aria-label={`Edit ${row.name}`}
            className="flex h-11 w-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-[8px] border border-bone text-ink hover:bg-bg"
          >
            <Edit2 className="h-4 w-4" />
          </Link>
          <button
            type="button"
            disabled={!row.isActive}
            onClick={() => row.isActive && setDeleteTarget(row)}
            aria-label={
              row.isActive
                ? `Delete ${row.name}`
                : `${row.name} is already unavailable`
            }
            className={`flex h-11 w-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-[8px] border border-bone ${
              row.isActive
                ? "text-sale hover:bg-sale/5 cursor-pointer"
                : "text-muted/40 cursor-not-allowed"
            }`}
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
            Catalogue Operations
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-ink">
            Products ({totalProducts})
          </h1>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" onClick={() => setBulkModalOpen(true)}>
            <Images className="h-4 w-4" />
            Bulk upload images
          </Button>
          <Button variant="secondary" onClick={() => setCatModalOpen(true)}>
            <FolderTree className="h-4 w-4" />
            Manage categories
          </Button>
          <Button to="/admin/products/new" variant="primary">
            <Plus className="h-4 w-4" />
            Add product
          </Button>
        </div>
      </div>

      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
        <input
          type="search"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder="Search products by name, brand, category..."
          aria-label="Search admin products"
          className="h-11 w-full rounded-[8px] border border-bone bg-surface pl-10 pr-4 text-sm text-ink focus:border-primary focus:outline-none"
        />
      </div>

      {error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : loading ? (
        <TableSkeleton rows={6} cols={5} />
      ) : (
        <>
          <DataTable columns={columns} data={products} />
          <Pagination
            currentPage={page}
            totalPages={totalPages}
            onPageChange={setPage}
          />
        </>
      )}

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        onConfirm={handleDeleteProduct}
        isLoading={deleting}
        title="Delete appliance"
        message={`Are you sure you want to remove "${deleteTarget?.name}" from the catalogue?`}
        confirmLabel="Delete product"
      />

      <BulkImageUploadModal
        isOpen={bulkModalOpen}
        onClose={() => setBulkModalOpen(false)}
        categories={categories}
        products={products}
        onUploaded={loadData}
      />

      <Modal
        isOpen={catModalOpen}
        onClose={() => setCatModalOpen(false)}
        title="Manage Categories"
      >
        <div className="space-y-4">
          <form onSubmit={handleAddCategory} className="flex gap-2">
            <label htmlFor="new-category-name" className="sr-only">
              New category name
            </label>
            <input
              id="new-category-name"
              type="text"
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              placeholder="New category name"
              className="h-11 flex-1 rounded-[8px] border border-bone bg-bg px-3 text-sm text-ink focus:border-primary focus:bg-surface focus:outline-none"
            />
            <Button type="submit" variant="primary">
              Add
            </Button>
          </form>

          <ul className="max-h-72 divide-y divide-bone overflow-y-auto rounded-[8px] border border-bone">
            {categories.map((cat) => (
              <li
                key={cat._id}
                className="flex items-center justify-between px-4 py-2.5 text-sm"
              >
                <div>
                  <span className="font-medium text-ink">{cat.name}</span>
                  <span className="ml-2 text-xs text-muted">
                    ({cat.productCount} products)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteCategory(cat._id)}
                  aria-label={`Delete category ${cat.name}`}
                  className="min-h-[44px] px-2 text-sale hover:underline text-xs cursor-pointer"
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        </div>
      </Modal>
    </div>
  );
}
