import { useEffect, useState } from "react";
import { Check, EyeOff, Trash2 } from "lucide-react";
import { toast } from "sonner";

import {
  deleteReview,
  getAllReviews,
  updateReviewStatus,
} from "../../services/reviewService";

import { formatDate } from "../../utils/formatDate";
import { usePageTitle } from "../../utils/usePageTitle";
import ProductRating from "../../components/products/ProductRating";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import { TableSkeleton } from "../../components/common/Loader";
import ErrorState from "../../components/common/ErrorState";

export default function AdminReviews() {
  usePageTitle("Admin Reviews");

  const [reviews, setReviews] = useState([]);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [updatingId, setUpdatingId] = useState(null);

  // Load reviews when the page mounts
  useEffect(() => {
    let ignore = false;

    const fetchReviews = async () => {
      try {
        setError(null);

        const list = await getAllReviews();

        if (!ignore) {
          setReviews(Array.isArray(list) ? list : []);
        }
      } catch (err) {
        if (!ignore) {
          setError(
            err.response?.data?.message ||
              err.message ||
              "Could not load reviews."
          );
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    };

    fetchReviews();

    return () => {
      ignore = true;
    };
  }, []);

  // Retry loading reviews
  const loadReviews = async () => {
    setLoading(true);
    setError(null);

    try {
      const list = await getAllReviews();
      setReviews(Array.isArray(list) ? list : []);
    } catch (err) {
      setError(
        err.response?.data?.message || err.message || "Could not load reviews."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleStatus = async (id, status) => {
    if (updatingId) return;
    setUpdatingId(id);
    try {
      const updated = await updateReviewStatus(id, status);

      setReviews((prev) =>
        prev.map((review) =>
          review._id === id ? updated : review
        )
      );

      toast.success(`Review marked ${status}`);
    } catch (err) {
      toast.error(
        err.response?.data?.message || err.message || "Could not update review."
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);

    try {
      await deleteReview(deleteTarget._id);

      setReviews((prev) =>
        prev.filter((review) => review._id !== deleteTarget._id)
      );

      toast.success("Review deleted");
      setDeleteTarget(null);
    } catch (err) {
      toast.error(
        err.response?.data?.message || err.message || "Could not delete review."
      );
    } finally {
      setDeleting(false);
    }
  };

  const filtered =
    filter === "all"
      ? reviews
      : reviews.filter((review) => review.status === filter);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
            Moderation
          </p>

          <h1 className="mt-1 font-serif text-3xl font-semibold text-ink">
            Customer Reviews ({filtered.length})
          </h1>
        </div>

        <div className="flex flex-wrap gap-2">
          {["all", "approved", "pending", "hidden"].map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`min-h-[40px] rounded-[8px] border px-3.5 text-xs font-semibold capitalize transition-colors cursor-pointer ${
                filter === tab
                  ? "border-primary bg-primary text-surface"
                  : "border-bone bg-surface text-ink hover:bg-bg"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={loadReviews} />
      ) : loading ? (
        <TableSkeleton rows={6} cols={4} />
      ) : filtered.length === 0 ? (
        <div className="rounded-[12px] border border-bone bg-surface p-10 text-center">
          <p className="text-sm text-muted">No reviews found.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((rev) => (
            <article
              key={rev._id}
              className="flex flex-col justify-between gap-4 rounded-[12px] border border-bone bg-surface p-5 sm:flex-row sm:items-start"
            >
              <div className="min-w-0 space-y-1.5 break-words">
                <div className="flex flex-wrap items-center gap-2.5">
                  <ProductRating
                    rating={rev.rating}
                    showCount={false}
                  />

                  <span
                    className={`rounded-[6px] px-2 py-0.5 text-[11px] font-semibold capitalize ${
                      rev.status === "approved"
                        ? "bg-success/15 text-success"
                        : rev.status === "hidden"
                        ? "bg-sale/10 text-sale"
                        : "bg-accent/15 text-accent-text"
                    }`}
                  >
                    {rev.status}
                  </span>

                  <span className="text-xs text-muted">
                    {formatDate(rev.createdAt)}
                  </span>
                </div>

                <p className="text-xs font-medium text-primary">
                  {rev.productName}
                </p>

                <h3 className="text-sm font-semibold text-ink">
                  {rev.title}
                </h3>

                <p className="text-sm text-muted">{rev.comment}</p>

                <p className="text-xs text-muted">
                  By {rev.userName}
                </p>
              </div>

                <div className="flex shrink-0 items-center gap-2">
                  {rev.status !== "approved" && (
                    <button
                      type="button"
                      disabled={updatingId === rev._id}
                      onClick={() => handleStatus(rev._id, "approved")}
                      className="inline-flex h-11 min-h-[44px] items-center gap-1.5 rounded-[8px] border border-bone px-3 text-xs font-medium text-success hover:bg-success/10 disabled:opacity-50 cursor-pointer"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Approve
                    </button>
                  )}

                  {rev.status !== "hidden" && (
                    <button
                      type="button"
                      disabled={updatingId === rev._id}
                      onClick={() => handleStatus(rev._id, "hidden")}
                      className="inline-flex h-11 min-h-[44px] items-center gap-1.5 rounded-[8px] border border-bone px-3 text-xs font-medium text-ink hover:bg-bg disabled:opacity-50 cursor-pointer"
                    >
                      <EyeOff className="h-3.5 w-3.5" />
                      Hide
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setDeleteTarget(rev)}
                    aria-label={`Delete review by ${rev.userName || "customer"}`}
                    className="flex h-11 w-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-[8px] border border-bone text-sale hover:bg-sale/5 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
            </article>
          ))}
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        onConfirm={handleDelete}
        isLoading={deleting}
        title="Delete review"
        message={`Permanently delete review "${deleteTarget?.title}"?`}
        confirmLabel="Delete"
      />
    </div>
  );
}
