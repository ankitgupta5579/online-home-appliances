import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import {
  getCategories,
  getProductById,
  updateProduct,
} from "../../services/productService";
import { usePageTitle } from "../../utils/usePageTitle";
import ProductForm from "../../components/admin/ProductForm";
import { DetailSkeleton } from "../../components/common/Loader";
import ErrorState from "../../components/common/ErrorState";

export default function EditProduct() {
  usePageTitle("Edit Product");
  const { id } = useParams();
  const navigate = useNavigate();

  const [product, setProduct] = useState(null);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [{ product: prod }, cats] = await Promise.all([
        getProductById(id),
        getCategories(),
      ]);
      setProduct(prod);
      setCategories(cats || []);
    } catch (err) {
      setError(
        err.response?.data?.message || err.message || "Could not load appliance."
      );
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    let ignore = false;
    Promise.all([getProductById(id), getCategories()])
      .then(([{ product: prod }, cats]) => {
        if (ignore) return;
        setProduct(prod);
        setCategories(cats || []);
        setError(null);
      })
      .catch((err) => {
        if (!ignore) {
          setError(
            err.response?.data?.message || err.message || "Could not load appliance."
          );
        }
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [id]);

  const handleUpdate = async (values) => {
    try {
      await updateProduct(id, values);
      toast.success("Product updated");
      navigate("/admin/products");
    } catch (err) {
      toast.error(
        err.response?.data?.message || err.message || "Could not update product."
      );
    }
  };

  if (error) return <ErrorState message={error} onRetry={loadData} />;
  if (loading || !product) return <DetailSkeleton />;

  return (
    <div className="space-y-6">
      <Link
        to="/admin/products"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to products
      </Link>
      <h1 className="font-serif text-3xl font-semibold text-ink">
        Edit: {product.name}
      </h1>
      <ProductForm
        categories={categories}
        defaultValues={product}
        onSubmit={handleUpdate}
        submitLabel="Save changes"
      />
    </div>
  );
}
