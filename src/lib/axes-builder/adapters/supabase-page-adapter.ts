import type {
  AxesEditorContext,
  AxesPlatformAdapter,
  CatalogQuery,
  CatalogQueryResult,
  LoadPageInput,
  LoadPageResult,
  PublishPageInput,
  PublishPageResult,
  SaveDraftInput,
  SaveDraftResult,
  UploadAssetInput,
  UploadAssetResult,
} from "../types/adapters";

/**
 * Browser-safe Axes Platform Adapter communicating exclusively with
 * authenticated Next.js host routes (/api/axes-builder/*).
 */
export class HostAxesPlatformAdapter implements AxesPlatformAdapter {
  private cachedCatalog: CatalogQueryResult | null = null;
  private cachedContext: AxesEditorContext | null = null;
  private contextInFlight: Promise<AxesEditorContext> | null = null;

  async getEditorContext(): Promise<AxesEditorContext> {
    if (this.contextInFlight) {
      return this.contextInFlight;
    }

    this.contextInFlight = (async () => {
      try {
        const res = await fetch("/api/axes-builder/context", {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.editorContext) {
          throw new Error(data.error || "Unable to load store editor context.");
        }
        this.cachedContext = data.editorContext as AxesEditorContext;
        if (data.catalog) {
          this.cachedCatalog = {
            success: true,
            products: data.catalog.products || [],
            categories: data.catalog.categories || [],
          };
        }
        return this.cachedContext;
      } finally {
        this.contextInFlight = null;
      }
    })();

    return this.contextInFlight;
  }

  async loadPage(input: LoadPageInput): Promise<LoadPageResult> {
    const params = new URLSearchParams();
    if (input.pageId) params.set("pageId", input.pageId);
    if (input.slug) params.set("slug", input.slug);

    const res = await fetch(`/api/axes-builder/pages?${params.toString()}`, {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        success: false,
        error: data.error || "Failed to load page.",
      };
    }
    return data as LoadPageResult;
  }

  async saveDraft(input: SaveDraftInput): Promise<SaveDraftResult> {
    const res = await fetch("/api/axes-builder/pages/save", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 409) {
      return {
        success: false,
        conflict: true,
        latestRevision: data.latestRevision,
        latestDocument: data.latestDocument,
        error: data.error || "Revision conflict.",
      };
    }
    if (!res.ok) {
      return {
        success: false,
        error: data.error || "Failed to save draft.",
      };
    }
    return data as SaveDraftResult;
  }

  async publishPage(input: PublishPageInput): Promise<PublishPageResult> {
    const res = await fetch("/api/axes-builder/pages/publish", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 409) {
      return {
        success: false,
        conflict: true,
        error: data.error || "Revision conflict.",
      };
    }
    if (!res.ok) {
      return {
        success: false,
        error: data.error || "Failed to publish page.",
      };
    }
    return data as PublishPageResult;
  }

  async uploadAsset(input: UploadAssetInput): Promise<UploadAssetResult> {
    const form = new FormData();
    form.append("file", input.file);
    if (input.pageId) {
      form.append("pageId", input.pageId);
    }

    const res = await fetch("/api/axes-builder/assets/upload", {
      method: "POST",
      credentials: "same-origin",
      body: form,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        success: false,
        error: data.error || "Asset upload failed.",
      };
    }
    return data as UploadAssetResult;
  }

  async getCatalogItems(input?: CatalogQuery): Promise<CatalogQueryResult> {
    if (this.cachedCatalog) {
      const limit = input?.limit ?? this.cachedCatalog.products.length;
      return {
        success: true,
        products: this.cachedCatalog.products.slice(0, limit),
        categories: this.cachedCatalog.categories,
      };
    }

    await this.getEditorContext();
    return (
      this.cachedCatalog || {
        success: true,
        products: [],
        categories: [],
      }
    );
  }
}
