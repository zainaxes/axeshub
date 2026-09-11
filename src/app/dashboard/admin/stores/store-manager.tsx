"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  createClientStore,
  selectStoreToManage,
  deleteClientStore,
  resetClientPassword,
  type StoreListItem,
  type CreateStoreInput,
} from "./actions";

interface StoreManagerProps {
  initialStores: StoreListItem[];
}

export function StoreManager({ initialStores }: StoreManagerProps) {
  const router = useRouter();
  const [stores, setStores] = useState<StoreListItem[]>(initialStores);
  const [searchTerm, setSearchTerm] = useState("");
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Form state
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [instagramUrl, setInstagramUrl] = useState("");

  // Created credentials modal state
  const [createdCredentials, setCreatedCredentials] = useState<{
    storeName: string;
    slug: string;
    email: string;
    password: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  // Reset password modal state
  const [resetModalStore, setResetModalStore] = useState<StoreListItem | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [resetSuccessMsg, setResetSuccessMsg] = useState<string | null>(null);

  // Delete confirmation modal state
  const [deleteModalStore, setDeleteModalStore] = useState<StoreListItem | null>(null);

  function handleNameChange(val: string) {
    setName(val);
    const generatedSlug = val
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    setSlug(generatedSlug);
  }

  function generateRandomPassword() {
    const chars = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$";
    let pass = "";
    for (let i = 0; i < 10; i++) {
      pass += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setPassword(pass);
    setNewPassword(pass);
  }

  function openCreateModal() {
    setName("");
    setSlug("");
    setEmail("");
    setWhatsappNumber("");
    setInstagramUrl("");
    generateRandomPassword();
    setError(null);
    setIsCreateModalOpen(true);
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const input: CreateStoreInput = {
      name,
      slug,
      email,
      password,
      whatsappNumber: whatsappNumber || undefined,
      instagramUrl: instagramUrl || undefined,
    };

    const res = await createClientStore(input);
    setLoading(false);

    if (res.error) {
      setError(res.error);
      return;
    }

    if (res.success && res.store && res.credentials) {
      const newStoreItem: StoreListItem = {
        id: res.store.id,
        name: res.store.name,
        slug: res.store.slug,
        whatsapp_number: res.store.whatsapp_number,
        instagram_url: res.store.instagram_url,
        contact_number: res.store.contact_number,
        created_at: res.store.created_at,
        ownerEmail: res.credentials.email,
        productCount: 0,
      };

      setStores([newStoreItem, ...stores]);
      setIsCreateModalOpen(false);
      setCreatedCredentials(res.credentials);
    }
  }

  async function handleManageStore(storeId: string) {
    setActionLoadingId(storeId);
    await selectStoreToManage(storeId);
    router.push("/dashboard/products");
    router.refresh();
  }

  async function handleDeleteStore() {
    if (!deleteModalStore) return;
    setLoading(true);
    setError(null);

    const res = await deleteClientStore(deleteModalStore.id);
    setLoading(false);

    if (res.error) {
      setError(res.error);
      return;
    }

    setStores(stores.filter((s) => s.id !== deleteModalStore.id));
    setDeleteModalStore(null);
  }

  async function handleResetPassword(e: React.FormEvent) {
    e.preventDefault();
    if (!resetModalStore || !resetModalStore.ownerId) return;

    setLoading(true);
    setError(null);
    const res = await resetClientPassword(resetModalStore.ownerId, newPassword);
    setLoading(false);

    if (res.error) {
      setError(res.error);
      return;
    }

    setResetSuccessMsg(`Password successfully updated to: ${newPassword}`);
  }

  function copyCredentialsToClipboard() {
    if (!createdCredentials) return;
    const loginUrl = typeof window !== "undefined" ? `${window.location.origin}/login` : "http://localhost:3000/login";
    const text = `🌟 Store: ${createdCredentials.storeName}\n🔗 Login URL: ${loginUrl}\n📧 Email: ${createdCredentials.email}\n🔑 Password: ${createdCredentials.password}\n\nPlease keep these login credentials safe!`;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 3000);
  }

  const filteredStores = stores.filter((s) => {
    const q = searchTerm.toLowerCase();
    return (
      s.name.toLowerCase().includes(q) ||
      s.slug.toLowerCase().includes(q) ||
      (s.ownerEmail && s.ownerEmail.toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight">Master Client Control</h1>
            <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
              Full Admin Privileges
            </span>
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            Manage all client stores, switch into any store to edit products, or remove clients who violate policies.
          </p>
        </div>
        <button
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors shadow-sm"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="12" y1="5" x2="12" y2="19"></line>
            <line x1="5" y1="12" x2="19" y2="12"></line>
          </svg>
          Add New Client Store
        </button>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-lg border border-border bg-card p-4">
          <div className="text-xs font-medium text-muted-foreground uppercase">Active Client Stores</div>
          <div className="mt-1 text-2xl font-bold">{stores.length}</div>
        </div>
        <div className="rounded-lg border border-border bg-card p-4">
          <div className="text-xs font-medium text-muted-foreground uppercase">Total Products Across Stores</div>
          <div className="mt-1 text-2xl font-bold">
            {stores.reduce((acc, s) => acc + (s.productCount || 0), 0)}
          </div>
        </div>
        <div className="rounded-lg border border-border bg-card p-4">
          <div className="text-xs font-medium text-muted-foreground uppercase">Auto WebP Compression</div>
          <div className="mt-1 text-2xl font-bold text-emerald-600">Active (90%+ Savings)</div>
        </div>
      </div>

      {/* Search Bar */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <svg className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            placeholder="Search stores by name, slug, or client email..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full rounded-md border border-input bg-background pl-9 pr-4 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>
      </div>

      {/* Store List Table */}
      <div className="rounded-md border border-border bg-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-muted/40 text-xs font-medium text-muted-foreground uppercase">
              <tr>
                <th className="px-4 py-3">Store Name</th>
                <th className="px-4 py-3">API Slug</th>
                <th className="px-4 py-3">Client Login Email</th>
                <th className="px-4 py-3">Products</th>
                <th className="px-4 py-3 text-right">Master Controls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredStores.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">
                    No stores found. Click "+ Add New Client Store" to get started.
                  </td>
                </tr>
              ) : (
                filteredStores.map((store) => (
                  <tr key={store.id} className="hover:bg-muted/20 transition-colors">
                    <td className="px-4 py-3 font-semibold text-foreground">
                      {store.name}
                    </td>
                    <td className="px-4 py-3">
                      <code className="rounded bg-muted px-1.5 py-0.5 text-xs text-foreground font-mono">
                        {store.slug}
                      </code>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {store.ownerEmail || (
                        <span className="text-xs italic text-muted-foreground/60">No email</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium">
                        {store.productCount ?? 0} items
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {/* MANAGE STORE */}
                        <button
                          type="button"
                          onClick={() => handleManageStore(store.id)}
                          disabled={actionLoadingId === store.id}
                          className="inline-flex items-center gap-1 rounded bg-primary/10 hover:bg-primary/20 text-primary px-2.5 py-1 text-xs font-medium transition-colors"
                          title="Open and edit products for this client"
                        >
                          {actionLoadingId === store.id ? "Opening..." : "⚡ Manage Products"}
                        </button>

                        {/* RESET PASSWORD */}
                        {store.ownerId && (
                          <button
                            type="button"
                            onClick={() => {
                              setResetModalStore(store);
                              generateRandomPassword();
                              setResetSuccessMsg(null);
                            }}
                            className="rounded border border-input px-2 py-1 text-xs text-muted-foreground hover:text-foreground hover:bg-muted"
                            title="Reset client's login password"
                          >
                            🔑
                          </button>
                        )}

                        {/* DELETE STORE — hidden for default system store */}
                        {store.id !== "00000000-0000-0000-0000-000000000001" ? (
                          <button
                            type="button"
                            onClick={() => setDeleteModalStore(store)}
                            className="rounded border border-red-200 bg-red-50/50 hover:bg-red-100 dark:border-red-950 dark:bg-red-950/30 text-red-600 px-2 py-1 text-xs font-medium transition-colors"
                            title="Permanently remove this client and store"
                          >
                            ✕ Remove
                          </button>
                        ) : (
                          <span className="rounded bg-primary/10 px-2 py-1 text-xs font-medium text-primary">
                            System
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* CREATE STORE MODAL */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 animate-in fade-in duration-150">
          <div className="w-full max-w-lg rounded-lg border border-border bg-background p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 className="text-lg font-semibold">Add New Client Store</h2>
              <button
                onClick={() => setIsCreateModalOpen(false)}
                className="text-muted-foreground hover:text-foreground text-sm"
              >
                ✕
              </button>
            </div>

            {error && (
              <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {error}
              </div>
            )}

            <form onSubmit={handleCreate} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-sm font-medium">
                  Store Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Al-Rehman Fabrics"
                  value={name}
                  onChange={(e) => handleNameChange(e.target.value)}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-sm font-medium">
                  Store Slug (API Identifier) <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="al-rehman-fabrics"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, "-"))}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm font-mono focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>

              <div className="border-t border-border pt-3 space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Client Login Credentials
                </h3>

                <div className="space-y-1.5">
                  <label className="block text-sm font-medium">
                    Client Email <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="client@alrehman.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="block text-sm font-medium">
                      Password <span className="text-red-500">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={generateRandomPassword}
                      className="text-xs text-primary hover:underline"
                    >
                      Regenerate
                    </button>
                  </div>
                  <input
                    type="text"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm font-mono focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="rounded-md border border-input px-4 py-2 text-sm font-medium hover:bg-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                >
                  {loading ? "Creating Store..." : "Create Store & Account"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CREDENTIALS SUCCESS MODAL */}
      {createdCredentials && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 animate-in fade-in duration-150">
          <div className="w-full max-w-md rounded-lg border border-border bg-background p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-emerald-600">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-950">
                ✓
              </div>
              <div>
                <h3 className="text-base font-semibold text-foreground">Client Store Created!</h3>
                <p className="text-xs text-muted-foreground">Account and isolated database profile are ready.</p>
              </div>
            </div>

            <div className="rounded-lg border border-border bg-muted/30 p-4 space-y-2 text-sm font-mono">
              <div>
                <span className="text-muted-foreground">Store:</span>{" "}
                <span className="font-semibold text-foreground">{createdCredentials.storeName}</span>
              </div>
              <div>
                <span className="text-muted-foreground">Login URL:</span>{" "}
                <span className="text-primary break-all">
                  {typeof window !== "undefined" ? `${window.location.origin}/login` : "http://localhost:3000/login"}
                </span>
              </div>
              <div>
                <span className="text-muted-foreground">Email:</span>{" "}
                <span className="text-foreground">{createdCredentials.email}</span>
              </div>
              <div>
                <span className="text-muted-foreground">Password:</span>{" "}
                <span className="text-foreground font-bold">{createdCredentials.password}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={copyCredentialsToClipboard}
              className="w-full flex items-center justify-center gap-2 rounded-md bg-emerald-600 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors shadow-sm"
            >
              {copied ? "✓ Copied to Clipboard!" : "📋 Copy Credentials for WhatsApp / Email"}
            </button>

            <button
              type="button"
              onClick={() => setCreatedCredentials(null)}
              className="w-full rounded-md border border-input py-2 text-xs font-medium text-muted-foreground hover:bg-muted"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      {deleteModalStore && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 animate-in fade-in duration-150">
          <div className="w-full max-w-md rounded-lg border border-border bg-background p-6 shadow-2xl space-y-4">
            <div className="text-red-600 font-semibold text-base">
              ⚠️ Delete Client Store: "{deleteModalStore.name}"?
            </div>
            <p className="text-sm text-muted-foreground">
              This action will permanently delete:
              <br />• All products, stock, and categories for this store.
              <br />• All uploaded images from Supabase storage.
              <br />• The client's login account ({deleteModalStore.ownerEmail || "linked email"}).
            </p>
            {error && (
              <div className="rounded border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">
                {error}
              </div>
            )}
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteModalStore(null)}
                className="rounded-md border border-input px-3 py-1.5 text-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={handleDeleteStore}
                className="rounded-md bg-red-600 text-white hover:bg-red-700 px-3 py-1.5 text-sm font-medium disabled:opacity-50"
              >
                {loading ? "Deleting..." : "Permanently Delete"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* RESET PASSWORD MODAL */}
      {resetModalStore && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 animate-in fade-in duration-150">
          <div className="w-full max-w-md rounded-lg border border-border bg-background p-6 shadow-2xl space-y-4">
            <h3 className="font-semibold text-base">
              Reset Password for {resetModalStore.name}
            </h3>
            <p className="text-xs text-muted-foreground">
              Client: <code>{resetModalStore.ownerEmail}</code>
            </p>

            {resetSuccessMsg ? (
              <div className="space-y-3">
                <div className="rounded border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800 font-mono">
                  {resetSuccessMsg}
                </div>
                <button
                  type="button"
                  onClick={() => setResetModalStore(null)}
                  className="w-full rounded bg-primary py-2 text-xs font-semibold text-primary-foreground"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleResetPassword} className="space-y-3">
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium">New Password</label>
                    <button
                      type="button"
                      onClick={generateRandomPassword}
                      className="text-xs text-primary hover:underline"
                    >
                      Regenerate
                    </button>
                  </div>
                  <input
                    type="text"
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full rounded border border-input bg-background px-3 py-1.5 text-sm font-mono"
                  />
                </div>
                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setResetModalStore(null)}
                    className="rounded border border-input px-3 py-1.5 text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={loading}
                    className="rounded bg-primary text-primary-foreground px-3 py-1.5 text-xs font-medium"
                  >
                    {loading ? "Updating..." : "Update Password"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
