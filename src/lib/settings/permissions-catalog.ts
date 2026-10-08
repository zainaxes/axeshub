import { PermissionGroup } from "./types";

/**
 * EXACT SHOPIFY PERMISSIONS HIERARCHY
 * Extracted verbatim from mobile admin screenshots (C4 & Section 2 evidence).
 * Exact counts:
 * - Checkout: 5 visible children
 * - Discounts: 2 visible children
 * - Orders: 12 visible children
 * - Customers: 9 visible children
 * - Inventory: 1 visible child
 * - Apps: 2 visible children
 * - Analytics: 1 visible child
 * - Register: 7 visible children
 * - Settings: 7 visible children (strict rule: do not invent unseen children)
 */
export const PERMISSION_GROUPS: PermissionGroup[] = [
  {
    id: "checkout",
    name: "Checkout",
    permissions: [
      {
        key: "checkout.custom_sales",
        label: "Add custom sales",
        description: "Apply custom line items and price overrides at checkout.",
        requiresManagerApprovalSupported: true,
      },
      {
        key: "checkout.shipping_delivery_orders",
        label: "Create shipping and delivery orders",
        description: "Accept delivery addresses and create dispatched orders.",
        requiresManagerApprovalSupported: false,
      },
      {
        key: "checkout.saved_carts",
        label: "Manage saved carts",
        description: "Save, retrieve, and discard customer shopping carts.",
        requiresManagerApprovalSupported: false,
      },
      {
        key: "checkout.taxes",
        label: "Edit taxes",
        description: "Exempt or modify tax calculations for line items.",
        requiresManagerApprovalSupported: true,
      },
      {
        key: "checkout.offline_payments",
        label: "Accept offline credit and debit payments",
        description: "Process payments when internet connection is interrupted.",
        requiresManagerApprovalSupported: true,
      },
    ],
  },
  {
    id: "discounts",
    name: "Discounts",
    permissions: [
      {
        key: "discounts.custom",
        label: "Apply custom discounts",
        description: "Apply ad-hoc percentage or fixed monetary discounts at checkout.",
        requiresManagerApprovalSupported: true,
      },
      {
        key: "discounts.codes",
        label: "Apply discount codes",
        description: "Enter and validate promotional store coupon codes.",
        requiresManagerApprovalSupported: false,
      },
    ],
  },
  {
    id: "orders",
    name: "Orders",
    permissions: [
      {
        key: "orders.manage_all_locations",
        label: "Manage orders at all locations",
        description: "View and edit orders across all physical and online stores.",
        requiresManagerApprovalSupported: false,
      },
      {
        key: "orders.sales_attribution",
        label: "Manage sales attribution for orders",
        description: "Assign staff credit or sales commission attribution to an order.",
        requiresManagerApprovalSupported: false,
      },
      {
        key: "orders.return_exchange",
        label: "Return and exchange orders",
        description: "Initiate product returns and replacement item exchanges.",
        requiresManagerApprovalSupported: true,
      },
      {
        key: "orders.return_ineligible",
        label: "Return ineligible items",
        description: "Override policy restrictions to accept returns on non-returnable items.",
        requiresManagerApprovalSupported: true,
      },
      {
        key: "orders.unverified_returns",
        label: "Create unverified returns",
        description: "Accept item returns without an original order receipt or invoice.",
        requiresManagerApprovalSupported: true,
      },
      {
        key: "orders.complete_returns",
        label: "Complete in-progress returns",
        description: "Finalize refund payments and close open return cases.",
        requiresManagerApprovalSupported: true,
      },
      {
        key: "orders.restock",
        label: "Manage item restock",
        description: "Return returned items back to live available inventory.",
        requiresManagerApprovalSupported: false,
      },
      {
        key: "orders.remove_unfulfilled",
        label: "Remove unfulfilled items",
        description: "Delete or cancel specific line items from unfulfilled orders.",
        requiresManagerApprovalSupported: true,
      },
      {
        key: "orders.cancel",
        label: "Cancel",
        description: "Cancel active customer orders and release inventory reservations.",
        requiresManagerApprovalSupported: true,
      },
      {
        key: "orders.draft_orders",
        label: "Manage draft orders at all locations",
        description: "Create, quote, and send invoices for wholesale and custom draft orders.",
        requiresManagerApprovalSupported: false,
      },
      {
        key: "orders.fulfill_orders",
        label: "Fulfill shipping, pickup, and delivery orders",
        description: "Mark orders fulfilled and generate shipping tracking identifiers.",
        requiresManagerApprovalSupported: false,
      },
      {
        key: "orders.reassign_cancel_fulfillment",
        label: "Reassign or cancel fulfillment",
        description: "Transfer order fulfillment to another branch or abort fulfillment.",
        requiresManagerApprovalSupported: true,
      },
    ],
  },
  {
    id: "customers",
    name: "Customers",
    permissions: [
      {
        key: "customers.create",
        label: "Create new customers",
        description: "Register customer profiles with contact and address details.",
        requiresManagerApprovalSupported: false,
      },
      {
        key: "customers.delete",
        label: "Delete",
        description: "Remove customer records and associated personal data.",
        requiresManagerApprovalSupported: true,
      },
      {
        key: "customers.view_details",
        label: "View customer details",
        description: "Access customer contact numbers, order history, and notes.",
        requiresManagerApprovalSupported: false,
      },
      {
        key: "customers.edit_details",
        label: "Edit customer details",
        description: "Update shipping addresses, emails, and customer tags.",
        requiresManagerApprovalSupported: false,
      },
      {
        key: "customers.view_metafields",
        label: "View metafields",
        description: "Read custom metadata attached to customer accounts.",
        requiresManagerApprovalSupported: false,
      },
      {
        key: "customers.edit_metafields",
        label: "Edit metafields",
        description: "Modify custom metadata fields on customer accounts.",
        requiresManagerApprovalSupported: false,
      },
      {
        key: "customers.view_abandoned_checkouts",
        label: "View abandoned checkouts",
        description: "Analyze abandoned carts and customer recovery opportunities.",
        requiresManagerApprovalSupported: false,
      },
      {
        key: "customers.manage_store_credit",
        label: "Manage a customer's store credit",
        description: "Issue or adjust store credit balances on customer accounts.",
        requiresManagerApprovalSupported: true,
      },
      {
        key: "customers.redeem_store_credit",
        label: "Redeem a customer's store credit",
        description: "Apply customer store credit as tender at checkout.",
        requiresManagerApprovalSupported: false,
      },
    ],
  },
  {
    id: "inventory",
    name: "Inventory",
    permissions: [
      {
        key: "inventory.manage_transfers",
        label: "Manage transfers",
        description: "Create, dispatch, and receive multi-location inventory transfers.",
        requiresManagerApprovalSupported: false,
      },
    ],
  },
  {
    id: "apps",
    name: "Apps",
    permissions: [
      {
        key: "apps.use_pos_apps",
        label: "Use apps that work with Shopify POS",
        description: "Launch third-party app actions directly from the register screen.",
        requiresManagerApprovalSupported: false,
      },
      {
        key: "apps.manage_pos_extensions",
        label: "Manage POS UI extensions",
        description: "Configure custom tiles, action buttons, and loyalty app cards.",
        requiresManagerApprovalSupported: false,
      },
    ],
  },
  {
    id: "analytics",
    name: "Analytics",
    permissions: [
      {
        key: "analytics.view_device_location",
        label: "View analytics for device's location",
        description: "Inspect live revenue, foot traffic, and sales metrics for current branch.",
        requiresManagerApprovalSupported: false,
      },
    ],
  },
  {
    id: "register",
    name: "Register",
    permissions: [
      {
        key: "register.manage_payment_tracking",
        label: "Manage payment tracking",
        description: "Audit register sales balances and payment reconciliation sheets.",
        requiresManagerApprovalSupported: false,
      },
      {
        key: "register.view_session_history",
        label: "View payment tracking session history",
        description: "Review past cash float shifts and register closure summaries.",
        requiresManagerApprovalSupported: false,
      },
      {
        key: "register.start_end_sessions",
        label: "Start and end payment tracking sessions",
        description: "Open morning cash floats and execute end-of-day register counts.",
        requiresManagerApprovalSupported: false,
      },
      {
        key: "register.access_cash_tracking_pos",
        label: "Access cash tracking sessions in the POS channel",
        description: "View real-time cash drawer status within the POS terminal.",
        requiresManagerApprovalSupported: false,
      },
      {
        key: "register.end_sessions_admin",
        label: "End payment tracking sessions from the admin",
        description: "Remotely close out and lock a register terminal shift from the back-office.",
        requiresManagerApprovalSupported: true,
      },
      {
        key: "register.open_drawer",
        label: "Open drawer",
        description: "Manually trigger physical cash drawer kick without a sale.",
        requiresManagerApprovalSupported: true,
      },
      {
        key: "register.cash_out_gift_cards",
        label: "Cash out gift cards",
        description: "Disburse physical cash for redeemed or returned gift card balances.",
        requiresManagerApprovalSupported: true,
      },
    ],
  },
  {
    id: "settings",
    name: "Settings",
    permissions: [
      {
        key: "settings.customize_smart_grid",
        label: "Customize smart grid",
        description: "Arrange POS layout grid tiles, quick product shortcuts, and apps.",
        requiresManagerApprovalSupported: false,
      },
      {
        key: "settings.manage_other_payments",
        label: "Manage other payment settings",
        description: "Configure third-party gateways, digital wallets, and manual methods.",
        requiresManagerApprovalSupported: true,
      },
      {
        key: "settings.manage_offline_payments",
        label: "Manage offline payments",
        description: "Toggle and establish transaction maximums for offline sales.",
        requiresManagerApprovalSupported: true,
      },
      {
        key: "settings.switch_offline_checkout",
        label: "Switch device to offline checkout",
        description: "Force register into disconnected queue mode.",
        requiresManagerApprovalSupported: true,
      },
      {
        key: "settings.manage_receipt_settings",
        label: "Manage receipt settings",
        description: "Edit printed receipt header, barcode styling, and footer legal text.",
        requiresManagerApprovalSupported: false,
      },
      {
        key: "settings.manage_required_checkout_info",
        label: "Manage required checkout information in the POS channel",
        description: "Mandate customer phone number, name, or email collection at register.",
        requiresManagerApprovalSupported: false,
      },
      {
        key: "settings.switch_device_location",
        label: "Switch device's location",
        description: "Change terminal assignment from one store branch/warehouse to another.",
        requiresManagerApprovalSupported: true,
      },
    ],
  },
];
