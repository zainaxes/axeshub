import type { ZedCommand } from "../types";
import { saveStorePolicy } from "@/app/dashboard/settings/privacy-policy-actions";
import type { PolicyType } from "@/lib/settings/privacy-policy-types";

export const policiesListCommand: ZedCommand = {
  id: "policies.list",
  name: "View Store Legal Policies",
  description: "View published and draft policies (Refund policy, Privacy policy, Terms of Service, Shipping).",
  category: "settings",
  aliases: ["show policies", "list policies", "legal policies", "refund policy", "privacy policy"],
  requiredPermissions: ["settings.view"],
  parameters: [],
  riskLevel: "low",
  handler: async (ctx) => {
    const { data: policies } = await ctx.client
      .from("store_policies")
      .select("id, policy_type, title, status, updated_at")
      .eq("store_id", ctx.storeId);

    if (!policies || policies.length === 0) {
      return {
        success: true,
        data: [],
        message: "No store legal policies currently created. Default policies apply.",
      };
    }

    const lines = policies.map(
      (p) =>
        `• **${p.title}** (${p.policy_type.replace(/_/g, " ")}) — Status: **${p.status.toUpperCase()}**`
    );

    return {
      success: true,
      data: policies,
      message: `📜 **Store Policies:**\n${lines.join("\n")}`,
    };
  },
};

export const policyPublishCommand: ZedCommand = {
  id: "policies.publish",
  name: "Publish Store Policy",
  description: "Publish a legal policy to the public storefront and checkout pages.",
  category: "settings",
  aliases: [
    "publish policy",
    "publish refund policy",
    "publish privacy policy",
    "publish terms",
  ],
  requiredPermissions: ["settings.manage_receipt_settings"],
  parameters: [
    {
      name: "policyType",
      type: "enum",
      description: "refund_policy, privacy_policy, terms_of_service, shipping_policy",
      required: true,
      enumValues: [
        "refund_policy",
        "privacy_policy",
        "terms_of_service",
        "shipping_policy",
      ],
    },
  ],
  riskLevel: "high",
  requiresConfirmation: true,
  getConfirmationPrompt: (params) =>
    `Are you sure you want to publish the ${params.policyType.replace(/_/g, " ")} live to your store? This binds legal terms on public storefront and checkout.`,
  handler: async (ctx, params) => {
    const policyType = params.policyType as PolicyType;

    const { data: existing } = await ctx.client
      .from("store_policies")
      .select("*")
      .eq("store_id", ctx.storeId)
      .eq("policy_type", policyType)
      .maybeSingle();

    if (!existing) {
      return { success: false, message: `No draft exists for policy type "${policyType}". Please draft it first in Settings > Policies.` };
    }

    const res = await saveStorePolicy({
      policy_type: policyType,
      title: existing.title || "Store Policy",
      content: existing.content || "",
      status: "published",
      is_automated: existing.is_automated ?? true,
      show_in_footer: existing.show_in_footer ?? true,
      show_at_checkout: existing.show_at_checkout ?? true,
    });

    if (!res.success) {
      return { success: false, message: `Failed to publish policy: ${res.error}` };
    }

    return {
      success: true,
      affectedEntity: { type: "policy", id: existing.id, name: existing.title },
      message: `Legal policy **${existing.title}** has been successfully **PUBLISHED** to your storefront and checkout!`,
    };
  },
};
