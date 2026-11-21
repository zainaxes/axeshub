import { zedRegistry } from "@/lib/zed/registry";
import type { ZedCommand } from "@/lib/zed/types";
import { EXTENDED_AXES_COMMANDS } from "./tools-extended";
import type { AxesAgentRole } from "./types";

export function getAllAxesAgentCommands(role?: AxesAgentRole): ZedCommand[] {
  const existing = zedRegistry.getAllCommands();
  const byId = new Map<string, ZedCommand>();
  for (const cmd of existing) {
    byId.set(cmd.id, cmd);
  }
  for (const ext of EXTENDED_AXES_COMMANDS) {
    byId.set(ext.id, ext);
  }
  const all = Array.from(byId.values());

  if (role === "dashboard") {
    // Strictly forbid builder & storefront commands on the Dashboard Agent
    return all.filter((c) => !c.id.startsWith("builder.") && !c.id.startsWith("storefront."));
  }
  if (role === "builder") {
    // Builder agent focuses on builder, storefront, product/catalog lookups and overview
    return all.filter(
      (c) =>
        c.id.startsWith("builder.") ||
        c.id.startsWith("storefront.") ||
        c.id.startsWith("products.") ||
        c.id.startsWith("categories.") ||
        c.id === "store.overview_snapshot" ||
        c.id === "system.execute_batch_plan"
    );
  }
  return all;
}

export function getAxesAgentCommandByToolName(toolName: string, role?: AxesAgentRole): ZedCommand | undefined {
  const all = getAllAxesAgentCommands(role);
  return all.find(
    (c) => c.id === toolName || c.id.replace(/\./g, "_") === toolName
  );
}

export function toFunctionToolSchemas(commands: ZedCommand[]) {
  return commands.map((cmd) => {
    const properties: Record<string, any> = {};
    const required: string[] = [];

    for (const p of cmd.parameters) {
      let jsonType = "string";
      if (p.type === "number") jsonType = "number";
      else if (p.type === "boolean") jsonType = "boolean";

      properties[p.name] = {
        type: jsonType,
        description: p.description,
        ...(p.enumValues && p.enumValues.length > 0 ? { enum: p.enumValues } : {}),
      };

      if (p.required) {
        required.push(p.name);
      }
    }

    return {
      commandId: cmd.id,
      fnName: cmd.id.replace(/\./g, "_"),
      description: cmd.description,
      parameters: {
        type: "object",
        properties,
        required,
      },
    };
  });
}
