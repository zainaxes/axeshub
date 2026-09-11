/** Maximum file size for image uploads (25 MB to allow high-res camera photos before compression) */
export const MAX_IMAGE_SIZE = 25 * 1024 * 1024;

/** Maximum number of images per product */
export const MAX_IMAGES_PER_PRODUCT = 8;

/** Maximum image dimension (width or height) after processing */
export const MAX_IMAGE_DIMENSION = 1200;

/** WebP quality for processed images (0-100) — optimal balance between crystal clarity and ultra-small size */
export const IMAGE_QUALITY = 75;

/** Accepted image MIME types */
export const ACCEPTED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
  "image/heic",
  "image/heif",
  "image/bmp",
  "image/tiff",
] as const;

/** Stock quantity threshold for "low stock" status */
export const LOW_STOCK_THRESHOLD = 5;

/** Maximum product name length */
export const MAX_PRODUCT_NAME_LENGTH = 200;

/** Maximum category name length */
export const MAX_CATEGORY_NAME_LENGTH = 100;

/** Currency symbol for display */
export const CURRENCY_SYMBOL = "Rs.";

/** Product status values */
export const PRODUCT_STATUS = {
  PUBLISHED: "published",
  DRAFT: "draft",
} as const;

export type ProductStatus =
  (typeof PRODUCT_STATUS)[keyof typeof PRODUCT_STATUS];
