import { defineCloudflareConfig } from "@opennextjs/cloudflare";

export default defineCloudflareConfig({
  // Keeps Workers Free tier compatible out of the box with zero extra paid bindings.
  // Optional: enable r2IncrementalCache once an R2 cache bucket is created in Cloudflare.
});
