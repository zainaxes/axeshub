import { zedParser } from "./parser";
import { zedRegistry } from "./registry";
import { zedProviderManager } from "./provider/adapter";
import { checkCommandPermissions } from "./permissions";
import { evaluateRisk } from "./risk";
import { acquireIdempotencyLock, releaseIdempotencyLock } from "./idempotency";
import { logZedMutation } from "./audit";
import {
  clearPendingInteraction,
  getOrCreateConversation,
  saveConversationState,
} from "./conversation";
import type {
  ZedExecutionContext,
  ZedPipelineResponse,
} from "./types";

export interface PipelineExecutionOptions {
  input: string;
  ctx: ZedExecutionContext;
  confirmationId?: string;
  confirmed?: boolean;
  choiceIndex?: number;
}

export class ZedExecutionPipeline {
  /**
   * Main entry point to process a natural language query or follow-up through the Zed pipeline.
   */
  public async execute(options: PipelineExecutionOptions): Promise<ZedPipelineResponse> {
    const { input, ctx, confirmationId, confirmed, choiceIndex } = options;
    const conversation = getOrCreateConversation(
      ctx.conversationId,
      ctx.storeId,
      ctx.userId
    );

    // Record user turn
    conversation.turns.push({
      role: "user",
      text: input,
      timestamp: Date.now(),
    });

    // 1. Handle Pending Confirmation Check (e.g., user says "yes", "confirm", or submits confirmationId)
    if (
      conversation.pendingConfirmation &&
      (confirmed || /^(?:yes|confirm|proceed|ok|sure|continue|do it)$/i.test(input.trim()) ||
        confirmationId === conversation.pendingConfirmation.confirmationId)
    ) {
      const conf = conversation.pendingConfirmation;
      const cmd = zedRegistry.getCommand(conf.commandId);

      if (!cmd) {
        clearPendingInteraction(ctx.conversationId);
        return {
          status: "error",
          message: "The confirmed command is no longer registered.",
        };
      }

      // Clear confirmation state
      clearPendingInteraction(ctx.conversationId);

      // Execute confirmed command
      return this.executeCommandDirectly(cmd, conf.parameters, ctx, conf.confirmationId);
    }

    // 2. Handle Pending Ambiguity Choice (e.g. user selects "1" or "2")
    if (conversation.pendingAmbiguity && choiceIndex !== undefined) {
      const { ambiguous, originalCommandId, originalParams, targetSlotKey } = conversation.pendingAmbiguity;
      const chosen = ambiguous.matches[choiceIndex - 1] || ambiguous.matches[choiceIndex];

      if (chosen) {
        const cmd = zedRegistry.getCommand(originalCommandId);
        if (cmd) {
          clearPendingInteraction(ctx.conversationId);
          const updatedParams = { ...originalParams, [targetSlotKey]: chosen.id };
          return this.executeCommandDirectly(cmd, updatedParams, ctx);
        }
      }
    }

    // 3. Handle Pending Clarification (filling missing slot)
    if (conversation.pendingClarification) {
      const pending = conversation.pendingClarification;
      const cmd = zedRegistry.getCommand(pending.commandId);
      if (cmd && pending.missingParameters.length > 0) {
        const targetSlot = pending.missingParameters[0];
        const updatedParams = { ...pending.partialParameters, [targetSlot.name]: input.trim() };
        clearPendingInteraction(ctx.conversationId);
        return this.executeCommandDirectly(cmd, updatedParams, ctx);
      }
    }

    // 4. Compound / Chained Command Check (e.g. "Fulfill order ZH-1001 and mark paid")
    if (
      !conversation.pendingConfirmation &&
      !conversation.pendingClarification &&
      !conversation.pendingAmbiguity &&
      /\s+(?:and\s+then|then|\band\b)\s+/i.test(input)
    ) {
      const parts = input.split(/\s+(?:and\s+then|then|\band\b)\s+/i).map((s) => s.trim()).filter(Boolean);
      if (parts.length === 2) {
        const p1 = zedParser.parse(parts[0]);
        let p2 = zedParser.parse(parts[1]);

        if (p1.status === "matched" && p1.command) {
          // If second command is missing identifier that first command has, inherit it
          if (p2.status === "clarification_needed" && p1.parameters?.identifier) {
            const recheck = zedParser.parse(`${parts[1]} ${p1.parameters.identifier}`);
            if (recheck.status === "matched" && recheck.command) {
              p2 = recheck;
            }
          }

          if (p2.status === "matched" && p2.command) {
            return this.executeCompoundCommands(
              [
                { command: p1.command, parameters: p1.parameters },
                { command: p2.command, parameters: p2.parameters },
              ],
              ctx
            );
          }
        }
      }
    }

    // 5. Intent Resolution (Provider Adapter: Mode A Local or Mode B BYOK)
    const adapter = await zedProviderManager.getAdapter(ctx.storeId, ctx.client);
    const providerRes = await adapter.parseIntent(input, zedRegistry.getAllCommands(), ctx);

    // If external AI provided a direct text answer (conversational, advisory, or analytical response)
    if (providerRes.directAnswer) {
      return {
        status: "executed",
        message: providerRes.directAnswer,
      };
    }

    const parseResult = providerRes.parseResult || zedParser.parse(input);

    if (parseResult.status === "unrecognized" || !parseResult.command) {
      return {
        status: "unrecognized",
        message:
          "I didn't recognize that specific operation. Try a command from the sidebar like 'Check low stock', 'Show unpaid orders', or 'Today's revenue', or connect an AI API key in Agent Settings for full conversational AI.",
        suggestions: parseResult.suggestions,
      };
    }

    // 5. Clarification Needed Gate
    if (parseResult.status === "clarification_needed" && parseResult.clarification) {
      conversation.pendingClarification = parseResult.clarification;
      saveConversationState(conversation);

      const firstMissing = parseResult.clarification.missingParameters[0];
      return {
        status: "needs_clarification",
        commandId: parseResult.command.id,
        message: firstMissing.prompt,
        clarification: parseResult.clarification,
      };
    }

    const command = parseResult.command;
    const params = parseResult.parameters || {};

    // 6. Permission Verification Gate (Section 31)
    const permResult = await checkCommandPermissions(command, ctx);
    if (!permResult.authorized) {
      return {
        status: "permission_denied",
        commandId: command.id,
        message: permResult.error || "Permission denied for this operation.",
      };
    }

    // 7. Risk Classification & Confirmation Gate (Section 32, 33)
    const riskResult = evaluateRisk(command, params, ctx);
    if (riskResult.requiresConfirmation && riskResult.confirmationRequest) {
      conversation.pendingConfirmation = riskResult.confirmationRequest;
      saveConversationState(conversation);

      return {
        status: "needs_confirmation",
        commandId: command.id,
        message: riskResult.confirmationRequest.prompt,
        confirmation: riskResult.confirmationRequest,
      };
    }

    // 8. Direct Command Execution
    return this.executeCommandDirectly(command, params, ctx);
  }

  /**
   * Executes a validated command with idempotency, error safety, and audit logging.
   */
  private async executeCommandDirectly(
    command: any,
    params: Record<string, any>,
    ctx: ZedExecutionContext,
    confirmationId?: string
  ): Promise<ZedPipelineResponse> {
    const idempotencyKey =
      ctx.idempotencyKey ||
      `zed_${command.id}_${ctx.storeId}_${JSON.stringify(params)}_${Math.floor(Date.now() / 1000)}`;

    // Idempotency lock
    const idemp = await acquireIdempotencyLock(
      ctx.client,
      ctx.storeId,
      idempotencyKey,
      command.id
    );

    if (idemp.isDuplicate && idemp.cachedResult) {
      return {
        status: idemp.cachedResult.success ? "executed" : "error",
        commandId: command.id,
        message: `(Cached) ${idemp.cachedResult.message}`,
        data: idemp.cachedResult.data,
      };
    }

    try {
      // Execute backend handler
      const toolResult = await command.handler(ctx, params);

      // Release idempotency lock
      await releaseIdempotencyLock(ctx.client, ctx.storeId, idempotencyKey, toolResult);

      // Persist Audit Record
      await logZedMutation({
        command,
        ctx,
        params,
        result: toolResult,
        riskLevel: command.riskLevel,
        confirmationId,
      });

      return {
        status: toolResult.success ? "executed" : "error",
        commandId: command.id,
        message: toolResult.message,
        data: toolResult.data,
      };
    } catch (err: any) {
      const failResult = {
        success: false,
        message: `Command execution failed: ${err.message || "Internal server error"}`,
        error: err.message,
      };

      await releaseIdempotencyLock(ctx.client, ctx.storeId, idempotencyKey, failResult);

      return {
        status: "error",
        commandId: command.id,
        message: failResult.message,
      };
    }
  }

  /**
   * Executes multiple sequential validated commands with risk and permission checks.
   */
  private async executeCompoundCommands(
    parsedList: { command: any; parameters?: Record<string, any> }[],
    ctx: ZedExecutionContext
  ): Promise<ZedPipelineResponse> {
    // 1. Permission checks for all commands
    for (const item of parsedList) {
      const permResult = await checkCommandPermissions(item.command, ctx);
      if (!permResult.authorized) {
        return {
          status: "permission_denied",
          commandId: item.command.id,
          message: permResult.error || `Permission denied for ${item.command.name}.`,
        };
      }
    }

    // 2. Risk check - if any command requires confirmation, generate combined confirmation
    for (const item of parsedList) {
      const riskResult = evaluateRisk(item.command, item.parameters || {}, ctx);
      if (riskResult.requiresConfirmation && riskResult.confirmationRequest) {
        return {
          status: "needs_confirmation",
          commandId: item.command.id,
          message: `Multi-step action requires confirmation: ${riskResult.confirmationRequest.prompt}`,
          confirmation: riskResult.confirmationRequest,
        };
      }
    }

    // 3. Sequential execution
    const results: string[] = [];
    for (let i = 0; i < parsedList.length; i++) {
      const item = parsedList[i];
      const res = await this.executeCommandDirectly(item.command, item.parameters || {}, ctx);
      if (res.status === "error") {
        return {
          status: "error",
          commandId: item.command.id,
          message: `⚠️ Multi-step operation stopped at step ${i + 1} (${item.command.name}): ${res.message}`,
        };
      }
      results.push(`${i + 1}. ${res.message}`);
    }

    return {
      status: "executed",
      message: `🔗 **Multi-step Execution Completed:**\n${results.join("\n")}`,
    };
  }
}

export const zedPipeline = new ZedExecutionPipeline();
