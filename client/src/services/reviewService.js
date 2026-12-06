import api, { USE_MOCK, mockRequest } from "./api";
import { mockReviews } from "../data/mockReviews";

let reviewsStore = [...mockReviews];

// ==========================================
// GET PRODUCT REVIEWS
// ==========================================
export async function getProductReviews(productId) {
  if (!USE_MOCK) {
    const { data } = await api.get(`/reviews/product/${productId}`);
    return data;
  }

  return mockRequest(() =>
    reviewsStore.filter(
      (review) =>
        review.productId === productId &&
        review.status === "approved"
    )
  );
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

    return data;
  }

  return mockRequest(() => {
    const created = {
      _id: `rev-${Date.now()}`,
      productId,
      status: "approved",
      createdAt: new Date().toISOString(),
      ...payload,
    };

    reviewsStore = [created, ...reviewsStore];

    return created;
  });
}

// ==========================================
// ADMIN REVIEW FUNCTIONS
// These remain mock-only for now.
// ==========================================
export async function getAllReviews() {
  if (!USE_MOCK) {
    throw new Error(
      "Admin review management API is not connected yet."
    );
  }

  return mockRequest(() => reviewsStore);
}

export async function updateReviewStatus(reviewId, status) {
  if (!USE_MOCK) {
    throw new Error(
      "Admin review management API is not connected yet."
    );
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

export async function deleteReview(reviewId) {
  if (!USE_MOCK) {
    throw new Error(
      "Admin review management API is not connected yet."
    );
  }

  return mockRequest(() => {
    reviewsStore = reviewsStore.filter(
      (review) => review._id !== reviewId
    );

    return { success: true };
  });
}
