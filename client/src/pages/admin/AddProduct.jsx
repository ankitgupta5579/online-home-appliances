import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { createProduct, getCategories } from "../../services/productService";
import { usePageTitle } from "../../utils/usePageTitle";
import ProductForm from "../../components/admin/ProductForm";
import ErrorState from "../../components/common/ErrorState";

export default function AddProduct() {
  usePageTitle("Add Product");
  const navigate = useNavigate();
  const [categories, setCategories] = useState([]);
  const [categoriesError, setCategoriesError] = useState(null);
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    let ignore = false;
    getCategories()
      .then((list) => {
        if (ignore) return;
        setCategoriesError(null);
        setCategories(Array.isArray(list) ? list : []);
      })
      .catch((err) => {
        if (ignore) return;
        setCategoriesError(
          err.response?.data?.message || err.message || "Could not load categories."
        );
      });
    return () => {
      ignore = true;
    };
  }, [reloadCount]);

  const handleCreate = async (values) => {
    try {
      await createProduct(values);
      toast.success("Product created");
      navigate("/admin/products");
    } catch (err) {
      toast.error(
        err.response?.data?.message || err.message || "Could not create product."
      );
    }
  };

  return (
    <div className="space-y-6">
      <Link
        to="/admin/products"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to products
      </Link>
      <h1 className="font-serif text-3xl font-semibold text-ink">Add Appliance</h1>
      {categoriesError ? (
        <ErrorState
          message={categoriesError}
          onRetry={() => {
            setCategoriesError(null);
            setReloadCount((c) => c + 1);
          }}
        />
      ) : (
        <ProductForm
          categories={categories}
          onSubmit={handleCreate}
          submitLabel="Create appliance"
        />
      )}
    </div>
  );
}
