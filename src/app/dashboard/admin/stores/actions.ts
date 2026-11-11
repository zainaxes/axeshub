"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { deleteManyStorageFiles } from "@/lib/storage";
import { isSuperAdminEmail } from "@/lib/current-store";

export interface CreateStoreInput {
  name: string;
  slug: string;
  email: string;
  password: string;
  whatsappNumber?: string;
  instagramUrl?: string;
  contactNumber?: string;
}

export interface StoreListItem {
  id: string;
  name: string;
  slug: string;
  whatsapp_number: string | null;
  instagram_url: string | null;
  contact_number: string | null;
  created_at: string;
  ownerEmail?: string;
  ownerId?: string;
  productCount?: number;
}

/**
 * Verifies if the authenticated session user is a Super Admin.
 */
export async function verifySuperAdmin(): Promise<{ isSuperAdmin: boolean; userId: string | null }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return { isSuperAdmin: false, userId: null };
  }

  const isSuperAdmin = isSuperAdminEmail(user.email);
  return { isSuperAdmin, userId: user.id };
}

/**
 * Creates a new client store, user account, and links them.
 */
export async function createClientStore(input: CreateStoreInput) {
  const { isSuperAdmin } = await verifySuperAdmin();
  if (!isSuperAdmin) {
    return { error: "Unauthorized: Super Admin access required." };
  }

  const name = input.name.trim();
  const slug = input.slug.trim().toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "");
  const email = input.email.trim().toLowerCase();
  const password = input.password.trim();

  if (!name) return { error: "Store name is required." };
  if (!slug) return { error: "Store slug is required." };
  if (!email || !email.includes("@")) return { error: "A valid client email is required." };
  if (!password || password.length < 8 || !/[A-Z]/.test(password) || !/[0-9]/.test(password) || !/[^A-Za-z0-9]/.test(password)) {
    return { error: "Password must meet all security requirements." };
  }

  const adminClient = createAdminClient();

  // 1. Check if slug is unique
  const { data: existingStore } = await adminClient
    .from("stores")
    .select("id")
    .eq("slug", slug)
    .single();

  if (existingStore) {
    return { error: `Store with slug "${slug}" already exists. Choose a different name or slug.` };
  }

  // 2. Create the Auth User
  const { data: authData, error: authError } = await adminClient.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });

  if (authError || !authData.user) {
    return { error: authError?.message || "Failed to create client user account." };
  }

  const newUserId = authData.user.id;

  // 3. Create the Store record
  const { data: storeData, error: storeError } = await adminClient
    .from("stores")
    .insert({
      name,
      slug,
      whatsapp_number: input.whatsappNumber?.trim() || null,
      instagram_url: input.instagramUrl?.trim() || null,
      contact_number: input.contactNumber?.trim() || null,
    })
    .select()
    .single();

  if (storeError || !storeData) {
    await adminClient.auth.admin.deleteUser(newUserId);
    return { error: `Failed to create store: ${storeError?.message}` };
  }

  // 4. Update or Upsert Profile linking User to Store
  const { error: profileError } = await adminClient
    .from("profiles")
    .upsert(
      {
        user_id: newUserId,
        store_id: storeData.id,
      },
      { onConflict: "user_id" }
    );

  if (profileError) {
    return { error: `Store created, but failed to link profile: ${profileError.message}` };
  }

  revalidatePath("/dashboard/admin/stores");

  return {
    success: true,
    store: storeData,
    credentials: {
      email,
      password,
      storeName: name,
      slug,
    },
  };
}

/**
 * Switch which store the Super Admin is actively managing.
 */
export async function selectStoreToManage(storeId: string) {
  const { isSuperAdmin } = await verifySuperAdmin();
  if (!isSuperAdmin) return { error: "Unauthorized" };

  const cookieStore = await cookies();
  cookieStore.set("axeshub_managed_store_id", storeId, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
  });
  cookieStore.delete("zainaxes_managed_store_id");

  revalidatePath("/dashboard");
  return { success: true };
}

/**
 * Exit managing a client store and return to Master Control.
 */
export async function exitStoreManagement() {
  const cookieStore = await cookies();
  cookieStore.delete("axeshub_managed_store_id");
  cookieStore.delete("zainaxes_managed_store_id");
  revalidatePath("/dashboard");
  return { success: true };
}

/**
 * Deletes a client store, all its products/images, and their auth login account.
 * SAFETY: Never deletes the default system store or the super admin's own account.
 */
export async function deleteClientStore(storeId: string) {
  const { isSuperAdmin, userId: adminUserId } = await verifySuperAdmin();
  if (!isSuperAdmin) return { error: "Unauthorized" };

  // SAFETY: Prevent deleting the default system store
  const PROTECTED_STORE_ID = "00000000-0000-0000-0000-000000000001";
  if (storeId === PROTECTED_STORE_ID) {
    return { error: "Cannot delete the default system store." };
  }

  const adminClient = createAdminClient();

  // 1. Get associated auth users to delete their account
  //    SAFETY: Exclude superadmin profiles â€” never delete the admin's own account
  const { data: profiles } = await adminClient
    .from("profiles")
    .select("user_id")
    .eq("store_id", storeId);

  // Filter: never delete the currently logged-in admin's auth account
  const clientProfiles = (profiles ?? []).filter(
    (p) => p.user_id !== adminUserId
  );

  // 2. Remove all product images from Supabase Storage
  const { data: images } = await adminClient
    .from("product_images")
    .select("storage_path")
    .eq("store_id", storeId);

  if (images && images.length > 0) {
    const paths = images.map((img) => img.storage_path);
    await deleteManyStorageFiles(paths, adminClient);
  }

  // 3. Delete store record (cascades to products, categories, variants, product_images, profiles)
  const { error: deleteError } = await adminClient
    .from("stores")
    .delete()
    .eq("id", storeId);

  if (deleteError) {
    return { error: `Failed to delete store: ${deleteError.message}` };
  }

  // 4. Delete ONLY client auth user(s) â€” never the super admin
  for (const p of clientProfiles) {
    await adminClient.auth.admin.deleteUser(p.user_id);
  }

  // If this store was currently being managed by admin, clear cookie
  const cookieStore = await cookies();
  if (
    cookieStore.get("axeshub_managed_store_id")?.value === storeId ||
    cookieStore.get("zainaxes_managed_store_id")?.value === storeId
  ) {
    cookieStore.delete("axeshub_managed_store_id");
    cookieStore.delete("zainaxes_managed_store_id");
  }

  revalidatePath("/dashboard/admin/stores");
  revalidatePath("/dashboard");
  return { success: true };
}

/**
 * Updates a client's password directly from the Super Admin panel.
 */
export async function resetClientPassword(userId: string, newPassword: string) {
  const { isSuperAdmin } = await verifySuperAdmin();
  if (!isSuperAdmin) return { error: "Unauthorized" };

  if (!newPassword || newPassword.length < 8 || !/[A-Z]/.test(newPassword) || !/[0-9]/.test(newPassword) || !/[^A-Za-z0-9]/.test(newPassword)) {
    return { error: "Password must meet all security requirements." };
  }

  const adminClient = createAdminClient();
  const { error } = await adminClient.auth.admin.updateUserById(userId, {
    password: newPassword,
  });

  if (error) {
    return { error: error.message };
  }

  return { success: true };
}

/**
 * Fetches all stores along with their assigned owner email.
 */
export async function getAllStoresWithOwners(): Promise<{ stores: StoreListItem[]; error?: string }> {
  const { isSuperAdmin } = await verifySuperAdmin();
  if (!isSuperAdmin) {
    return { stores: [], error: "Unauthorized." };
  }

  const adminClient = createAdminClient();

  // Fetch all stores
  const { data: stores, error: storesError } = await adminClient
    .from("stores")
    .select("id, name, slug, whatsapp_number, instagram_url, contact_number, created_at")
    .order("created_at", { ascending: false });

  if (storesError || !stores) {
    return { stores: [], error: storesError?.message || "Failed to fetch stores." };
  }

  // Fetch all profiles to map store_id -> user_id
  const { data: profiles } = await adminClient
    .from("profiles")
    .select("user_id, store_id");

  // Fetch auth users list
  const { data: authUsers } = await adminClient.auth.admin.listUsers();
  const userMap = new Map<string, string>();
  if (authUsers?.users) {
    for (const u of authUsers.users) {
      if (u.email) userMap.set(u.id, u.email);
    }
  }

  const storeToUserMap = new Map<string, { email: string; id: string }>();
  if (profiles) {
    for (const p of profiles) {
      const email = userMap.get(p.user_id);
      if (email) {
        storeToUserMap.set(p.store_id, { email, id: p.user_id });
      }
    }
  }

  // Fetch product counts per store
  const { data: products } = await adminClient
    .from("products")
    .select("store_id");

  const productCountMap = new Map<string, number>();
  if (products) {
    for (const p of products) {
      productCountMap.set(p.store_id, (productCountMap.get(p.store_id) || 0) + 1);
    }
  }

  const enrichedStores: StoreListItem[] = stores.map((s) => {
    const owner = storeToUserMap.get(s.id);
    return {
      ...s,
      ownerEmail: owner?.email,
      ownerId: owner?.id,
      productCount: productCountMap.get(s.id) || 0,
    };
  });

  return { stores: enrichedStores };
}

