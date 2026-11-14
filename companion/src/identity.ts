import crypto from "crypto";

export interface KeyPair {
  publicKeyPem: string;
  privateKeyPem: string;
}

/**
 * Generates an Ed25519 asymmetric key pair for device proof-of-possession signing.
 */
export function generateDeviceKeyPair(): KeyPair {
  const { publicKey, privateKey } = crypto.generateKeyPairSync("ed25519", {
    publicKeyEncoding: { type: "spki", format: "pem" },
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
  });

  return {
    publicKeyPem: publicKey,
    privateKeyPem: privateKey,
  };
}

/**
 * Signs an authentication payload with the device private key.
 */
export function signPayload(privateKeyPem: string, data: string): string {
  const buf = Buffer.from(data, "utf8");
  return crypto.sign(null, buf, privateKeyPem).toString("base64");
}

/**
 * Verifies proof of possession using the device's public key.
 */
export function verifySignature(publicKeyPem: string, data: string, signatureBase64: string): boolean {
  try {
    const dataBuf = Buffer.from(data, "utf8");
    const sigBuf = Buffer.from(signatureBase64, "base64");
    return crypto.verify(null, dataBuf, publicKeyPem, sigBuf);
  } catch {
    return false;
  }
}
