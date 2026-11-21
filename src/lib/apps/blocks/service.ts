import { CURATED_SECTIONS, CURATED_TEMPLATES, CuratedSection, CuratedTemplate } from "./curated-library";
import { AppMarketService } from "../service";

export interface CustomBlockRecord {
  id: string;
  store_id: string;
  name: string;
  category: string;
  description?: string | null;
  content: any;
  created_at: string;
}

export class BlocksAppService {
  private client: any;
  private appMarket: AppMarketService;

  constructor(client: any) {
    this.client = client;
    this.appMarket = new AppMarketService(client);
  }

  /**
   * Asserts that the Blocks app is actively installed for the store.
   */
  async assertInstalled(storeId: string): Promise<void> {
    const isInstalled = await this.appMarket.isAppInstalled(storeId, "blocks");
    if (!isInstalled) {
      throw new Error("Blocks application is not installed for this store. Please install it in the App Market.");
    }
  }

  /**
   * Returns all available sections (curated + store custom blocks).
   */
  async listSections(storeId: string): Promise<{
    curated: CuratedSection[];
    custom: CustomBlockRecord[];
    templates: CuratedTemplate[];
  }> {
    await this.assertInstalled(storeId);

    const { data: customBlocks, error } = await this.client
      .from("builder_custom_blocks")
      .select("*")
      .eq("store_id", storeId)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error fetching custom blocks:", error);
    }

    return {
      curated: CURATED_SECTIONS,
      custom: (customBlocks || []) as CustomBlockRecord[],
      templates: CURATED_TEMPLATES,
    };
  }

  /**
   * Saves a new reusable custom block for the store.
   */
  async saveCustomBlock(
    storeId: string,
    params: { name: string; category: string; description?: string; content: any }
  ): Promise<CustomBlockRecord> {
    await this.assertInstalled(storeId);

    const { data, error } = await this.client
      .from("builder_custom_blocks")
      .insert({
        store_id: storeId,
        name: params.name.trim(),
        category: params.category || "features",
        description: params.description?.trim() || null,
        content: params.content,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .select("*")
      .single();

    if (error || !data) {
      throw new Error(`Failed to save custom block: ${error?.message}`);
    }

    return data as CustomBlockRecord;
  }

  /**
   * Deletes a custom block owned by the store.
   */
  async deleteCustomBlock(storeId: string, blockId: string): Promise<void> {
    await this.assertInstalled(storeId);

    const { error } = await this.client
      .from("builder_custom_blocks")
      .delete()
      .eq("id", blockId)
      .eq("store_id", storeId);

    if (error) {
      throw new Error(`Failed to delete custom block: ${error.message}`);
    }
  }

  /**
   * Inserts a block into the draft document of an existing builder page.
   */
  async insertBlockIntoPage(
    storeId: string,
    pageId: string,
    componentPayload: { type: string; props: Record<string, any> }
  ): Promise<{ success: boolean; pageName: string; updatedComponentCount: number }> {
    await this.assertInstalled(storeId);

    // 1. Fetch current builder page
    const { data: page, error: pageErr } = await this.client
      .from("builder_pages")
      .select("*")
      .eq("id", pageId)
      .eq("store_id", storeId)
      .single();

    if (pageErr || !page) {
      throw new Error("Selected builder page not found or does not belong to this store.");
    }

    // 2. Parse current draft components
    let currentContent: any[] = [];
    if (page.draft_document_json?.content && Array.isArray(page.draft_document_json.content)) {
      currentContent = [...page.draft_document_json.content];
    } else if (page.components_json && Array.isArray(page.components_json)) {
      currentContent = [...page.components_json];
    }

    // 3. Ensure component has unique instance ID
    const newComponent = {
      ...componentPayload,
      props: {
        ...componentPayload.props,
        id: `${componentPayload.props.id || "block"}_${Date.now()}`,
      },
    };

    currentContent.push(newComponent);

    // 4. Update draft document
    const updatedDraft = {
      ...(page.draft_document_json || {}),
      content: currentContent,
      root: page.draft_document_json?.root || { props: { title: page.page_name } },
    };

    const { error: updateErr } = await this.client
      .from("builder_pages")
      .update({
        draft_document_json: updatedDraft,
        components_json: currentContent,
        updated_at: new Date().toISOString(),
      })
      .eq("id", pageId)
      .eq("store_id", storeId);

    if (updateErr) {
      throw new Error(`Failed to update page draft: ${updateErr.message}`);
    }

    return {
      success: true,
      pageName: page.page_name,
      updatedComponentCount: currentContent.length,
    };
  }

  /**
   * Creates a new page from an approved template.
   */
  async createPageFromTemplate(
    storeId: string,
    params: { templateId: string; pageName: string; pageSlug: string }
  ): Promise<{ id: string; slug: string }> {
    await this.assertInstalled(storeId);

    const template = CURATED_TEMPLATES.find((t) => t.id === params.templateId || t.slug === params.templateId);
    if (!template) {
      throw new Error(`Template "${params.templateId}" not found in template library.`);
    }

    const slug = params.pageSlug.toLowerCase().replace(/[^a-z0-9-_]/g, "-").replace(/-+/g, "-");

    // Insert new page
    const { data: page, error } = await this.client
      .from("builder_pages")
      .insert({
        store_id: storeId,
        page_name: params.pageName.trim(),
        page_slug: slug,
        page_type: "custom",
        is_published: false,
        draft_document_json: template.puckData,
        components_json: template.puckData.content,
        schema_version: 1,
        renderer_version: "puck-v1",
        revision: 1,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .select("id, page_slug")
      .single();

    if (error || !page) {
      throw new Error(`Failed to create page from template: ${error?.message}`);
    }

    return { id: page.id, slug: page.page_slug };
  }

  /**
   * Export custom blocks as clean JSON.
   */
  async exportBlocks(storeId: string): Promise<string> {
    await this.assertInstalled(storeId);

    const { data } = await this.client
      .from("builder_custom_blocks")
      .select("name, category, description, content")
      .eq("store_id", storeId);

    return JSON.stringify(
      {
        version: "1.0.0",
        exportedAt: new Date().toISOString(),
        blocks: data || [],
      },
      null,
      2
    );
  }

  /**
   * Import custom blocks from JSON.
   */
  async importBlocks(storeId: string, jsonString: string): Promise<{ importedCount: number }> {
    await this.assertInstalled(storeId);

    let parsed: any;
    try {
      parsed = JSON.parse(jsonString);
    } catch {
      throw new Error("Invalid JSON format provided.");
    }

    const blocks = Array.isArray(parsed?.blocks) ? parsed.blocks : [];
    if (blocks.length === 0) {
      throw new Error("No valid blocks found in JSON payload.");
    }

    let count = 0;
    for (const b of blocks) {
      if (b.name && b.content) {
        await this.saveCustomBlock(storeId, {
          name: b.name,
          category: b.category || "features",
          description: b.description || null,
          content: b.content,
        });
        count++;
      }
    }

    return { importedCount: count };
  }
}
