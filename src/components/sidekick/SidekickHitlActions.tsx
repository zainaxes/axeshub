"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { useCopilotAction } from "@copilotkit/react-core";
import { HitlConfirmCard } from "./HitlConfirmCard";

async function executeSidekickMutation(payload: Record<string, unknown>) {
  const res = await fetch("/api/sidekick/execute", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.error || "Operation failed");
  }
  return data;
}

export function SidekickHitlActions() {
  const router = useRouter();

  useCopilotAction({
    name: "refreshDashboardView",
    description:
      "Refresh the active Next.js dashboard view after any data mutation so the UI reflects the latest database state.",
    parameters: [],
    handler: async () => {
      router.refresh();
      return { refreshed: true };
    },
  });

  useCopilotAction({
    name: "requestToolApproval",
    description:
      "Request explicit Allow/Deny user approval before executing a policy-gated backend tool (required in Default mode or for critical operations).",
    parameters: [
      { name: "toolName", type: "string", description: "Exact backend tool name", required: true },
      { name: "resourceSummary", type: "string", description: "Human-readable description of the operation and target resource", required: true },
      { name: "argumentsJson", type: "string", description: "JSON-encoded arguments object for the tool", required: true },
    ],
    renderAndWaitForResponse: ({ args, status, respond }) => (
      <HitlConfirmCard
        title={`Approve ${args.toolName || "operation"}`}
        description={String(args.resourceSummary || "Allow the assistant to execute this operation?")}
        details={[{ label: "Tool", value: String(args.toolName || "") }]}
        confirmLabel="Allow"
        destructive={false}
        status={status}
        onCancel={() =>
          respond?.({
            approved: false,
            denied: true,
            message: `User denied "${args.toolName}".`,
          })
        }
        onConfirm={async () => {
          let parsedArgs: Record<string, unknown> = {};
          try {
            parsedArgs = args.argumentsJson ? JSON.parse(String(args.argumentsJson)) : {};
          } catch {
            parsedArgs = {};
          }
          const res = await fetch("/api/sidekick/approve-tool", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              toolName: args.toolName,
              args: parsedArgs,
            }),
          });
          const data = await res.json();
          if (!res.ok || !data.success) {
            throw new Error(data.error || "Approved tool execution failed");
          }
          router.refresh();
          respond?.({ approved: true, result: data.result });
        }}
      />
    ),
  });

  useCopilotAction({
    name: "confirmDeleteProduct",
    description:
      "Request user confirmation before permanently deleting a single product.",
    parameters: [
      { name: "productId", type: "string", description: "Exact product UUID", required: true },
      { name: "productName", type: "string", description: "Human-readable product name", required: true },
    ],
    renderAndWaitForResponse: ({ args, status, respond }) => (
      <HitlConfirmCard
        title="Delete Product"
        description={`Permanently delete "${args.productName}"? This cannot be undone.`}
        details={[{ label: "Product ID", value: String(args.productId || "") }]}
        confirmLabel="Delete Product"
        destructive
        status={status}
        onCancel={() => respond?.({ confirmed: false, message: "Cancelled by user." })}
        onConfirm={async () => {
          const result = await executeSidekickMutation({
            action: "deleteProduct",
            productId: args.productId,
          });
          router.refresh();
          respond?.({ confirmed: true, result });
        }}
      />
    ),
  });

  useCopilotAction({
    name: "confirmBulkDeleteProducts",
    description:
      "Request user confirmation before permanently deleting multiple products.",
    parameters: [
      { name: "productIds", type: "string[]", description: "Array of product UUIDs", required: true },
      { name: "summary", type: "string", description: "Summary of products to delete", required: true },
    ],
    renderAndWaitForResponse: ({ args, status, respond }) => {
      const ids = Array.isArray(args.productIds) ? args.productIds : [];
      return (
        <HitlConfirmCard
          title={`Bulk Delete ${ids.length} Products`}
          description={String(args.summary || `Delete ${ids.length} selected products?`)}
          details={[{ label: "Count", value: `${ids.length} products` }]}
          confirmLabel={`Delete ${ids.length} Products`}
          destructive
          status={status}
          onCancel={() => respond?.({ confirmed: false, message: "Cancelled by user." })}
          onConfirm={async () => {
            const result = await executeSidekickMutation({
              action: "bulkDeleteProducts",
              productIds: ids,
            });
            router.refresh();
            respond?.({ confirmed: true, result });
          }}
        />
      );
    },
  });

  useCopilotAction({
    name: "confirmBulkUpdateProductStatus",
    description:
      "Request user confirmation before updating the status (published or draft) of multiple products.",
    parameters: [
      { name: "productIds", type: "string[]", description: "Array of product UUIDs", required: true },
      { name: "newStatus", type: "string", description: "Target status: published or draft", required: true },
      { name: "summary", type: "string", description: "Summary of products being updated", required: true },
    ],
    renderAndWaitForResponse: ({ args, status, respond }) => {
      const ids = Array.isArray(args.productIds) ? args.productIds : [];
      return (
        <HitlConfirmCard
          title={`Bulk Status Update (${ids.length} products)`}
          description={String(args.summary || `Set ${ids.length} products to ${args.newStatus}?`)}
          details={[
            { label: "Target Status", value: String(args.newStatus || "") },
            { label: "Products Affected", value: String(ids.length) },
          ]}
          confirmLabel="Apply Status Update"
          destructive={false}
          status={status}
          onCancel={() => respond?.({ confirmed: false, message: "Cancelled by user." })}
          onConfirm={async () => {
            const result = await executeSidekickMutation({
              action: "bulkUpdateProductStatus",
              productIds: ids,
              status: args.newStatus,
            });
            router.refresh();
            respond?.({ confirmed: true, result });
          }}
        />
      );
    },
  });

  useCopilotAction({
    name: "confirmBulkUpdateProductPrice",
    description:
      "Request user confirmation before applying bulk price updates across multiple products.",
    parameters: [
      {
        name: "updates",
        type: "object[]",
        description: "List of { productId, productName, oldPrice, newPrice }",
        required: true,
      },
      { name: "summary", type: "string", description: "Description of the price change", required: true },
    ],
    renderAndWaitForResponse: ({ args, status, respond }) => {
      const updates = Array.isArray(args.updates) ? args.updates : [];
      return (
        <HitlConfirmCard
          title={`Bulk Price Update (${updates.length} products)`}
          description={String(args.summary || "Apply bulk price changes?")}
          details={updates.slice(0, 5).map((u: Record<string, unknown>) => ({
            label: String(u.productName || u.productId || "Product"),
            value: `${u.oldPrice ?? "?"} -> ${u.newPrice ?? "?"}`,
          }))}
          confirmLabel="Update Prices"
          destructive={false}
          status={status}
          onCancel={() => respond?.({ confirmed: false, message: "Cancelled by user." })}
          onConfirm={async () => {
            const result = await executeSidekickMutation({
              action: "bulkUpdateProductPrice",
              updates: updates.map((u: Record<string, unknown>) => ({
                productId: u.productId,
                newPrice: Number(u.newPrice),
              })),
            });
            router.refresh();
            respond?.({ confirmed: true, result });
          }}
        />
      );
    },
  });

  useCopilotAction({
    name: "confirmCancelAndRefundOrder",
    description:
      "Request user confirmation before cancelling and/or refunding an order (and optionally restocking inventory).",
    parameters: [
      { name: "orderId", type: "string", description: "Exact order UUID", required: true },
      { name: "orderCode", type: "string", description: "Order code e.g. #1042", required: true },
      { name: "restock", type: "boolean", description: "Whether to restock order items", required: true },
      { name: "reason", type: "string", description: "Reason for cancellation/refund", required: false },
    ],
    renderAndWaitForResponse: ({ args, status, respond }) => (
      <HitlConfirmCard
        title={`Cancel & Refund Order ${args.orderCode || ""}`}
        description={
          args.reason
            ? `Reason: ${args.reason}. This will cancel the order${args.restock ? " and restock inventory" : ""}.`
            : `Cancel order ${args.orderCode || ""}${args.restock ? " and restock inventory" : ""}?`
        }
        details={[
          { label: "Order ID", value: String(args.orderId || "") },
          { label: "Restock Items", value: args.restock ? "Yes" : "No" },
        ]}
        confirmLabel="Cancel & Refund"
        destructive
        status={status}
        onCancel={() => respond?.({ confirmed: false, message: "Cancelled by user." })}
        onConfirm={async () => {
          const result = await executeSidekickMutation({
            action: "cancelAndRefundOrder",
            orderId: args.orderId,
            restock: Boolean(args.restock),
          });
          router.refresh();
          respond?.({ confirmed: true, result });
        }}
      />
    ),
  });

  useCopilotAction({
    name: "confirmDeleteDiscount",
    description: "Request user confirmation before deleting a discount.",
    parameters: [
      { name: "discountId", type: "string", description: "Discount UUID", required: true },
      { name: "title", type: "string", description: "Discount title or code", required: true },
    ],
    renderAndWaitForResponse: ({ args, status, respond }) => (
      <HitlConfirmCard
        title="Delete Discount"
        description={`Permanently delete discount "${args.title}"?`}
        details={[{ label: "Discount ID", value: String(args.discountId || "") }]}
        confirmLabel="Delete Discount"
        destructive
        status={status}
        onCancel={() => respond?.({ confirmed: false, message: "Cancelled by user." })}
        onConfirm={async () => {
          const result = await executeSidekickMutation({
            action: "deleteDiscount",
            discountId: args.discountId,
          });
          router.refresh();
          respond?.({ confirmed: true, result });
        }}
      />
    ),
  });

  useCopilotAction({
    name: "confirmDeleteCoupon",
    description: "Request user confirmation before deleting a coupon.",
    parameters: [
      { name: "couponId", type: "string", description: "Coupon UUID", required: true },
      { name: "code", type: "string", description: "Coupon code", required: true },
    ],
    renderAndWaitForResponse: ({ args, status, respond }) => (
      <HitlConfirmCard
        title="Delete Coupon"
        description={`Permanently delete coupon "${args.code}"?`}
        details={[{ label: "Coupon ID", value: String(args.couponId || "") }]}
        confirmLabel="Delete Coupon"
        destructive
        status={status}
        onCancel={() => respond?.({ confirmed: false, message: "Cancelled by user." })}
        onConfirm={async () => {
          const result = await executeSidekickMutation({
            action: "deleteCoupon",
            couponId: args.couponId,
          });
          router.refresh();
          respond?.({ confirmed: true, result });
        }}
      />
    ),
  });

  useCopilotAction({
    name: "confirmDeleteCategory",
    description: "Request user confirmation before deleting a category.",
    parameters: [
      { name: "categoryId", type: "string", description: "Category UUID", required: true },
      { name: "name", type: "string", description: "Category name", required: true },
    ],
    renderAndWaitForResponse: ({ args, status, respond }) => (
      <HitlConfirmCard
        title="Delete Category"
        description={`Delete category "${args.name}"?`}
        details={[{ label: "Category ID", value: String(args.categoryId || "") }]}
        confirmLabel="Delete Category"
        destructive
        status={status}
        onCancel={() => respond?.({ confirmed: false, message: "Cancelled by user." })}
        onConfirm={async () => {
          const result = await executeSidekickMutation({
            action: "deleteCategory",
            categoryId: args.categoryId,
          });
          router.refresh();
          respond?.({ confirmed: true, result });
        }}
      />
    ),
  });

  return null;
}
