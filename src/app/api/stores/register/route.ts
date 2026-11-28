import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { provisionStoreSubdomain, STORE_BASE_DOMAIN } from "@/lib/domains/cloudflare";
import { isDigitsOnlyPhone, isPasswordValid } from "@/lib/validation/auth-inputs";
import { seedAppifyDefaultPages } from "@/lib/theme-engine/appify-defaults";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      storeName,
      slug: rawSlug,
      email: rawEmail,
      password,
      whatsappNumber,
      currency = "PKR Rs.",
      category = "General",
      bankName,
      accountTitle,
      accountNumber,
      iban,
      raastId,
      branchCode,
    } = body;

    // 1. Validation
    if (!storeName || !storeName.trim()) {
      return NextResponse.json({ error: "Store name is required." }, { status: 400 });
    }
    if (!rawSlug || !rawSlug.trim()) {
      return NextResponse.json({ error: "Store web address (slug) is required." }, { status: 400 });
    }
    if (!rawEmail || !rawEmail.includes("@")) {
      return NextResponse.json({ error: "A valid email address is required." }, { status: 400 });
    }
    if (!password || !isPasswordValid(String(password))) {
      return NextResponse.json(
        { error: "Password does not meet complexity requirements." },
        { status: 400 }
      );
    }
    if (whatsappNumber && !isDigitsOnlyPhone(String(whatsappNumber).trim())) {
      return NextResponse.json(
        { error: "Phone number must contain numbers only." },
        { status: 400 }
      );
    }

    const email = rawEmail.trim().toLowerCase();
    const slug = rawSlug
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-+|-+$/g, "");

    const reservedSlugs = [
      "admin", "api", "dashboard", "login", "signup", "create-store",
      "settings", "builder", "s", "store", "stores", "auth", "master"
    ];
    if (reservedSlugs.includes(slug)) {
      return NextResponse.json(
        { error: `'${slug}' is reserved for platform operations. Please pick another URL slug.` },
        { status: 400 }
      );
    }

    const admin = createAdminClient();

    // 2. Check if slug is already taken
    const { data: existingStore } = await admin
      .from("stores")
      .select("id")
      .eq("slug", slug)
      .maybeSingle();

    if (existingStore) {
      return NextResponse.json(
        { error: `The store URL '${slug}' is already taken. Please choose another.` },
        { status: 409 }
      );
    }

    // 3. Create or resolve Auth User (never allow unauthenticated hijacking of existing accounts)
    const sessionClient = await createClient();
    const {
      data: { user: sessionUser },
    } = await sessionClient.auth.getUser();

    let userId: string;
    if (sessionUser) {
      if (sessionUser.email && sessionUser.email.toLowerCase() !== email) {
        return NextResponse.json(
          { error: "Email must match your signed-in account." },
          { status: 403 }
        );
      }
      const { data: existingProfile } = await admin
        .from("profiles")
        .select("store_id")
        .eq("user_id", sessionUser.id)
        .maybeSingle();
      if (existingProfile?.store_id) {
        return NextResponse.json(
          { error: "Your account already owns an active store." },
          { status: 409 }
        );
      }
      userId = sessionUser.id;
    } else {
      const { data: authData, error: authError } = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { store_name: storeName.trim(), preferred_currency: currency }
      });

      if (authError) {
        if (
          authError.message.toLowerCase().includes("already registered") ||
          authError.message.toLowerCase().includes("already exists")
        ) {
          return NextResponse.json(
            { error: "An account with this email already exists. Please sign in first to create a store." },
            { status: 409 }
          );
        }
        return NextResponse.json({ error: authError.message }, { status: 400 });
      }
      userId = authData.user.id;
    }

    // 4. Create Store Row
    const defaultThemeConfig = {
      announcement: {
        enabled: true,
        text: `WELCOME TO ${storeName.toUpperCase()} // FREE EXPRESS DELIVERY AVAILABLE`
      },
      hero: {
        eyebrow: `${category.toUpperCase()} // EST. 2026`,
        headingLine1: storeName.toUpperCase(),
        headingLine2: "COLLECTION",
        description: `Welcome to the official online storefront for ${storeName}. Browse premium products, order with fast shipping and instant WhatsApp customer support.`,
        primaryBtnText: "EXPLORE CATALOGUE ↓",
        secondaryBtnText: "TALK TO US →",
        featuredProductId: null
      },
      branding: {
        accentColor: "#1a1917",
        badgeText: "OFFICIAL STORE"
      },
      socialProof: {
        enabled: false,
        badge: "VERIFIED CUSTOMER REVIEWS",
        reviews: []
      }
    };

    const { data: newStore, error: storeError } = await admin
      .from("stores")
      .insert({
        name: storeName.trim(),
        slug,
        whatsapp_number: whatsappNumber?.trim() || null,
        contact_number: whatsappNumber?.trim() || null,
        theme_config: defaultThemeConfig
      })
      .select()
      .single();

    if (storeError) {
      return NextResponse.json({ error: `Store creation failed: ${storeError.message}` }, { status: 500 });
    }

    // 5. Link User Profile to new Store
    const { error: profileError } = await admin
      .from("profiles")
      .upsert({
        user_id: userId,
        store_id: newStore.id,
        updated_at: new Date().toISOString()
      }, { onConflict: "user_id" });

    if (profileError) {
      console.warn("[Register] Profile link notice:", profileError.message);
    }

    // 5b. Idempotently Seed Appify Default Pages (13 Connected Pages)
    try {
      await seedAppifyDefaultPages(admin, newStore.id);
    } catch (seedPagesErr) {
      console.warn("[Register] Appify pages seeding notice:", seedPagesErr);
    }

    // 5c. Seed Default Shipping Zone & Shipping Methods (Domestic Pakistan)
    try {
      const { data: defaultZone } = await admin
        .from("shipping_zones")
        .insert({
          store_id: newStore.id,
          name: "Domestic (All Pakistan)",
          zone_type: "country",
          regions: ["PK"],
          is_enabled: true,
          sort_order: 1,
        })
        .select()
        .single();

      if (defaultZone) {
        await admin.from("shipping_methods").insert([
          {
            zone_id: defaultZone.id,
            store_id: newStore.id,
            name: "Standard Courier Delivery",
            method_type: "flat_rate",
            cost: 250,
            is_enabled: true,
            sort_order: 1,
          },
          {
            zone_id: defaultZone.id,
            store_id: newStore.id,
            name: "Free Express Shipping (Orders over 3,000)",
            method_type: "free_shipping",
            cost: 0,
            min_order_amount: 3000,
            is_enabled: true,
            sort_order: 2,
          },
        ]);
      }
    } catch (shippingSeedErr) {
      console.warn("[Register] Shipping zone seed notice:", shippingSeedErr);
    }

    // 5d. Seed Default Payment Methods (COD & Bank Deposit with custom bank details)
    try {
      const manualMethods: any[] = [
        {
          id: crypto.randomUUID(),
          type: "cod",
          name: "Cash on Delivery (COD)",
          additional_details: "Pay with cash directly to courier rider upon delivery at your doorstep.",
          payment_instructions: "Please keep exact change ready for the courier rider.",
          is_enabled: true,
        },
      ];

      if (bankName || accountTitle || accountNumber || iban || raastId) {
        manualMethods.push({
          id: crypto.randomUUID(),
          type: "bank_deposit",
          name: "Direct Bank Transfer / Raast",
          additional_details: "Transfer payment directly to our store bank account or instant Raast ID.",
          payment_instructions: "Please upload the transfer screenshot/receipt at checkout for faster dispatch verification.",
          is_enabled: true,
          bank_name: bankName?.trim() || null,
          account_title: accountTitle?.trim() || null,
          account_number: accountNumber?.trim() || null,
          iban: iban?.trim() || null,
          raast_id: raastId?.trim() || null,
          branch_code: branchCode?.trim() || null,
        });
      }

      await admin.from("checkout_configurations").insert({
        store_id: newStore.id,
        manual_payment_methods: manualMethods,
        enable_manual_payments: true,
        is_active: true,
      });
    } catch (paymentSeedErr) {
      console.warn("[Register] Payment configuration seed notice:", paymentSeedErr);
    }

    // 6. Provision subdomain routing on Cloudflare DNS when configured
    const domainResult = await provisionStoreSubdomain(newStore.slug);

    return NextResponse.json({
      success: true,
      store: {
        id: newStore.id,
        name: newStore.name,
        slug: newStore.slug
      },
      user: {
        id: userId,
        email
      },
      storefrontUrl: `/s/${newStore.slug}`,
      liveUrl: `https://${newStore.slug}.${STORE_BASE_DOMAIN}`,
      domainStatus: domainResult,
    });
  } catch (error: any) {
    console.error("[Register] Error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to create store" },
      { status: 500 }
    );
  }
}
