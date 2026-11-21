"use server";

import { getStoreAndClient } from "@/lib/current-store";
import { BlocksAppService, CustomBlockRecord } from "@/lib/apps/blocks/service";
import { CuratedSection, CuratedTemplate } from "@/lib/apps/blocks/curated-library";
import { revalidatePath } from "next/cache";

export interface BlocksAppState {
  curated: CuratedSection[];
  custom: CustomBlockRecord[];
  templates: CuratedTemplate[];
  availablePages: Array<{ id: string; page_name: string; page_slug: string }>;
}

export async function getBlocksDataAction(): Promise<BlocksAppState> {
  const { storeId, client } = await getStoreAndClient();
  const service = new BlocksAppService(client);

  const sectionsData = await service.listSections(storeId);

  // Also query available builder pages for the store
  const { data: pages } = await client
    .from("builder_pages")
    .select("id, page_name, page_slug")
    .eq("store_id", storeId)
    .order("page_name", { ascending: true });

  return {
    curated: sectionsData.curated,
    custom: sectionsData.custom,
    templates: sectionsData.templates,
    availablePages: pages || [],
  };
}

export async function insertSectionAction(
  pageId: string,
  componentPayload: { type: string; props: Record<string, any> }
): Promise<{ success: boolean; message: string }> {
  try {
    const { storeId, client } = await getStoreAndClient();
    const service = new BlocksAppService(client);

    const result = await service.insertBlockIntoPage(storeId, pageId, componentPayload);
    revalidatePath("/dashboard/builder");
    return {
      success: true,
      message: `Section successfully inserted into draft of "${result.pageName}".`,
    };
  } catch (error: any) {
    return {
      success: false,
      message: error?.message || "Failed to insert section into page.",
    };
  }
}

export async function createPageFromTemplateAction(params: {
  templateId: string;
  pageName: string;
  pageSlug: string;
}): Promise<{ success: boolean; message: string; pageId?: string; pageSlug?: string }> {
  try {
    const { storeId, client } = await getStoreAndClient();
    const service = new BlocksAppService(client);

    const res = await service.createPageFromTemplate(storeId, params);
    revalidatePath("/dashboard/builder");
    return {
      success: true,
      message: `Page "${params.pageName}" created from template.`,
      pageId: res.id,
      pageSlug: res.slug,
    };
  } catch (error: any) {
    return {
      success: false,
      message: error?.message || "Failed to create page from template.",
    };
  }
}

export async function saveCustomBlockAction(params: {
  name: string;
  category: string;
  description?: string;
  content: any;
}): Promise<{ success: boolean; message: string }> {
  try {
    const { storeId, client } = await getStoreAndClient();
    const service = new BlocksAppService(client);

    await service.saveCustomBlock(storeId, params);
    revalidatePath("/dashboard/apps/blocks");
    return { success: true, message: "Custom block saved successfully." };
  } catch (error: any) {
    return {
      success: false,
      message: error?.message || "Failed to save custom block.",
    };
  }
}

export async function deleteCustomBlockAction(blockId: string): Promise<{ success: boolean; message: string }> {
  try {
    const { storeId, client } = await getStoreAndClient();
    const service = new BlocksAppService(client);

    await service.deleteCustomBlock(storeId, blockId);
    revalidatePath("/dashboard/apps/blocks");
    return { success: true, message: "Block deleted successfully." };
  } catch (error: any) {
    return {
      success: false,
      message: error?.message || "Failed to delete custom block.",
    };
  }
}

export async function importBlocksAction(jsonString: string): Promise<{ success: boolean; message: string }> {
  try {
    const { storeId, client } = await getStoreAndClient();
    const service = new BlocksAppService(client);

    const res = await service.importBlocks(storeId, jsonString);
    revalidatePath("/dashboard/apps/blocks");
    return { success: true, message: `Successfully imported ${res.importedCount} custom blocks.` };
  } catch (error: any) {
    return {
      success: false,
      message: error?.message || "Failed to import blocks.",
    };
  }
}

export async function exportBlocksAction(): Promise<{ success: boolean; json?: string; message?: string }> {
  try {
    const { storeId, client } = await getStoreAndClient();
    const service = new BlocksAppService(client);

    const json = await service.exportBlocks(storeId);
    return { success: true, json };
  } catch (error: any) {
    return {
      success: false,
      message: error?.message || "Failed to export blocks.",
    };
  }
}
