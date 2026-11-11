import type { App } from "@odoo/owl";
import type { AxesRuntimeContext } from "./runtime-context";
import { dispatchHostEditorEvent } from "./editor-events";

export interface MountedAxesEditorHandle {
  instanceId: string;
  unmount: () => void;
}

/**
 * Browser-only OWL mount boundary.
 * Dynamically imports @odoo/owl and the OWL workspace component so SSR never touches browser APIs.
 */
export async function mountAxesEditorRuntime(
  hostElement: HTMLElement,
  context: AxesRuntimeContext,
  isCancelled: () => boolean
): Promise<MountedAxesEditorHandle> {
  if (typeof window === "undefined") {
    throw new Error("Axes Builder runtime can only mount in a browser environment.");
  }

  const [{ App }, { AxesOwlWorkspace, AXES_OWL_SUBTEMPLATES }] = await Promise.all([
    import("@odoo/owl"),
    import("../editor/owl/AxesOwlWorkspace"),
  ]);

  if (isCancelled()) {
    return {
      instanceId: context.instanceId,
      unmount: () => undefined,
    };
  }

  hostElement.innerHTML = "";

  const app: App = new App(AxesOwlWorkspace, {
    name: "AxesBuilder",
    templates: AXES_OWL_SUBTEMPLATES,
    props: {
      runtimeContext: context,
      hostElement,
    },
    warnIfNoStaticProps: true,
  });

  await app.mount(hostElement);

  if (isCancelled()) {
    try {
      app.destroy();
    } catch {
      // ignore teardown errors on aborted mount
    }
    hostElement.innerHTML = "";
    return {
      instanceId: context.instanceId,
      unmount: () => undefined,
    };
  }

  const unsubDoc = context.runtime.on("axes:document-change", (payload) => {
    dispatchHostEditorEvent(hostElement, "axes:document-change", payload);
  });
  const unsubSel = context.runtime.on("axes:selection-change", (payload) => {
    dispatchHostEditorEvent(hostElement, "axes:selection-change", payload);
  });
  const unsubSave = context.runtime.on("axes:save-state", (payload) => {
    dispatchHostEditorEvent(hostElement, "axes:save-state", payload);
  });
  const unsubErr = context.runtime.on("axes:runtime-error", (payload) => {
    dispatchHostEditorEvent(hostElement, "axes:runtime-error", payload);
  });

  dispatchHostEditorEvent(hostElement, "axes:ready", {
    instanceId: context.instanceId,
    pageId: context.runtime.getState().document.pageId,
  });

  let unmounted = false;

  return {
    instanceId: context.instanceId,
    unmount: () => {
      if (unmounted) return;
      unmounted = true;
      unsubDoc();
      unsubSel();
      unsubSave();
      unsubErr();
      try {
        app.destroy();
      } catch {
        // ensure runtime cleanup completes
      }
      context.runtime.destroy();
      hostElement.innerHTML = "";
    },
  };
}
