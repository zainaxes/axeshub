import Medusa from "@medusajs/js-sdk";

/**
 * Unified Medusa 2 JS SDK Client
 * Initializes both the Storefront SDK and Admin SDK.
 */

const MEDUSA_BACKEND_URL =
  process.env.MEDUSA_BACKEND_URL || "http://localhost:9000";
const MEDUSA_PUBLISHABLE_KEY =
  process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY || "pk_live_zainaxes_storefront";
const MEDUSA_ADMIN_API_KEY = process.env.MEDUSA_ADMIN_API_KEY || "";

export const medusa = new Medusa({
  baseUrl: MEDUSA_BACKEND_URL,
  publishableKey: MEDUSA_PUBLISHABLE_KEY,
  apiKey: MEDUSA_ADMIN_API_KEY,
  debug: process.env.NODE_ENV === "development",
});

export const medusaConfig = {
  backendUrl: MEDUSA_BACKEND_URL,
  publishableKey: MEDUSA_PUBLISHABLE_KEY,
  adminApiKey: MEDUSA_ADMIN_API_KEY,
  isLiveServerConfigured: Boolean(
    process.env.MEDUSA_BACKEND_URL &&
    process.env.MEDUSA_BACKEND_URL !== "http://localhost:9000"
  ),
};
