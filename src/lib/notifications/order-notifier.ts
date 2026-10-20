/**
 * ZEDOT Zero-Cost Multi-Channel Notification Engine ($0 Forever)
 *
 * 1. Telegram Bot Alerts: Instant push notifications to merchant's phone on new orders.
 *    (100% Free, Unlimited, 0ms latency, No Meta API fees)
 * 2. WhatsApp Direct Link: Pre-fills order receipt & tracking in WhatsApp for 1-click customer delivery.
 *    (100% Free, No $0.05/conversation Meta fee)
 * 3. Free SMTP / Resend Email: Sends professional HTML receipts to customer email.
 *    (Resend 3,000 free/mo or Gmail SMTP $0 forever)
 */

export interface OrderNotificationPayload {
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  shippingAddress: string;
  city: string;
  items: { productName: string; quantity: number; price: number; variantName?: string }[];
  subtotal: number;
  shippingFee: number;
  discountAmount: number;
  totalPrice: number;
  paymentMethod: string;
  storeName: string;
}

export class OrderNotificationService {
  /**
   * Send instant Telegram alert to merchant ($0.00 Forever)
   */
  static async sendTelegramAlert(
    payload: OrderNotificationPayload,
    telegramConfig?: { botToken?: string; chatId?: string }
  ): Promise<boolean> {
    const botToken = telegramConfig?.botToken || process.env.TELEGRAM_BOT_TOKEN;
    const chatId = telegramConfig?.chatId || process.env.TELEGRAM_CHAT_ID;

    if (!botToken || !chatId) {
      // Configuration optional, silently bypass if not set
      return false;
    }

    const itemsSummary = payload.items
      .map(
        (it, idx) =>
          `  ${idx + 1}. *${it.productName}* ${it.variantName ? `(${it.variantName})` : ""} × ${it.quantity} = Rs. ${it.price * it.quantity}`
      )
      .join("\n");

    const message = `
⚡ *NEW ORDER RECEIVED* ⚡
━━━━━━━━━━━━━━━━━━━━
🏬 *Store:* ${payload.storeName}
🏷️ *Order Code:* \`${payload.orderNumber}\`
👤 *Customer:* ${payload.customerName}
📞 *Phone:* \`${payload.customerPhone}\`
📍 *Address:* ${payload.shippingAddress}, ${payload.city}
💳 *Payment:* ${payload.paymentMethod.toUpperCase()}

📦 *Order Items:*
${itemsSummary}

━━━━━━━━━━━━━━━━━━━━
💵 *Subtotal:* Rs. ${payload.subtotal.toLocaleString()}
🚚 *Delivery:* Rs. ${payload.shippingFee.toLocaleString()}
${payload.discountAmount > 0 ? `🎟️ *Discount:* -Rs. ${payload.discountAmount.toLocaleString()}\n` : ""}💰 *TOTAL:* *Rs. ${payload.totalPrice.toLocaleString()}*
━━━━━━━━━━━━━━━━━━━━
    `.trim();

    try {
      const url = `https://api.telegram.org/bot${botToken}/sendMessage`;
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text: message,
          parse_mode: "Markdown",
        }),
      });

      return response.ok;
    } catch (err) {
      console.warn("[Telegram Notifier] Failed to dispatch alert:", err);
      return false;
    }
  }

  /**
   * Generate 1-Click WhatsApp Direct Customer Message Link ($0.00 Forever)
   * Formats a clean order confirmation receipt ready to send to the buyer.
   */
  static generateWhatsAppReceiptUrl(payload: OrderNotificationPayload): string {
    const rawPhone = payload.customerPhone.replace(/\D/g, "");
    const formattedPhone = rawPhone.startsWith("0") ? "92" + rawPhone.slice(1) : rawPhone;

    const itemsText = payload.items
      .map((it) => `• ${it.productName} x ${it.quantity} (Rs. ${it.price * it.quantity})`)
      .join("\n");

    const text = `
Assalam-o-Alaikum ${payload.customerName}! 🛍️

Thank you for ordering with *${payload.storeName}*!
Your order *${payload.orderNumber}* has been confirmed.

📦 *Items:*
${itemsText}

💰 *Total Amount:* Rs. ${payload.totalPrice.toLocaleString()}
📍 *Delivery Address:* ${payload.shippingAddress}, ${payload.city}
🚚 *Payment Method:* ${payload.paymentMethod.toUpperCase()}

We will send your tracking code once dispatched.
Thank you for shopping with us!
    `.trim();

    return `https://wa.me/${formattedPhone}?text=${encodeURIComponent(text)}`;
  }

  /**
   * Send Email Receipt via Free Resend API or SMTP ($0.00 Forever)
   */
  static async sendEmailReceipt(
    payload: OrderNotificationPayload,
    resendApiKey?: string
  ): Promise<boolean> {
    const apiKey = resendApiKey || process.env.RESEND_API_KEY;
    if (!apiKey || !payload.customerEmail) return false;

    const itemsHtml = payload.items
      .map(
        (it) => `
        <tr>
          <td style="padding: 8px; border-bottom: 1px solid #e5e7eb;">${it.productName} ${it.variantName ? `(${it.variantName})` : ""}</td>
          <td style="padding: 8px; border-bottom: 1px solid #e5e7eb; text-align: center;">${it.quantity}</td>
          <td style="padding: 8px; border-bottom: 1px solid #e5e7eb; text-align: right;">Rs. ${(it.price * it.quantity).toLocaleString()}</td>
        </tr>
      `
      )
      .join("");

    const emailHtml = `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e5e7eb; border-radius: 8px;">
        <h2 style="color: #059669; margin-top: 0;">Order Confirmed! 🛍️</h2>
        <p>Hi <strong>${payload.customerName}</strong>,</p>
        <p>Thank you for ordering with <strong>${payload.storeName}</strong>. Your order <strong>#${payload.orderNumber}</strong> has been received and is being prepared.</p>
        
        <table style="width: 100%; border-collapse: collapse; margin: 20px 0;">
          <thead>
            <tr style="background-color: #f9fafb;">
              <th style="padding: 8px; text-align: left;">Item</th>
              <th style="padding: 8px; text-align: center;">Qty</th>
              <th style="padding: 8px; text-align: right;">Total</th>
            </tr>
          </thead>
          <tbody>
            ${itemsHtml}
          </tbody>
        </table>

        <div style="background-color: #f9fafb; padding: 16px; border-radius: 6px;">
          <p style="margin: 4px 0;"><strong>Subtotal:</strong> Rs. ${payload.subtotal.toLocaleString()}</p>
          <p style="margin: 4px 0;"><strong>Delivery:</strong> Rs. ${payload.shippingFee.toLocaleString()}</p>
          ${payload.discountAmount > 0 ? `<p style="margin: 4px 0; color: #059669;"><strong>Discount:</strong> -Rs. ${payload.discountAmount.toLocaleString()}</p>` : ""}
          <h3 style="margin: 8px 0 0 0; color: #111827;">Total: Rs. ${payload.totalPrice.toLocaleString()}</h3>
        </div>

        <p style="margin-top: 20px; font-size: 13px; color: #6b7280;">Delivery Address: ${payload.shippingAddress}, ${payload.city}</p>
      </div>
    `;

    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: "Orders <orders@zainaxes.studio>",
          to: [payload.customerEmail],
          subject: `Order Confirmation #${payload.orderNumber} - ${payload.storeName}`,
          html: emailHtml,
        }),
      });

      return res.ok;
    } catch {
      return false;
    }
  }
}
