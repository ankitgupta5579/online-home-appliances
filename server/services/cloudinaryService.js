const streamifier = require("streamifier");
const cloudinary = require("../config/cloudinary");

const sanitizeSlug = (value = "") => {
  return String(value || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
};

const resolveUploadFolder = ({
  targetType = "products",
  categorySlug = "",
  productSlug = "",
  folder = "",
} = {}) => {
  const safeCategorySlug = sanitizeSlug(categorySlug);
  const safeProductSlug = sanitizeSlug(productSlug);
  const safeTarget = targetType === "categories" ? "categories" : "products";

  if (safeCategorySlug) {
    if (safeTarget === "products" && safeProductSlug) {
      return `nivaas/products/${safeCategorySlug}/${safeProductSlug}`;
    }
    return `nivaas/${safeTarget}/${safeCategorySlug}`;
  }

  if (typeof folder === "string" && folder.trim()) {
    const cleaned = folder
      .trim()
      .replace(/\\/g, "/")
      .replace(/^\/+|\/+$/g, "")
      .replace(/\.\.+/g, "");

    if (/^(nivaas|online-home-appliances)\/[a-z0-9/_-]+$/i.test(cleaned)) {
      return cleaned.toLowerCase();
    }
  }

  return "nivaas/products/general";
};

const redactSecretText = (text = "") => {
  let out = String(text || "");
  const secret = process.env.CLOUDINARY_API_SECRET;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  if (secret) out = out.split(secret).join("[REDACTED_SECRET]");
  if (apiKey) out = out.split(apiKey).join("[REDACTED_KEY]");
  return out;
};

const formatSafeCloudinaryError = (err) => {
  if (!err) {
    return {
      name: "CloudinaryError",
      http_code: 500,
      message: "Unknown Cloudinary error",
      details: null,
    };
  }

  const nested = err.error && typeof err.error === "object" ? err.error : null;
  const httpCode =
    err.http_code || nested?.http_code || err.statusCode || nested?.statusCode || null;
  const name = err.name || nested?.name || "CloudinaryError";
  const rawMessage = nested?.message || err.message || "Cloudinary operation failed";

  const details = {};
  if (err.xCldError) details.xCldError = redactSecretText(err.xCldError);
  if (err.code) details.code = err.code;
  if (httpCode === 403 && name === "UnexpectedResponse") {
    details.sdkNote =
      "Cloudinary Node SDK suppresses JSON error bodies on HTTP 403 (status 403 is excluded from uploader.js parsed status codes).";
    details.likelyCause =
      "Current Cloudinary API credentials lack Upload ('create') permission or are restricted by account/environment access controls.";
  }

  return {
    name,
    http_code: httpCode,
    message: redactSecretText(rawMessage),
    details: Object.keys(details).length > 0 ? details : null,
  };
};

const uploadBufferToCloudinary = (
  fileBuffer,
  { folder = "online-home-appliances/products", publicId } = {}
) => {
  return new Promise((resolve, reject) => {
    const options = {
      folder,
      resource_type: "image",
    };

    if (publicId) {
      options.public_id = publicId;
      options.overwrite = true;
      options.invalidate = true;
    }

    const stream = cloudinary.uploader.upload_stream(
      options,
      (error, result) => {
        if (error) {
          const safe = formatSafeCloudinaryError(error);
          const enriched = new Error(safe.message);
          enriched.name = safe.name;
          enriched.http_code = safe.http_code;
          enriched.details = safe.details;
          reject(enriched);
        } else {
          resolve(result);
        }
      }
    );

    streamifier.createReadStream(fileBuffer).pipe(stream);
  });
};

const verifyCloudinaryUrl = async (secureUrl) => {
  if (typeof secureUrl !== "string" || !secureUrl.startsWith("https://")) {
    return { ok: false, status: 0, error: "Invalid Cloudinary HTTPS URL" };
  }

  try {
    let response = await fetch(secureUrl, { method: "HEAD" });
    if (response.status === 405) {
      response = await fetch(secureUrl, { method: "GET" });
    }
    const contentType = response.headers.get("content-type") || "";
    const isImage = response.ok && contentType.toLowerCase().startsWith("image/");

    return {
      ok: isImage,
      status: response.status,
      contentType,
      error: isImage
        ? null
        : `Verification failed (status ${response.status}, type ${contentType || "unknown"})`,
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      contentType: "",
      error: err.message || "Network error verifying Cloudinary image URL",
    };
  }
};

const ALLOWED_PUBLIC_ID_PREFIXES = [
  "nivaas/products/",
  "nivaas/categories/",
  "online-home-appliances/",
];

const validateCloudinaryPublicId = (rawPublicId) => {
  if (typeof rawPublicId !== "string" || !rawPublicId.trim()) {
    return {
      ok: false,
      publicId: "",
      message: "Cloudinary public ID is required",
    };
  }

  const trimmed = rawPublicId.trim();

  if (
    trimmed.length > 255 ||
    trimmed.startsWith("/") ||
    trimmed.endsWith("/") ||
    trimmed.includes("\\") ||
    trimmed.includes("..") ||
    trimmed.includes("//") ||
    /[\s?#%@]/.test(trimmed) ||
    /^https?:\/\//i.test(trimmed)
  ) {
    return {
      ok: false,
      publicId: "",
      message: "Invalid Cloudinary public ID format",
    };
  }

  const normalized = trimmed;
  const hasAllowedPrefix = ALLOWED_PUBLIC_ID_PREFIXES.some((prefix) =>
    normalized.startsWith(prefix)
  );

  if (!hasAllowedPrefix) {
    return {
      ok: false,
      publicId: "",
      message: "Asset path is outside allowed Nivaas media folders",
    };
  }

  const segments = normalized.split("/");
  if (
    segments.length < 3 ||
    segments.some(
      (segment) =>
        !segment ||
        segment === "." ||
        segment === ".." ||
        segment.startsWith(".") ||
        !/^[a-z0-9_-]+$/i.test(segment)
    )
  ) {
    return {
      ok: false,
      publicId: "",
      message: "Malformed Cloudinary public ID path",
    };
  }

  return {
    ok: true,
    publicId: normalized,
    message: null,
  };
};

const destroyFromCloudinary = async (publicId) => {
  if (!publicId || typeof publicId !== "string") {
    return { result: "not_found" };
  }
  return cloudinary.uploader.destroy(publicId.trim());
};

module.exports = {
  ALLOWED_PUBLIC_ID_PREFIXES,
  sanitizeSlug,
  resolveUploadFolder,
  formatSafeCloudinaryError,
  uploadBufferToCloudinary,
  verifyCloudinaryUrl,
  validateCloudinaryPublicId,
  destroyFromCloudinary,
};
