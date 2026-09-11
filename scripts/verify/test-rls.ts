import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = "https://qdfresnjlausbeqsjyez.supabase.co";
const SERVICE_KEY = "sb_secret_gIwGLqDV7cbeELQjKGacGQ_l1VfBrLB";
const ANON_KEY = "sb_publishable_X4wMZ-S1Tq8Z4A9tM6FZTQ_-eXGXoJD";

const adminClient = createClient(SUPABASE_URL, SERVICE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

interface TestResult {
  test: string;
  passed: boolean;
  details: string;
}

const results: TestResult[] = [];

async function runRLSTests() {
  console.log("==================================================");
  console.log("      MULTI-TENANT RLS VERIFICATION TEST          ");
  console.log("==================================================\n");

  const timestamp = Date.now();
  const emailA = `test_tenant_a_${timestamp}@test.com`;
  const emailB = `test_tenant_b_${timestamp}@test.com`;
  const password = "TestPassword123!";
  const slugA = `store-a-${timestamp}`;
  const slugB = `store-b-${timestamp}`;

  let userAId = "";
  let userBId = "";
  let storeAId = "";
  let storeBId = "";
  let productAId = "";
  let productBId = "";
  let categoryAId = "";
  let categoryBId = "";

  try {
    // 1. Setup Store A & User A
    console.log("1. Setting up Tenant A (User + Store + Products)...");
    const { data: storeA, error: errStoreA } = await adminClient
      .from("stores")
      .insert({ name: "Tenant A Store", slug: slugA })
      .select("id")
      .single();
    if (errStoreA || !storeA) throw new Error(`Failed to create Store A: ${errStoreA?.message}`);
    storeAId = storeA.id;

    const { data: authUserA, error: errAuthA } = await adminClient.auth.admin.createUser({
      email: emailA,
      password: password,
      email_confirm: true,
    });
    if (errAuthA || !authUserA.user) throw new Error(`Failed to create User A: ${errAuthA?.message}`);
    userAId = authUserA.user.id;

    const { error: errProfA } = await adminClient
      .from("profiles")
      .update({ store_id: storeAId })
      .eq("user_id", userAId);
    if (errProfA) console.error("Error updating profile A:", errProfA);

    const { data: catA } = await adminClient
      .from("categories")
      .insert({ store_id: storeAId, name: "Cat A", slug: `cat-a-${timestamp}`, sort_order: 0 })
      .select("id")
      .single();
    categoryAId = catA!.id;

    const { data: prodA } = await adminClient
      .from("products")
      .insert({
        store_id: storeAId,
        category_id: categoryAId,
        name: "Product A Secret",
        slug: `product-a-${timestamp}`,
        price: 100,
        stock_quantity: 10,
        status: "published",
      })
      .select("id")
      .single();
    productAId = prodA!.id;

    // 2. Setup Store B & User B
    console.log("2. Setting up Tenant B (User + Store + Products)...");
    const { data: storeB, error: errStoreB } = await adminClient
      .from("stores")
      .insert({ name: "Tenant B Store", slug: slugB })
      .select("id")
      .single();
    if (errStoreB || !storeB) throw new Error(`Failed to create Store B: ${errStoreB?.message}`);
    storeBId = storeB.id;

    const { data: authUserB, error: errAuthB } = await adminClient.auth.admin.createUser({
      email: emailB,
      password: password,
      email_confirm: true,
    });
    if (errAuthB || !authUserB.user) throw new Error(`Failed to create User B: ${errAuthB?.message}`);
    userBId = authUserB.user.id;

    const { error: errProfB } = await adminClient
      .from("profiles")
      .update({ store_id: storeBId })
      .eq("user_id", userBId);
    if (errProfB) console.error("Error updating profile B:", errProfB);

    const { data: catB } = await adminClient
      .from("categories")
      .insert({ store_id: storeBId, name: "Cat B", slug: `cat-b-${timestamp}`, sort_order: 0 })
      .select("id")
      .single();
    categoryBId = catB!.id;

    const { data: prodB } = await adminClient
      .from("products")
      .insert({
        store_id: storeBId,
        category_id: categoryBId,
        name: "Product B Confidential",
        slug: `product-b-${timestamp}`,
        price: 500,
        stock_quantity: 50,
        status: "published",
      })
      .select("id")
      .single();
    productBId = prodB!.id;

    // 3. Authenticate Client A
    console.log("3. Authenticating client session as Tenant A...");
    const clientA = createClient(SUPABASE_URL, ANON_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data: sessionA, error: errLoginA } = await clientA.auth.signInWithPassword({
      email: emailA,
      password: password,
    });
    if (errLoginA || !sessionA.session) throw new Error(`Failed to sign in as User A: ${errLoginA?.message}`);

    // TEST 1: Tenant A reading Tenant A's own products (Sanity check)
    {
      const { data: userResp } = await clientA.auth.getUser();
      console.log("Client A auth user:", userResp.user?.id, "expected:", userAId);

      const { data: prof, error: profErr } = await clientA.from("profiles").select("*");
      console.log("Client A profile query:", { prof, profErr });

      const { data, error } = await clientA
        .from("products")
        .select("id, name")
        .eq("id", productAId);
      console.log("Client A products query:", { data, error, productAId });

      const passed = !error && data !== null && data.length === 1 && data[0].id === productAId;
      results.push({
        test: "Tenant A can read own products",
        passed,
        details: passed ? `Found 1 product (${data[0].name})` : `Failed: ${error?.message || (data?.length === 0 ? "Empty list (0 rows)" : "Not found")}`,
      });
    }

    // TEST 2: Tenant A reading Tenant B's products
    {
      const { data, error } = await clientA
        .from("products")
        .select("id, name")
        .eq("id", productBId);
      const passed = !error && (data === null || data.length === 0);
      results.push({
        test: "Tenant A CANNOT read Tenant B products",
        passed,
        details: passed ? "Blocked by RLS: 0 rows returned" : `SECURITY LEAK: Retrieved ${JSON.stringify(data)}`,
      });
    }

    // TEST 3: Tenant A updating Tenant B's products
    {
      const { data, error } = await clientA
        .from("products")
        .update({ price: 1 })
        .eq("id", productBId)
        .select();
      const passed = (!data || data.length === 0);
      // Double check from admin client that price is unchanged
      const { data: checkB } = await adminClient.from("products").select("price").eq("id", productBId).single();
      const priceUntouched = checkB?.price === 500;
      results.push({
        test: "Tenant A CANNOT update Tenant B products",
        passed: passed && priceUntouched,
        details: passed && priceUntouched ? "0 rows affected, price in Store B preserved at 500" : `SECURITY LEAK: Product updated to ${checkB?.price}`,
      });
    }

    // TEST 4: Tenant A deleting Tenant B's products
    {
      const { data, error } = await clientA
        .from("products")
        .delete()
        .eq("id", productBId)
        .select();
      const { data: checkB } = await adminClient.from("products").select("id").eq("id", productBId).single();
      const productStillExists = checkB !== null;
      results.push({
        test: "Tenant A CANNOT delete Tenant B products",
        passed: productStillExists,
        details: productStillExists ? "Blocked by RLS: Product B remains intact" : "SECURITY LEAK: Product B was deleted!",
      });
    }

    // TEST 5: Tenant A reading Tenant B's categories
    {
      const { data, error } = await clientA
        .from("categories")
        .select("id, name")
        .eq("id", categoryBId);
      const passed = !error && (data === null || data.length === 0);
      results.push({
        test: "Tenant A CANNOT read Tenant B categories",
        passed,
        details: passed ? "Blocked by RLS: 0 rows returned" : `SECURITY LEAK: Retrieved ${JSON.stringify(data)}`,
      });
    }

    // TEST 6: Tenant A inserting products into Tenant B's store
    {
      const { data, error } = await clientA
        .from("products")
        .insert({
          store_id: storeBId,
          name: "Malicious Injection",
          slug: `malicious-${timestamp}`,
          price: 99,
          stock_quantity: 1,
        })
        .select();
      const passed = error !== null || !data || data.length === 0;
      results.push({
        test: "Tenant A CANNOT insert products into Tenant B store",
        passed,
        details: passed ? `Blocked by RLS: ${error?.message || "0 rows inserted"}` : "SECURITY LEAK: Injected product into Store B!",
      });
    }

    // TEST 7: Tenant A reading Tenant B's store settings
    {
      const { data, error } = await clientA
        .from("stores")
        .select("id, name, slug")
        .eq("id", storeBId);
      const passed = !error && (data === null || data.length === 0);
      results.push({
        test: "Tenant A CANNOT read Tenant B store record",
        passed,
        details: passed ? "Blocked by RLS: 0 rows returned" : `SECURITY LEAK: Retrieved ${JSON.stringify(data)}`,
      });
    }

  } catch (err: any) {
    console.error("Test execution exception:", err);
  } finally {
    // Teardown
    console.log("\nCleaning up test tenants...");
    if (storeAId) await adminClient.from("stores").delete().eq("id", storeAId);
    if (storeBId) await adminClient.from("stores").delete().eq("id", storeBId);
    if (userAId) await adminClient.auth.admin.deleteUser(userAId);
    if (userBId) await adminClient.auth.admin.deleteUser(userBId);
  }

  console.log("\n==================================================");
  console.log("                  TEST RESULTS                    ");
  console.log("==================================================");
  let allPassed = true;
  for (const r of results) {
    const mark = r.passed ? "✅ PASS" : "❌ FAIL";
    console.log(`${mark} | ${r.test}`);
    console.log(`       Details: ${r.details}`);
    if (!r.passed) allPassed = false;
  }
  console.log("==================================================");
  console.log(`OVERALL STATUS: ${allPassed ? "ALL RLS TESTS PASSED ✅" : "FAILURES DETECTED ❌"}`);
  console.log("==================================================");
}

runRLSTests();
