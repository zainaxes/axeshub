import type { PublicProduct, PublicCategory } from "@/lib/types";
import type { AxesEditorRuntime } from "../editor/application/editor-runtime";
import type { AxesEditorContext, AxesPlatformAdapter } from "../types/adapters";

export interface AxesRuntimeContext {
  instanceId: string;
  runtime: AxesEditorRuntime;
  adapter: AxesPlatformAdapter;
  editorContext: AxesEditorContext;
  catalog: {
    products: PublicProduct[];
    categories: PublicCategory[];
  };
}
