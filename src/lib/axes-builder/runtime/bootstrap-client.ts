import type { AxesPlatformAdapter } from "../types/adapters";
import { AxesEditorRuntime } from "../editor/application/editor-runtime";
import { createEmptyAxesDocument } from "../schema/migrations";
import { mountAxesEditorRuntime, type MountedAxesEditorHandle } from "./mount-editor";
import type { AxesRuntimeContext } from "./runtime-context";

export interface BootstrapAxesOptions {
  hostElement: HTMLElement;
  adapter: AxesPlatformAdapter;
  initialSlug?: string;
  initialPageId?: string;
  isCancelled: () => boolean;
  onRuntimeReady?: (runtime: AxesEditorRuntime) => void;
}

export async function bootstrapAxesClient(
  options: BootstrapAxesOptions
): Promise<MountedAxesEditorHandle> {
  const { hostElement, adapter, initialSlug = "home", initialPageId, isCancelled, onRuntimeReady } = options;

  const [editorContext, pageResult, catalogResult] = await Promise.all([
    adapter.getEditorContext(),
    adapter.loadPage({ pageId: initialPageId, slug: initialSlug }),
    adapter.getCatalogItems({ limit: 12 }),
  ]);

  if (isCancelled()) {
    return { instanceId: "aborted", unmount: () => undefined };
  }

  if (!pageResult.success && pageResult.error && !pageResult.document) {
    // Only throw if load failed due to auth/network rather than a fresh store with no saved page yet
    if (pageResult.error !== "NOT_FOUND") {
      throw new Error(pageResult.error);
    }
  }

  const doc =
    pageResult.document ||
    createEmptyAxesDocument({
      pageId: pageResult.pageId || initialPageId || "home",
      storeId: editorContext.storeId,
      title: initialSlug === "home" ? "Home" : initialSlug,
      slug: initialSlug,
    });

  const runtime = new AxesEditorRuntime(
    doc,
    pageResult.revision ?? 1,
    pageResult.isPublished ?? false
  );

  onRuntimeReady?.(runtime);

  const runtimeContext: AxesRuntimeContext = {
    instanceId: runtime.instanceId,
    runtime,
    adapter,
    editorContext,
    catalog: {
      products: catalogResult.success ? catalogResult.products : [],
      categories: catalogResult.success ? catalogResult.categories : [],
    },
  };

  return mountAxesEditorRuntime(hostElement, runtimeContext, isCancelled);
}
