import api, { USE_MOCK, mockRequest } from "./api";
import { mockReviews } from "../data/mockReviews";

let reviewsStore = [...mockReviews];

// Normalize backend review response for frontend components
const normalizeReview = (review) => ({
  ...review,
  _id: review._id,
  productId: review.product?._id || review.product,
  productName:
    review.productName || review.product?.name || "Product",
  userId: review.user?._id || review.user,
  userName:
    review.userName || review.user?.name || "Customer",
  status: review.status || "pending",
});

// ==========================================
// GET PRODUCT REVIEWS
// ==========================================
export async function getProductReviews(productId) {
  if (!USE_MOCK) {
    const { data } = await api.get(`/reviews/product/${productId}`);

    return {
      ...data,
      reviews: (data.reviews || []).map(normalizeReview),
    };
  }

  return mockRequest(() => {
    const filtered = reviewsStore.filter(
      (review) =>
        review.productId === productId &&
        review.status === "approved"
    );
    return {
      reviews: filtered,
      totalReviews: filtered.length,
    };
  });
}

// ==========================================
// CHECK REVIEW ELIGIBILITY
// ==========================================
export async function getReviewEligibility(productId) {
  if (!USE_MOCK) {
    const { data } = await api.get(
      `/reviews/product/${productId}/eligibility`
    );

    return data;
  }

  return mockRequest(() => ({
    canReview: true,
    reason: "ELIGIBLE",
    message: "You can review this product.",
  }));
}

// ==========================================
// CREATE PRODUCT REVIEW
// ==========================================
export async function createReview(productId, payload) {
  if (!USE_MOCK) {
    const { data } = await api.post(
      `/reviews/product/${productId}`,
      {
        rating: payload.rating,
        title: payload.title,
        comment: payload.comment,
      }
    );

    return {
      review: normalizeReview(data.review),
      rating: data.rating ?? 0,
      numReviews: data.numReviews ?? 0,
      message: data.message,
    };
  }

  return mockRequest(() => {
    const created = {
      _id: `rev-${Date.now()}`,
      productId,
      status: "pending",
      createdAt: new Date().toISOString(),
      ...payload,
    };

    reviewsStore = [created, ...reviewsStore];

    return { review: created, rating: 0, numReviews: 0 };
  });
}

// ==========================================
// ADMIN: GET ALL REVIEWS
// ==========================================
export async function getAllReviews() {
  if (!USE_MOCK) {
    const { data } = await api.get("/reviews/admin/all");

    const reviews = Array.isArray(data)
      ? data
      : data.reviews || [];

    return reviews.map(normalizeReview);
  }

  return mockRequest(() => reviewsStore);
}

// ==========================================
// ADMIN: UPDATE REVIEW STATUS
// ==========================================
export async function updateReviewStatus(reviewId, status) {
  if (!USE_MOCK) {
    const { data } = await api.patch(
      `/reviews/admin/${reviewId}/status`,
      { status }
    );

    return normalizeReview(data.review);
  }

  return mockRequest(() => {
    reviewsStore = reviewsStore.map((review) =>
      review._id === reviewId
        ? { ...review, status }
        : review
    );

    return reviewsStore.find(
      (review) => review._id === reviewId
    );
  });
}

// ==========================================
// ADMIN: DELETE REVIEW
// ==========================================
export async function deleteReview(reviewId) {
  if (!USE_MOCK) {
    const { data } = await api.delete(
      `/reviews/admin/${reviewId}`
    );

    return data;
  }

  return mockRequest(() => {
    reviewsStore = reviewsStore.filter(
      (review) => review._id !== reviewId
    );

    return { success: true };
  });
}
