import api, { USE_MOCK, mockRequest } from "./api";
import { mockProducts } from "../data/mockProducts";
import { categories as initialCategories } from "../data/categories";

let productsStore = [...mockProducts];
let categoriesStore = [...initialCategories];

export async function getCategories() {
  if (!USE_MOCK) {
    const { data } = await api.get("/categories");

    // Backend returns an object containing the categories array.
    return Array.isArray(data) ? data : data.categories || [];
  }

  return mockRequest(() =>
    categoriesStore.map((cat) => ({
      ...cat,
      productCount: productsStore.filter(
        (p) => p.category === cat.name && p.isActive
      ).length,
    }))
  );
}

export async function createCategory(payload) {
  if (!USE_MOCK) {
    const { data } = await api.post("/categories", payload);
    return data;
  }
  return mockRequest(() => {
    const created = {
      _id: `cat-${Date.now()}`,
      name: payload.name.trim(),
      slug: payload.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      description: payload.description || "",
      image: payload.image || "",
      productCount: 0,
    };
    categoriesStore = [...categoriesStore, created];
    return created;
  });
}

export async function deleteCategory(id) {
  if (!USE_MOCK) {
    const { data } = await api.delete(`/categories/${id}`);
    return data;
  }
  return mockRequest(() => {
    categoriesStore = categoriesStore.filter((c) => c._id !== id);
    return { deleted: true };
  });
}


export async function getProducts(params = {}) {
  if (!USE_MOCK) {
    const { data } = await api.get("/products", { params });

    const products = Array.isArray(data.products)
      ? data.products
      : [];

    // Convert backend response into the format Products.jsx expects.
    const items = products.map((product) => ({
      ...product,

      // Backend provides category as an object.
      // Frontend filters and components expect a category name.
      category:
        typeof product.category === "object"
          ? product.category?.name || ""
          : product.category || "",

      // Backend uses numReviews; frontend uses reviewCount.
      reviewCount: product.numReviews ?? product.reviewCount ?? 0,

      // Calculate discount for the product card.
      discount:
        product.originalPrice > product.price
          ? Math.round(
              ((product.originalPrice - product.price) /
                product.originalPrice) *
                100
            )
          : 0,
    }));

    return {
      items,
      total: data.totalProducts ?? items.length,
      page: data.currentPage ?? 1,
      totalPages: data.totalPages ?? 1,
      availableBrands: [
        ...new Set(items.map((product) => product.brand).filter(Boolean)),
      ].sort(),
    };
  }

  return mockRequest(() => {
    const {
      category = "",
      brand = "",
      minPrice = 0,
      maxPrice = Infinity,
      minRating = 0,
      sort = "popularity",
      search = "",
      tag = "",
      page = 1,
      limit = 12,
      includeInactive = false,
    } = params;

    let filtered = productsStore.filter(
      (p) => (includeInactive ? true : p.isActive)
    );

    if (category) {
      const cats = Array.isArray(category)
        ? category
        : category.split(",").filter(Boolean);

      if (cats.length) {
        filtered = filtered.filter((p) =>
          cats.some(
            (c) =>
              p.category.toLowerCase() === c.toLowerCase() ||
              p.category.toLowerCase().replace(/\s+/g, "-") ===
                c.toLowerCase()
          )
        );
      }
    }

    if (brand) {
      const brands = Array.isArray(brand)
        ? brand
        : brand.split(",").filter(Boolean);

      if (brands.length) {
        filtered = filtered.filter((p) =>
          brands.some((b) => p.brand.toLowerCase() === b.toLowerCase())
        );
      }
    }

    if (minPrice) {
      filtered = filtered.filter(
        (p) => p.price >= Number(minPrice)
      );
    }

    if (maxPrice && Number(maxPrice) < Infinity) {
      filtered = filtered.filter(
        (p) => p.price <= Number(maxPrice)
      );
    }

    if (minRating) {
      filtered = filtered.filter(
        (p) => p.rating >= Number(minRating)
      );
    }

    if (tag) {
      filtered = filtered.filter((p) => p.tags?.includes(tag));
    }

    if (search && search.trim()) {
      const q = search.trim().toLowerCase();

      filtered = filtered.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q)
      );
    }

    switch (sort) {
      case "price_asc":
        filtered.sort((a, b) => a.price - b.price);
        break;

      case "price_desc":
        filtered.sort((a, b) => b.price - a.price);
        break;

      case "newest":
        filtered.sort(
          (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
        );
        break;

      case "rating":
        filtered.sort((a, b) => b.rating - a.rating);
        break;

      case "popularity":
      default:
        filtered.sort((a, b) => b.reviewCount - a.reviewCount);
        break;
    }

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const currentPage = Math.min(
      Math.max(1, Number(page)),
      totalPages
    );

    const start = (currentPage - 1) * limit;
    const items = filtered.slice(start, start + limit);

    return {
      items,
      total,
      page: currentPage,
      totalPages,
      availableBrands: [
        ...new Set(productsStore.map((p) => p.brand)),
      ].sort(),
    };
  });
}


export async function getFeaturedProducts() {
  if (!USE_MOCK) {
    const { data } = await api.get("/products/featured");

    const products = Array.isArray(data.products)
      ? data.products
      : [];

    return {
      featured: products,
      bestSellers: [],
      trending: [],
      offers: [],
      recommended: [],
    };
  }

  return mockRequest(() => ({
    featured: productsStore
      .filter((p) => p.isActive && p.tags?.includes("featured"))
      .slice(0, 8),

    bestSellers: productsStore
      .filter((p) => p.isActive && p.tags?.includes("bestseller"))
      .slice(0, 8),

    trending: productsStore
      .filter((p) => p.isActive && p.tags?.includes("trending"))
      .slice(0, 8),

    offers: productsStore
      .filter((p) => p.isActive && p.discount >= 20)
      .slice(0, 8),

    recommended: productsStore
      .filter((p) => p.isActive && p.tags?.includes("recommended"))
      .slice(0, 8),
  }));
}

export async function searchProducts(query) {
  if (!USE_MOCK) {
    const { data } = await api.get("/products/search", { params: { q: query } });
    return data;
  }
  return getProducts({ search: query, limit: 24 });
}

export async function getProductById(id) {
  if (!USE_MOCK) {
    const { data } = await api.get(`/products/${id}`);
    return data;
  }

  return mockRequest(() => {
    const product = productsStore.find((p) => p._id === id || p.slug === id);
    if (!product) {
      const err = new Error("Product not found.");
      err.status = 404;
      throw err;
    }
    const related = productsStore
      .filter((p) => p._id !== product._id && p.category === product.category && p.isActive)
      .slice(0, 4);
    return { product, related };
  });
}

export async function createProduct(payload) {
  if (!USE_MOCK) {
    const { data } = await api.post("/products", payload);
    return data;
  }

  return mockRequest(() => {
    const price = Number(payload.price);
    const originalPrice = Number(payload.originalPrice);
    const discount =
      originalPrice > price
        ? Math.round(((originalPrice - price) / originalPrice) * 100)
        : 0;

    const created = {
      _id: `prod-${Date.now()}`,
      slug: payload.name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      rating: 4.5,
      reviewCount: 0,
      tags: ["featured"],
      createdAt: new Date().toISOString(),
      ...payload,
      price,
      originalPrice,
      discount,
      images: payload.images?.length
        ? payload.images
        : [
            "https://images.unsplash.com/photo-1556911220-bff31c812dba?auto=format&fit=crop&w=900&q=80",
          ],
      specifications: payload.specifications || {},
    };
    productsStore = [created, ...productsStore];
    return created;
  });
}

export async function updateProduct(id, payload) {
  if (!USE_MOCK) {
    const { data } = await api.put(`/products/${id}`, payload);
    return data;
  }

  return mockRequest(() => {
    const index = productsStore.findIndex((p) => p._id === id);
    if (index === -1) throw new Error("Product not found");
    const existing = productsStore[index];
    const price = Number(payload.price ?? existing.price);
    const originalPrice = Number(payload.originalPrice ?? existing.originalPrice);
    const discount =
      originalPrice > price
        ? Math.round(((originalPrice - price) / originalPrice) * 100)
        : 0;

    const updated = {
      ...existing,
      ...payload,
      price,
      originalPrice,
      discount,
    };
    productsStore[index] = updated;
    return updated;
  });
}

export async function deleteProduct(id) {
  if (!USE_MOCK) {
    const { data } = await api.delete(`/products/${id}`);
    return data;
  }

  return mockRequest(() => {
    productsStore = productsStore.filter((p) => p._id !== id);
    return { deleted: true };
  });
}
