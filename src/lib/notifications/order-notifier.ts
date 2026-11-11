import { CurrencyEngine } from "@/lib/commerce/currency";
import { sendTransactionalEmail } from "@/lib/email/otp-mailer";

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
  currency?: string;
}

function fmt(amount: number, currency = "PKR") {
  return CurrencyEngine.formatMoney(amount, currency, { showCurrencyCode: true });
}

export class OrderNotificationService {
  static async sendTelegramAlert(
    payload: OrderNotificationPayload,
    telegramConfig?: { botToken?: string; chatId?: string }
  ): Promise<boolean> {
    const botToken = telegramConfig?.botToken || process.env.TELEGRAM_BOT_TOKEN;
    const chatId = telegramConfig?.chatId || process.env.TELEGRAM_CHAT_ID;
    if (!botToken || !chatId) return false;

    const currency = payload.currency || "PKR";
    const itemsSummary = payload.items
      .map(
        (it, idx) =>
          `  ${idx + 1}. *${it.productName}* ${it.variantName ? `(${it.variantName})` : ""} x ${it.quantity} = ${fmt(it.price * it.quantity, currency)}`
      )
      .join("\n");

    const message = `
*NEW ORDER RECEIVED*
Store: ${payload.storeName}
Order Code: \`${payload.orderNumber}\`
Customer: ${payload.customerName}
Phone: \`${payload.customerPhone}\`
Address: ${payload.shippingAddress}, ${payload.city}
Payment: ${payload.paymentMethod.toUpperCase()}

Items:
${itemsSummary}

Subtotal: ${fmt(payload.subtotal, currency)}
Delivery: ${fmt(payload.shippingFee, currency)}
${payload.discountAmount > 0 ? `Discount: -${fmt(payload.discountAmount, currency)}\n` : ""}TOTAL: *${fmt(payload.totalPrice, currency)}*
    `.trim();

    try {
      const response = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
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

  static generateWhatsAppReceiptUrl(payload: OrderNotificationPayload): string {
    const currency = payload.currency || "PKR";
    const rawPhone = payload.customerPhone.replace(/\D/g, "");
    const formattedPhone = rawPhone.startsWith("0") ? "92" + rawPhone.slice(1) : rawPhone;

    const itemsText = payload.items
      .map((it) => `• ${it.productName} x ${it.quantity} (${fmt(it.price * it.quantity, currency)})`)
      .join("\n");

    const text = `
Hi ${payload.customerName},

Thank you for ordering from *${payload.storeName}*!
Your order *${payload.orderNumber}* has been received.

Items:
${itemsText}

Total: ${fmt(payload.totalPrice, currency)}
Delivery Address: ${payload.shippingAddress}, ${payload.city}
Payment Method: ${payload.paymentMethod.toUpperCase()}

We will share your tracking details once dispatched.
    `.trim();

    return `https://wa.me/${formattedPhone}?text=${encodeURIComponent(text)}`;
  }

  static async sendEmailReceipt(
    payload: OrderNotificationPayload,
    resendApiKey?: string
  ): Promise<boolean> {
    if (!payload.customerEmail) return false;
    const currency = payload.currency || "PKR";

    const itemsHtml = payload.items
      .map(
        (it) => `
        <tr>
          <td style="padding: 8px; border-bottom: 1px solid #e5e7eb;">${it.productName} ${it.variantName ? `(${it.variantName})` : ""}</td>
          <td style="padding: 8px; border-bottom: 1px solid #e5e7eb; text-align: center;">${it.quantity}</td>
          <td style="padding: 8px; border-bottom: 1px solid #e5e7eb; text-align: right;">${fmt(it.price * it.quantity, currency)}</td>
        </tr>
      `
      )
      .join("");

    const emailHtml = `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e5e7eb; border-radius: 8px;">
        <h2 style="color: #161513; margin-top: 0;">Order Confirmed</h2>
        <p>Hi <strong>${payload.customerName}</strong>,</p>
        <p>Thank you for ordering from <strong>${payload.storeName}</strong>. Your order <strong>${payload.orderNumber}</strong> has been received and is being prepared.</p>
        <table style="width: 100%; border-collapse: collapse; margin: 20px 0;">
          <thead>
            <tr style="background-color: #f9fafb;">
              <th style="padding: 8px; text-align: left;">Item</th>
              <th style="padding: 8px; text-align: center;">Qty</th>
              <th style="padding: 8px; text-align: right;">Total</th>
            </tr>
          </thead>
          <tbody>${itemsHtml}</tbody>
        </table>
        <div style="background-color: #f9fafb; padding: 16px; border-radius: 6px;">
          <p style="margin: 4px 0;"><strong>Subtotal:</strong> ${fmt(payload.subtotal, currency)}</p>
          <p style="margin: 4px 0;"><strong>Delivery:</strong> ${fmt(payload.shippingFee, currency)}</p>
          ${payload.discountAmount > 0 ? `<p style="margin: 4px 0; color: #059669;"><strong>Discount:</strong> -${fmt(payload.discountAmount, currency)}</p>` : ""}
          <h3 style="margin: 8px 0 0 0; color: #111827;">Total: ${fmt(payload.totalPrice, currency)}</h3>
        </div>
        <p style="margin-top: 20px; font-size: 13px; color: #6b7280;">Delivery Address: ${payload.shippingAddress}, ${payload.city}</p>
      </div>
    `;

    const apiKey = resendApiKey || process.env.RESEND_API_KEY;
    if (resendApiKey) {
      try {
        const res = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from: process.env.ORDER_EMAIL_FROM || "Axes Hub Orders <orders@axeshub.zainaxes.com>",
            to: [payload.customerEmail],
            subject: `Order Confirmation ${payload.orderNumber} - ${payload.storeName}`,
            html: emailHtml,
          }),
        });
        if (res.ok) return true;
      } catch {
        // Fall through to shared transactional transport
      }
    }

    const res = await sendTransactionalEmail({
      toEmail: payload.customerEmail,
      fromName: payload.storeName,
      subject: `Order Confirmation ${payload.orderNumber} - ${payload.storeName}`,
      htmlContent: emailHtml,
    });
    return res.delivered;
  }
}
