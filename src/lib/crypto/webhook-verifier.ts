import crypto from "crypto";

/**
 * Payment Webhook Cryptographic Verifier ($0 Forever)
 * Validates HMAC-SHA256 and salt hashes for payment gateway callbacks.
 */

export class WebhookSecurityVerifier {
  /**
   * Verify JazzCash Payment Secure Hash
   * JazzCash uses HMAC-SHA256 over sorted key-value pairs using the merchant salt.
   */
  static verifyJazzCashHash(
    postParams: Record<string, string>,
    merchantSalt: string
  ): boolean {
    const receivedHash = postParams["pp_SecureHash"];
    if (!receivedHash) return false;

    // Filter out pp_SecureHash itself and sort keys alphabetically
    const sortedKeys = Object.keys(postParams)
      .filter((k) => k !== "pp_SecureHash" && postParams[k] !== "")
      .sort();

    // Build the string: salt + "&" + val1 + "&" + val2...
    let hashString = merchantSalt;
    for (const key of sortedKeys) {
      hashString += `&${postParams[key]}`;
    }

    const calculatedHash = crypto
      .createHmac("sha256", merchantSalt)
      .update(hashString)
      .digest("hex")
      .toUpperCase();

    return calculatedHash === receivedHash.toUpperCase();
  }

  /**
   * Verify Easypaisa IPN / Callback Hash
   */
  static verifyEasypaisaHash(
    orderId: string,
    amount: string,
    status: string,
    secretKey: string,
    receivedHash: string
  ): boolean {
    const data = `${orderId}|${amount}|${status}|${secretKey}`;
    const calculated = crypto.createHash("sha256").update(data).digest("hex");
    return calculated.toLowerCase() === receivedHash.toLowerCase();
  }

  /**
   * Verify Stripe Webhook Signature (HMAC-SHA256)
   */
  static verifyStripeSignature(
    rawBody: string,
    signatureHeader: string,
    webhookSecret: string,
    toleranceSeconds = 300
  ): boolean {
    const parts = signatureHeader.split(",");
    const timestampPart = parts.find((p) => p.startsWith("t="));
    const sigPart = parts.find((p) => p.startsWith("v1="));

    if (!timestampPart || !sigPart) return false;

    const timestamp = parseInt(timestampPart.replace("t=", ""), 10);
    const signature = sigPart.replace("v1=", "");

    // Verify timestamp to prevent replay attacks
    const now = Math.floor(Date.now() / 1000);
    if (Math.abs(now - timestamp) > toleranceSeconds) {
      return false;
    }

    const payload = `${timestamp}.${rawBody}`;
    const expectedSig = crypto
      .createHmac("sha256", webhookSecret)
      .update(payload)
      .digest("hex");

    return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSig));
  }
}
