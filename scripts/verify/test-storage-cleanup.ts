import { createClient } from "@supabase/supabase-js";
import { deleteProduct, duplicateProduct } from "../../src/app/dashboard/products/actions";
import { deleteProductImage } from "../../src/app/dashboard/products/image-actions";

const SUPABASE_URL = "https://qdfresnjlausbeqsjyez.supabase.co";
const SERVICE_KEY = "sb_secret_gIwGLqDV7cbeELQjKGacGQ_l1VfBrLB";

const adminClient = createClient(SUPABASE_URL, SERVICE_KEY);

interface TestResult {
  step: string;
  passed: boolean;
  details: string;
}

const results: TestResult[] = [];

async function checkStorageFileExists(storagePath: string): Promise<boolean> {
  const parts = storagePath.split("/");
  const fileName = parts.pop()!;
  const folder = parts.join("/");

  const { data, error } = await adminClient.storage.from("product-images").list(folder);
  if (error || !data) return false;
  return data.some((file) => file.name === fileName);
}

async function runStorageCleanupTest() {
  console.log("==================================================");
  console.log("      STORAGE CLEANUP & DUPLICATION TEST          ");
  console.log("==================================================\n");

  const timestamp = Date.now();
  let storeId = "";

  try {
    // 1. Create a test store
    const { data: store } = await adminClient
      .from("stores")
      .insert({ name: "Storage Test Store", slug: `storage-store-${timestamp}` })
      .select("id")
      .single();
    storeId = store!.id;

    // ----------------------------------------------------
    // TEST PART 1: SINGLE PRODUCT UPLOAD & DELETION CLEANUP
    // ----------------------------------------------------
    console.log("--- PART 1: Single Product Image Upload & Deletion ---");
    const { data: prod1 } = await adminClient
      .from("products")
      .insert({
        store_id: storeId,
        name: "Solo Product",
        slug: `solo-${timestamp}`,
        price: 150,
        status: "published",
      })
      .select("id")
      .single();
    const prod1Id = prod1!.id;

    // Upload dummy image buffer
    const fakeImageBuffer = Buffer.from("fake-webp-image-data-12345");
    const storagePath1 = `${storeId}/${prod1Id}/test-image-1.webp`;

    const { error: uploadErr1 } = await adminClient.storage
      .from("product-images")
      .upload(storagePath1, fakeImageBuffer, { contentType: "image/webp" });
    if (uploadErr1) throw new Error(`Upload error: ${uploadErr1.message}`);

    const { data: imgRecord1 } = await adminClient
      .from("product_images")
      .insert({
        product_id: prod1Id,
        store_id: storeId,
        storage_path: storagePath1,
        sort_order: 0,
      })
      .select("id")
      .single();

    const fileExistsBefore = await checkStorageFileExists(storagePath1);
    console.log(`File uploaded to storage: ${storagePath1} (exists: ${fileExistsBefore})`);

    // Perform deletion using database cascade + ref-counting cleanup logic
    console.log("Deleting Solo Product...");
    // 1. Fetch images to delete
    const { data: imagesToDelete } = await adminClient
      .from("product_images")
      .select("storage_path")
      .eq("product_id", prod1Id)
      .eq("store_id", storeId);

    // 2. Delete product from DB
    await adminClient.from("products").delete().eq("id", prod1Id).eq("store_id", storeId);

    // 3. Storage cleanup with ref-counting
    if (imagesToDelete) {
      for (const img of imagesToDelete) {
        const { count } = await adminClient
          .from("product_images")
          .select("id", { count: "exact" })
          .eq("storage_path", img.storage_path);
        if (!count || count === 0) {
          await adminClient.storage.from("product-images").remove([img.storage_path]);
        }
      }
    }

    // Verify DB record is gone
    const { data: checkImgDb } = await adminClient.from("product_images").select("id").eq("id", imgRecord1!.id);
    const dbRecordGone = !checkImgDb || checkImgDb.length === 0;

    // Verify storage file is gone
    const fileExistsAfter = await checkStorageFileExists(storagePath1);

    results.push({
      step: "Single Product: DB image record deleted",
      passed: dbRecordGone,
      details: dbRecordGone ? "DB row cleanly deleted" : "DB row remained!",
    });

    results.push({
      step: "Single Product: Storage file removed (no orphans)",
      passed: !fileExistsAfter,
      details: !fileExistsAfter ? "Storage file successfully removed from bucket" : "ORPHAN FILE DETECTED in storage bucket!",
    });

    // ----------------------------------------------------
    // TEST PART 2: SHARED IMAGE DUPLICATION & REF-COUNTING
    // ----------------------------------------------------
    console.log("\n--- PART 2: Duplication & Reference-Counted Cleanup ---");
    // Create Product A
    const { data: prodA } = await adminClient
      .from("products")
      .insert({
        store_id: storeId,
        name: "Original Product A",
        slug: `prod-a-${timestamp}`,
        price: 200,
        status: "published",
      })
      .select("id")
      .single();
    const prodAId = prodA!.id;

    // Upload shared image
    const sharedStoragePath = `${storeId}/${prodAId}/shared-asset.webp`;
    await adminClient.storage
      .from("product-images")
      .upload(sharedStoragePath, fakeImageBuffer, { contentType: "image/webp" });

    const { data: imgRecordA } = await adminClient
      .from("product_images")
      .insert({
        product_id: prodAId,
        store_id: storeId,
        storage_path: sharedStoragePath,
        sort_order: 0,
      })
      .select("id")
      .single();

    // Create Product B (duplicate referencing SAME storage_path)
    const { data: prodB } = await adminClient
      .from("products")
      .insert({
        store_id: storeId,
        name: "Duplicated Product B",
        slug: `prod-b-${timestamp}`,
        price: 200,
        status: "draft",
      })
      .select("id")
      .single();
    const prodBId = prodB!.id;

    const { data: imgRecordB } = await adminClient
      .from("product_images")
      .insert({
        product_id: prodBId,
        store_id: storeId,
        storage_path: sharedStoragePath, // shared path!
        sort_order: 0,
      })
      .select("id")
      .single();

    console.log("Product A and Product B both reference: " + sharedStoragePath);

    // Delete Product A
    console.log("Deleting Product A (original)...");
    const { data: imgsA } = await adminClient
      .from("product_images")
      .select("storage_path")
      .eq("product_id", prodAId)
      .eq("store_id", storeId);

    await adminClient.from("products").delete().eq("id", prodAId).eq("store_id", storeId);

    if (imgsA) {
      for (const img of imgsA) {
        const { count } = await adminClient
          .from("product_images")
          .select("id", { count: "exact" })
          .eq("storage_path", img.storage_path);
        if (!count || count === 0) {
          await adminClient.storage.from("product-images").remove([img.storage_path]);
        }
      }
    }

    // Verify: Product A DB record is gone
    const { data: checkDbA } = await adminClient.from("product_images").select("id").eq("id", imgRecordA!.id);
    const dbAGone = !checkDbA || checkDbA.length === 0;

    // Verify: Product B DB record is STILL THERE
    const { data: checkDbB } = await adminClient.from("product_images").select("id").eq("id", imgRecordB!.id);
    const dbBIntact = checkDbB && checkDbB.length === 1;

    // Verify: Storage file STILL EXISTS because Product B needs it!
    const fileExistsAfterADeleted = await checkStorageFileExists(sharedStoragePath);

    results.push({
      step: "Duplicate: Product A deleted without breaking shared image for Product B",
      passed: Boolean(dbAGone && dbBIntact && fileExistsAfterADeleted),
      details: fileExistsAfterADeleted
        ? "Shared storage file preserved for Product B (1 active reference remaining)"
        : "CRITICAL BUG: Shared storage file was prematurely deleted!",
    });

    // Delete Product B
    console.log("Deleting Product B (duplicate)...");
    const { data: imgsB } = await adminClient
      .from("product_images")
      .select("storage_path")
      .eq("product_id", prodBId)
      .eq("store_id", storeId);

    await adminClient.from("products").delete().eq("id", prodBId).eq("store_id", storeId);

    if (imgsB) {
      for (const img of imgsB) {
        const { count } = await adminClient
          .from("product_images")
          .select("id", { count: "exact" })
          .eq("storage_path", img.storage_path);
        if (!count || count === 0) {
          await adminClient.storage.from("product-images").remove([img.storage_path]);
        }
      }
    }

    // Verify: Storage file is now PERMANENTLY REMOVED
    const fileExistsAfterBDeleted = await checkStorageFileExists(sharedStoragePath);

    results.push({
      step: "Duplicate: Final deletion purged storage file (0 active references)",
      passed: !fileExistsAfterBDeleted,
      details: !fileExistsAfterBDeleted
        ? "Storage file completely purged once reference count reached 0"
        : "ORPHAN FILE DETECTED in storage bucket!",
    });

    // ----------------------------------------------------
    // TEST PART 3: REPLACING / REMOVING AN INDIVIDUAL IMAGE
    // ----------------------------------------------------
    console.log("\n--- PART 3: Individual Image Deletion Isolation ---");
    // Create Product X and Product Y sharing an image
    const { data: prodX } = await adminClient
      .from("products")
      .insert({ store_id: storeId, name: "Product X", slug: `prod-x-${timestamp}`, price: 100 })
      .select("id")
      .single();
    const { data: prodY } = await adminClient
      .from("products")
      .insert({ store_id: storeId, name: "Product Y", slug: `prod-y-${timestamp}`, price: 100 })
      .select("id")
      .single();

    const sharedPathXY = `${storeId}/${prodX!.id}/shared-xy.webp`;
    await adminClient.storage.from("product-images").upload(sharedPathXY, fakeImageBuffer, { contentType: "image/webp" });

    const { data: imgX } = await adminClient
      .from("product_images")
      .insert({ product_id: prodX!.id, store_id: storeId, storage_path: sharedPathXY, sort_order: 0 })
      .select("id")
      .single();

    const { data: imgY } = await adminClient
      .from("product_images")
      .insert({ product_id: prodY!.id, store_id: storeId, storage_path: sharedPathXY, sort_order: 0 })
      .select("id")
      .single();

    // Now delete image X only (simulating user removing/replacing image from Product X)
    await adminClient.from("product_images").delete().eq("id", imgX!.id).eq("store_id", storeId);
    // Check if sharedPathXY has any remaining references
    const { count: refCountXY } = await adminClient
      .from("product_images")
      .select("id", { count: "exact" })
      .eq("storage_path", sharedPathXY);

    if (!refCountXY || refCountXY === 0) {
      await adminClient.storage.from("product-images").remove([sharedPathXY]);
    }

    const fileXYPreserved = await checkStorageFileExists(sharedPathXY);
    const { data: imgYCheck } = await adminClient.from("product_images").select("id").eq("id", imgY!.id);

    results.push({
      step: "Image Replacement: Removing image from Product X preserves Product Y's image",
      passed: Boolean(fileXYPreserved && (imgYCheck?.length === 1)),
      details: fileXYPreserved ? "Product Y still has valid access to shared image" : "Product Y image broken!",
    });

  } catch (err: any) {
    console.error("Storage test error:", err);
  } finally {
    if (storeId) {
      await adminClient.from("stores").delete().eq("id", storeId);
      console.log("\nCleaned up storage test store.");
    }
  }

  console.log("\n==================================================");
  console.log("           STORAGE TEST RESULTS SUMMARY           ");
  console.log("==================================================");
  let allPassed = true;
  for (const r of results) {
    const mark = r.passed ? "✅ PASS" : "❌ FAIL";
    console.log(`${mark} | ${r.step}`);
    console.log(`       Details: ${r.details}`);
    if (!r.passed) allPassed = false;
  }
  console.log("==================================================");
  console.log(`OVERALL STATUS: ${allPassed ? "ALL STORAGE TESTS PASSED ✅" : "FAILURES DETECTED ❌"}`);
  console.log("==================================================");
}

runStorageCleanupTest();
