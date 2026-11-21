import { BlocksAppService } from "../service";
import { CURATED_SECTIONS, CURATED_TEMPLATES } from "../curated-library";

async function run() {
  console.log("1. Validating Curated Blocks & Templates Library...");
  if (CURATED_SECTIONS.length < 6) {
    throw new Error(`Expected at least 6 curated sections, got ${CURATED_SECTIONS.length}`);
  }
  if (CURATED_TEMPLATES.length < 3) {
    throw new Error(`Expected at least 3 curated templates, got ${CURATED_TEMPLATES.length}`);
  }

  for (const s of CURATED_SECTIONS) {
    if (!s.id || !s.name || !s.puckComponent?.type) {
      throw new Error(`Curated section ${s.id} is invalid`);
    }
  }
  console.log(`   ✓ ${CURATED_SECTIONS.length} curated sections and ${CURATED_TEMPLATES.length} templates verified.`);

  console.log("2. Testing Store Installation Guard...");
  const mockDb: { installations: any[]; customBlocks: any[]; pages: any[] } = {
    installations: [],
    customBlocks: [],
    pages: [
      {
        id: "page-1",
        store_id: "store-test",
        page_name: "Home Page",
        page_slug: "home",
        components_json: [],
        draft_document_json: { content: [], root: { props: { title: "Home" } } },
      },
    ],
  };

  const mockClient = {
    from: (table: string) => {
      if (table === "store_app_installations") {
        return {
          select: () => ({
            eq: (_c1: string, sId: string) => ({
              eq: (_c2: string, slug: string) => ({
                maybeSingle: async () => {
                  const match = mockDb.installations.find((i) => i.store_id === sId && i.app_slug === slug);
                  return { data: match || null };
                },
              }),
            }),
          }),
        };
      }
      if (table === "builder_custom_blocks") {
        return {
          select: () => ({
            eq: (_col: string, sId: string) => {
              const res = { data: mockDb.customBlocks.filter((b) => b.store_id === sId), error: null };
              return {
                ...Promise.resolve(res),
                then: (cb: any) => cb(res),
                order: () => Promise.resolve(res),
              };
            },
          }),
          insert: (record: any) => {
            const row = { id: `block-${Date.now()}`, ...record };
            mockDb.customBlocks.push(row);
            return {
              select: () => ({
                single: async () => ({ data: row, error: null }),
              }),
            };
          },
          delete: () => ({
            eq: (_c1: string, id: string) => ({
              eq: (_c2: string, sId: string) => {
                const idx = mockDb.customBlocks.findIndex((b) => b.id === id && b.store_id === sId);
                if (idx >= 0) mockDb.customBlocks.splice(idx, 1);
                return Promise.resolve({ error: null });
              },
            }),
          }),
        };
      }
      if (table === "builder_pages") {
        return {
          select: () => ({
            eq: (_c1: string, pId: string) => ({
              eq: (_c2: string, sId: string) => ({
                single: async () => {
                  const match = mockDb.pages.find((p) => p.id === pId && p.store_id === sId);
                  return { data: match || null, error: null };
                },
              }),
            }),
          }),
          update: (updates: any) => ({
            eq: (_c1: string, pId: string) => ({
              eq: (_c2: string, sId: string) => {
                const match = mockDb.pages.find((p) => p.id === pId && p.store_id === sId);
                if (match) Object.assign(match, updates);
                return Promise.resolve({ error: null });
              },
            }),
          }),
        };
      }
      return {} as any;
    },
  };

  const service = new BlocksAppService(mockClient);
  const testStore = "store-test";

  // When not installed
  let threwWhenUninstalled = false;
  try {
    await service.listSections(testStore);
  } catch (err: any) {
    if (err.message.includes("not installed")) {
      threwWhenUninstalled = true;
    }
  }

  if (!threwWhenUninstalled) {
    throw new Error("BlocksAppService should throw if Blocks is not installed");
  }
  console.log("   ✓ Installation check correctly gated uninstalled store.");

  // Install Blocks for this store
  mockDb.installations.push({ store_id: testStore, app_slug: "blocks", status: "installed" });

  console.log("3. Testing Custom Block Creation & Insertion...");
  const customBlock = await service.saveCustomBlock(testStore, {
    name: "VIP Customer Guarantee",
    category: "trust",
    description: "Special VIP warranty block",
    content: {
      type: "FeatureCallout",
      props: { headline: "VIP White-Glove Support", badge: "VIP Perk" },
    },
  });

  if (!customBlock.id || customBlock.name !== "VIP Customer Guarantee") {
    throw new Error("Failed to save custom block");
  }
  console.log("   ✓ Custom block saved with store isolation.");

  // Insert block into page
  const insertRes = await service.insertBlockIntoPage(testStore, "page-1", customBlock.content);
  if (!insertRes.success || insertRes.updatedComponentCount !== 1) {
    throw new Error("Insert into page draft failed");
  }

  const updatedPage = mockDb.pages.find((p) => p.id === "page-1");
  if (updatedPage.draft_document_json.content.length !== 1) {
    throw new Error("Page draft content was not updated with new section");
  }
  console.log("   ✓ Block successfully injected into page draft document.");

  // Test export
  const exportedJson = await service.exportBlocks(testStore);
  const parsed = JSON.parse(exportedJson);
  if (!parsed.blocks || parsed.blocks.length !== 1) {
    throw new Error("Export blocks JSON invalid");
  }
  console.log("   ✓ Custom blocks exported to portable JSON.");

  // Delete block
  await service.deleteCustomBlock(testStore, customBlock.id);
  if (mockDb.customBlocks.length !== 0) {
    throw new Error("Failed to delete custom block");
  }
  console.log("   ✓ Custom block deleted successfully.");

  console.log("ALL BLOCKS APP TESTS PASSED!");
}

run().catch((err) => {
  console.error("Blocks test failed:", err);
  process.exit(1);
});
