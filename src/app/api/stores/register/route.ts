import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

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
      seedStarterData = true,
      category = "General"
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
    if (!password || password.length < 6) {
      return NextResponse.json({ error: "Password must be at least 6 characters long." }, { status: 400 });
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

    // 3. Create or resolve Auth User
    let userId: string;
    const { data: authData, error: authError } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { store_name: storeName.trim(), preferred_currency: currency }
    });

    if (authError) {
      // If user already exists in auth, find their ID
      if (authError.message.toLowerCase().includes("already registered") || authError.message.toLowerCase().includes("already exists")) {
        const { data: usersData, error: listError } = await admin.auth.admin.listUsers();
        const found = usersData?.users.find(u => u.email?.toLowerCase() === email);
        if (!found) {
          return NextResponse.json({ error: "Account exists but could not be resolved. Please log in first." }, { status: 400 });
        }
        userId = found.id;
      } else {
        return NextResponse.json({ error: authError.message }, { status: 400 });
      }
    } else {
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
        accentColor: "#00e575",
        badgeText: "OFFICIAL STORE"
      },
      socialProof: {
        enabled: true,
        badge: "VERIFIED CUSTOMER REVIEWS",
        reviews: [
          {
            name: "Zain A.",
            city: "Lahore",
            rating: 5,
            comment: "Fast delivery, exactly as pictured. 10/10 experience!"
          },
          {
            name: "Sarah K.",
            city: "Karachi",
            rating: 5,
            comment: "Loved the quality and instant WhatsApp order updates."
          }
        ]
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

    // 6. Seed starter catalog (if enabled)
    if (seedStarterData) {
      try {
        // Create 2 default categories
        const { data: cat1 } = await admin
          .from("categories")
          .insert({
            store_id: newStore.id,
            name: "New Arrivals",
            slug: "new-arrivals",
            sort_order: 0
          })
          .select("id")
          .single();

        const { data: cat2 } = await admin
          .from("categories")
          .insert({
            store_id: newStore.id,
            name: "Best Sellers",
            slug: "best-sellers",
            sort_order: 1
          })
          .select("id")
          .single();

        // Create 3 demo starter products
        const sampleProducts = [
          {
            store_id: newStore.id,
            category_id: cat1?.id || null,
            name: "Classic Minimal Oversized Tee",
            slug: "classic-minimal-oversized-tee",
            description: "High-density 240 GSM combed cotton with drop-shoulder tailoring and ribbed collar. Built for daily luxury wear.",
            price: 2450.00,
            sale_price: 1950.00,
            stock_quantity: 40,
            stock_tracking_enabled: true,
            status: "published"
          },
          {
            store_id: newStore.id,
            category_id: cat2?.id || null,
            name: "Signature Heavyweight Fleece Hoodie",
            slug: "signature-heavyweight-fleece-hoodie",
            description: "450 GSM ultra-soft brushed fleece with double-layered hood and clean seamless pocket.",
            price: 4950.00,
            sale_price: 4200.00,
            stock_quantity: 25,
            stock_tracking_enabled: true,
            status: "published"
          },
          {
            store_id: newStore.id,
            category_id: cat2?.id || null,
            name: "Everyday Relaxed Utility Pant",
            slug: "everyday-relaxed-utility-pant",
            description: "Technical stretch twill with deep cargo pockets and elasticated waistband with tonal drawstrings.",
            price: 3600.00,
            sale_price: null,
            stock_quantity: 18,
            stock_tracking_enabled: true,
            status: "published"
          }
        ];

        await admin.from("products").insert(sampleProducts);
      } catch (seedErr: any) {
        console.warn("[Register] Catalog seed error (non-fatal):", seedErr.message);
      }
    }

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
      storefrontUrl: `/s/${newStore.slug}`
    });
  } catch (error: any) {
    console.error("[Register] Error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to create store" },
      { status: 500 }
    );
  }
}
