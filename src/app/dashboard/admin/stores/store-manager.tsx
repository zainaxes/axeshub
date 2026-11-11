"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Check, Copy, KeyRound, Plus, Search, Store, X } from "lucide-react";
import { PasswordRulesChecklist } from "@/components/ui/password-rules-checklist";
import { isPasswordValid } from "@/lib/validation/auth-inputs";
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
    const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
    const lower = "abcdefghjkmnpqrstuvwxyz";
    const digits = "23456789";
    const special = "!@#$%";
    const all = upper + lower + digits + special;
    const required = [
      upper.charAt(Math.floor(Math.random() * upper.length)),
      lower.charAt(Math.floor(Math.random() * lower.length)),
      digits.charAt(Math.floor(Math.random() * digits.length)),
      special.charAt(Math.floor(Math.random() * special.length)),
    ];
    for (let i = required.length; i < 12; i++) {
      required.push(all.charAt(Math.floor(Math.random() * all.length)));
    }
    const pass = required.sort(() => Math.random() - 0.5).join("");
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
    if (!isPasswordValid(password)) {
      setError("Password must meet all security requirements.");
      return;
    }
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
    if (!isPasswordValid(newPassword)) {
      setError("Password must meet all security requirements.");
      return;
    }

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
    const text = `Store: ${createdCredentials.storeName}\nLogin URL: ${loginUrl}\nEmail: ${createdCredentials.email}\nPassword: ${createdCredentials.password}\n\nKeep these login credentials safe.`;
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
      {/* Top header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl font-semibold tracking-tight text-[#1a1917]">Master client control</h1>
            <span className="inline-flex items-center gap-1.5 rounded-md bg-[#efeee8] border border-[#e4e2da] px-2 py-0.5 text-[11px] font-medium text-[#1a1917]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#15803d]" />
              Full admin privileges
            </span>
          </div>
          <p className="text-xs text-[#5c5952] mt-1">
            Manage client stores, inspect store catalogs, or provision new merchant accounts.
          </p>
        </div>
        <button
          onClick={openCreateModal}
          className="h-9 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#1a1917] px-4 text-xs font-medium text-[#fdfcf9] hover:bg-[#2c2a27] transition-colors"
        >
          <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
          Add client store
        </button>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-[#e4e2da] bg-[#fdfcf9] p-4">
          <div className="text-xs font-medium text-[#5c5952]">Active client stores</div>
          <div className="mt-1 text-2xl font-semibold font-mono text-[#1a1917] tabular-nums">{stores.length}</div>
        </div>
        <div className="rounded-xl border border-[#e4e2da] bg-[#fdfcf9] p-4">
          <div className="text-xs font-medium text-[#5c5952]">Total products across stores</div>
          <div className="mt-1 text-2xl font-semibold font-mono text-[#1a1917] tabular-nums">
            {stores.reduce((acc, s) => acc + (s.productCount || 0), 0).toLocaleString("en-US")}
          </div>
        </div>
        <div className="rounded-xl border border-[#e4e2da] bg-[#fdfcf9] p-4">
          <div className="text-xs font-medium text-[#5c5952]">Auto WebP compression</div>
          <div className="mt-1.5 flex items-center gap-2 text-lg font-semibold text-[#166534]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#15803d]" />
            Enabled
          </div>
        </div>
      </div>

      {/* Search bar */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#68645b] absolute left-3 top-2.5 pointer-events-none" strokeWidth={1.5} />
          <input
            type="text"
            placeholder="Search stores by name, slug, or client email..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full h-9 rounded-lg border border-[#dcd9cf] bg-[#fdfcf9] pl-9 pr-4 text-xs text-[#1a1917] placeholder:text-[#68645b] focus:outline-none focus:border-[#1a1917] focus:ring-2 focus:ring-[#1a1917]/15"
          />
        </div>
      </div>

      {/* Store list table */}
      <div className="rounded-xl border border-[#e4e2da] bg-[#fdfcf9] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#e4e2da] bg-[#f7f6f2] text-xs font-medium text-[#5c5952]">
              <tr>
                <th className="px-4 py-3">Store name</th>
                <th className="px-4 py-3">API slug</th>
                <th className="px-4 py-3">Client login email</th>
                <th className="px-4 py-3 text-right">Products</th>
                <th className="px-4 py-3 text-right">Master controls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e4e2da]">
              {filteredStores.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-[#5c5952]">
                    No stores found. Click &ldquo;Add client store&rdquo; to provision one.
                  </td>
                </tr>
              ) : (
                filteredStores.map((store) => (
                  <tr key={store.id} className="hover:bg-[#f7f6f2]/70 transition-colors">
                    <td className="px-4 py-3.5 font-medium text-[#1a1917]">
                      {store.name}
                    </td>
                    <td className="px-4 py-3.5">
                      <code className="rounded-md bg-[#efeee8] border border-[#e4e2da] px-2 py-0.5 text-[11px] text-[#1a1917] font-mono">
                        {store.slug}
                      </code>
                    </td>
                    <td className="px-4 py-3.5 text-[#5c5952]">
                      {store.ownerEmail || (
                        <span className="text-xs text-[#68645b]">No email</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums text-[#1a1917]">
                      <span className="inline-flex items-center rounded-md bg-[#efeee8] border border-[#e4e2da] px-2 py-0.5 text-[11px] font-medium">
                        {store.productCount ?? 0} items
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {/* Manage store */}
                        <button
                          type="button"
                          onClick={() => handleManageStore(store.id)}
                          disabled={actionLoadingId === store.id}
                          className="inline-flex items-center gap-1.5 rounded-md border border-[#dcd9cf] bg-[#efeee8] hover:bg-[#e8e6de] text-[#1a1917] px-2.5 py-1 text-[11px] font-medium transition-colors"
                          title="Open and edit products for this client"
                        >
                          <Store className="w-3 h-3 text-[#5c5952]" strokeWidth={1.5} />
                          {actionLoadingId === store.id ? "Opening..." : "Manage products"}
                        </button>

                        {/* Reset password */}
                        {store.ownerId && (
                          <button
                            type="button"
                            onClick={() => {
                              setResetModalStore(store);
                              generateRandomPassword();
                              setResetSuccessMsg(null);
                            }}
                            className="rounded-md border border-[#dcd9cf] bg-[#fdfcf9] p-1.5 text-[#5c5952] hover:text-[#1a1917] hover:bg-[#efeee8] transition-colors"
                            title="Reset client login password"
                            aria-label="Reset client login password"
                          >
                            <KeyRound className="w-3.5 h-3.5" strokeWidth={1.5} />
                          </button>
                        )}

                        {/* Delete store — hidden for default system store */}
                        {store.id !== "00000000-0000-0000-0000-000000000001" ? (
                          <button
                            type="button"
                            onClick={() => setDeleteModalStore(store)}
                            className="inline-flex items-center gap-1 rounded-md border border-[#fecaca] bg-[#fef2f2] hover:bg-[#fee2e2] text-[#991b1b] px-2.5 py-1 text-[11px] font-medium transition-colors"
                            title="Permanently remove this client and store"
                          >
                            <X className="w-3 h-3" strokeWidth={1.5} />
                            Remove
                          </button>
                        ) : (
                          <span className="rounded-md bg-[#efeee8] border border-[#e4e2da] px-2.5 py-1 text-[11px] font-medium text-[#5c5952]">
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

      {/* Create store modal */}
      {isCreateModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#161513]/50 p-4"
          onClick={() => setIsCreateModalOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-xl border border-[#e4e2da] bg-[#fdfcf9] p-6 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#e4e2da] pb-3">
              <h2 className="text-sm font-semibold text-[#1a1917]">Add new client store</h2>
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(false)}
                aria-label="Close modal"
                className="text-[#5c5952] hover:text-[#1a1917] p-1 rounded-md hover:bg-[#efeee8] transition-colors"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            {error && (
              <div className="rounded-lg border border-[#fecaca] bg-[#fef2f2] p-3 text-xs text-[#991b1b]">
                {error}
              </div>
            )}

            <form onSubmit={handleCreate} className="space-y-4 text-xs">
              <div className="space-y-1.5">
                <label className="block font-medium text-[#1a1917]">
                  Store name <span className="text-[#991b1b]">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Al-Rehman Fabrics"
                  value={name}
                  onChange={(e) => handleNameChange(e.target.value)}
                  className="w-full h-9 rounded-lg border border-[#dcd9cf] bg-[#fdfcf9] px-3 text-xs text-[#1a1917] placeholder:text-[#68645b] focus:outline-none focus:border-[#1a1917]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block font-medium text-[#1a1917]">
                  Store slug (API identifier) <span className="text-[#991b1b]">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="al-rehman-fabrics"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, "-"))}
                  className="w-full h-9 rounded-lg border border-[#dcd9cf] bg-[#fdfcf9] px-3 text-xs text-[#1a1917] font-mono placeholder:text-[#68645b] focus:outline-none focus:border-[#1a1917]"
                />
              </div>

              <div className="border-t border-[#e4e2da] pt-3 space-y-3">
                <h3 className="text-xs font-semibold text-[#1a1917]">
                  Client login credentials
                </h3>

                <div className="space-y-1.5">
                  <label className="block font-medium text-[#1a1917]">
                    Client email <span className="text-[#991b1b]">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="client@alrehman.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full h-9 rounded-lg border border-[#dcd9cf] bg-[#fdfcf9] px-3 text-xs text-[#1a1917] placeholder:text-[#68645b] focus:outline-none focus:border-[#1a1917]"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="block font-medium text-[#1a1917]">
                      Password <span className="text-[#991b1b]">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={generateRandomPassword}
                      className="text-xs text-[#1a1917] font-medium hover:underline"
                    >
                      Regenerate
                    </button>
                  </div>
                  <input
                    type="text"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full h-9 rounded-lg border border-[#dcd9cf] bg-[#fdfcf9] px-3 text-xs text-[#1a1917] font-mono focus:outline-none focus:border-[#1a1917]"
                  />
                  <PasswordRulesChecklist password={password} />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#e4e2da]">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="h-8 rounded-lg border border-[#dcd9cf] bg-[#fdfcf9] px-3 text-xs font-medium text-[#1a1917] hover:bg-[#efeee8] transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="h-8 rounded-lg bg-[#1a1917] px-4 text-xs font-medium text-[#fdfcf9] hover:bg-[#2c2a27] disabled:opacity-50 transition-colors"
                >
                  {loading ? "Creating store..." : "Create store & account"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Credentials success modal */}
      {createdCredentials && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#161513]/50 p-4"
          onClick={() => setCreatedCredentials(null)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-[#e4e2da] bg-[#fdfcf9] p-6 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#f0f7f2] border border-[#cfe5d5] text-[#15803d]">
                <Check className="w-5 h-5" strokeWidth={1.5} />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#1a1917]">Client store created</h3>
                <p className="text-xs text-[#5c5952]">Account and isolated store profile are ready.</p>
              </div>
            </div>

            <div className="rounded-lg border border-[#e4e2da] bg-[#f7f6f2] p-4 space-y-2 text-xs font-mono">
              <div>
                <span className="text-[#5c5952]">Store:</span>{" "}
                <span className="font-semibold text-[#1a1917]">{createdCredentials.storeName}</span>
              </div>
              <div>
                <span className="text-[#5c5952]">Login URL:</span>{" "}
                <span className="text-[#1a1917] break-all">
                  {typeof window !== "undefined" ? `${window.location.origin}/login` : "http://localhost:3000/login"}
                </span>
              </div>
              <div>
                <span className="text-[#5c5952]">Email:</span>{" "}
                <span className="text-[#1a1917]">{createdCredentials.email}</span>
              </div>
              <div>
                <span className="text-[#5c5952]">Password:</span>{" "}
                <span className="text-[#1a1917] font-semibold">{createdCredentials.password}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={copyCredentialsToClipboard}
              className="w-full h-9 flex items-center justify-center gap-2 rounded-lg bg-[#1a1917] text-xs font-medium text-[#fdfcf9] hover:bg-[#2c2a27] transition-colors"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#4cc38a]" strokeWidth={1.5} />
                  Copied to clipboard
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" strokeWidth={1.5} />
                  Copy credentials for WhatsApp / Email
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setCreatedCredentials(null)}
              className="w-full h-8 rounded-lg border border-[#dcd9cf] bg-[#fdfcf9] text-xs font-medium text-[#5c5952] hover:bg-[#efeee8] hover:text-[#1a1917] transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* Delete confirmation modal */}
      {deleteModalStore && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#161513]/50 p-4"
          onClick={() => setDeleteModalStore(null)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-[#e4e2da] bg-[#fdfcf9] p-6 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 text-[#991b1b] font-semibold text-sm">
              <AlertTriangle className="w-4 h-4 shrink-0" strokeWidth={1.5} />
              <span>Delete client store: &ldquo;{deleteModalStore.name}&rdquo;?</span>
            </div>
            <p className="text-xs text-[#5c5952] leading-relaxed">
              This action permanently deletes:
              <br />• All products, stock, and categories for this store.
              <br />• All uploaded images from Supabase storage.
              <br />• The client login account ({deleteModalStore.ownerEmail || "linked email"}).
            </p>
            {error && (
              <div className="rounded-lg border border-[#fecaca] bg-[#fef2f2] p-2.5 text-xs text-[#991b1b]">
                {error}
              </div>
            )}
            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#e4e2da]">
              <button
                type="button"
                onClick={() => setDeleteModalStore(null)}
                className="h-8 rounded-lg border border-[#dcd9cf] bg-[#fdfcf9] px-3 text-xs font-medium text-[#1a1917] hover:bg-[#efeee8] transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={handleDeleteStore}
                className="h-8 rounded-lg bg-[#991b1b] text-[#fdfcf9] hover:bg-[#7f1d1d] px-4 text-xs font-medium disabled:opacity-50 transition-colors"
              >
                {loading ? "Deleting..." : "Permanently delete"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reset password modal */}
      {resetModalStore && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#161513]/50 p-4"
          onClick={() => setResetModalStore(null)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-[#e4e2da] bg-[#fdfcf9] p-6 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <h3 className="font-semibold text-sm text-[#1a1917]">
                Reset password for {resetModalStore.name}
              </h3>
              <p className="text-xs text-[#5c5952] mt-0.5">
                Client: <code className="font-mono text-[#1a1917]">{resetModalStore.ownerEmail}</code>
              </p>
            </div>

            {resetSuccessMsg ? (
              <div className="space-y-3">
                <div className="rounded-lg border border-[#cfe5d5] bg-[#f0f7f2] p-3 text-xs text-[#166534] font-mono">
                  {resetSuccessMsg}
                </div>
                <button
                  type="button"
                  onClick={() => setResetModalStore(null)}
                  className="w-full h-8 rounded-lg bg-[#1a1917] text-xs font-medium text-[#fdfcf9] hover:bg-[#2c2a27] transition-colors"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleResetPassword} className="space-y-3 text-xs">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="font-medium text-[#1a1917]">New password</label>
                    <button
                      type="button"
                      onClick={generateRandomPassword}
                      className="text-xs font-medium text-[#1a1917] hover:underline"
                    >
                      Regenerate
                    </button>
                  </div>
                  <input
                    type="text"
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full h-9 rounded-lg border border-[#dcd9cf] bg-[#fdfcf9] px-3 text-xs text-[#1a1917] font-mono focus:outline-none focus:border-[#1a1917]"
                  />
                  <PasswordRulesChecklist password={newPassword} />
                </div>
                <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#e4e2da]">
                  <button
                    type="button"
                    onClick={() => setResetModalStore(null)}
                    className="h-8 rounded-lg border border-[#dcd9cf] bg-[#fdfcf9] px-3 text-xs font-medium text-[#1a1917] hover:bg-[#efeee8] transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={loading}
                    className="h-8 rounded-lg bg-[#1a1917] text-[#fdfcf9] hover:bg-[#2c2a27] px-4 text-xs font-medium disabled:opacity-50 transition-colors"
                  >
                    {loading ? "Updating..." : "Update password"}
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
