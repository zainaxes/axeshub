import type { ZedCommand } from "../types";

export const automationsListCommand: ZedCommand = {
  id: "automations.list",
  name: "List Marketing Automation Rules",
  description: "View active recovery workflows (abandoned checkout, order shipped, delivery alert).",
  category: "settings",
  aliases: [
    "show automations",
    "list automations",
    "automation rules",
    "marketing automations",
    "abandoned cart automations",
  ],
  requiredPermissions: [],
  parameters: [],
  riskLevel: "low",
  handler: async (ctx) => {
    const { data: rules, error } = await ctx.client
      .from("automation_rules")
      .select("id, trigger_event, channel, delay_minutes, is_active, template_subject")
      .eq("store_id", ctx.storeId)
      .order("created_at", { ascending: true });

    if (error) {
      return { success: false, message: `Failed to query automations: ${error.message}`, error: error.message };
    }

    if (!rules || rules.length === 0) {
      return {
        success: true,
        data: [],
        message: "No custom automation workflows configured. Default store transactional events are active.",
      };
    }

    const lines = rules.map((r: any) => {
      const statusIcon = r.is_active ? "🟢 Active" : "⚪ Paused";
      const eventName = r.trigger_event.replace(/_/g, " ").toUpperCase();
      return `• **${eventName}** via **${r.channel.replace(/_/g, " ")}** (Delay: ${r.delay_minutes}m) — ${statusIcon}`;
    });

    return {
      success: true,
      data: rules,
      message: `⚡ **Marketing Automation Workflows (${rules.length}):**\n${lines.join("\n")}`,
    };
  },
};

export const automationsToggleCommand: ZedCommand = {
  id: "automations.toggle",
  name: "Toggle Automation Rule",
  description: "Enable or pause an automated recovery or notification workflow.",
  category: "settings",
  aliases: [
    "enable automation",
    "disable automation",
    "pause automation",
    "toggle automation",
  ],
  requiredPermissions: ["settings.manage_receipt_settings"],
  parameters: [
    {
      name: "triggerEvent",
      type: "enum",
      description: "abandoned_checkout, order_created, order_shipped, order_delivered",
      required: true,
      enumValues: [
        "abandoned_checkout",
        "order_created",
        "order_shipped",
        "order_delivered",
        "customer_registered",
      ],
    },
    {
      name: "active",
      type: "boolean",
      description: "true to enable, false to pause",
      required: true,
    },
  ],
  riskLevel: "medium",
  handler: async (ctx, params) => {
    const event = String(params.triggerEvent || "").toLowerCase();
    const active = Boolean(params.active);

    const { data: rule, error: findError } = await ctx.client
      .from("automation_rules")
      .select("id, trigger_event, is_active")
      .eq("store_id", ctx.storeId)
      .eq("trigger_event", event)
      .maybeSingle();

    if (findError) {
      return { success: false, message: `Failed to lookup automation: ${findError.message}`, error: findError.message };
    }

    if (!rule) {
      return {
        success: false,
        message: `No automation rule found for event "${event}".`,
      };
    }

    const { error: updateError } = await ctx.client
      .from("automation_rules")
      .update({ is_active: active, updated_at: new Date().toISOString() })
      .eq("id", rule.id)
      .eq("store_id", ctx.storeId);

    if (updateError) {
      return { success: false, message: `Failed to update automation: ${updateError.message}`, error: updateError.message };
    }

    const readable = event.replace(/_/g, " ").toUpperCase();
    return {
      success: true,
      data: { id: rule.id, event, active },
      message: `Automation workflow for **${readable}** is now **${active ? "ACTIVATED 🟢" : "PAUSED ⚪"}**.`,
    };
  },
};
