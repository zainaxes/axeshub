export interface KeyPair {
    publicKeyPem: string;
    privateKeyPem: string;
}
/**
 * Generates an Ed25519 asymmetric key pair for device proof-of-possession signing.
 */
export declare function generateDeviceKeyPair(): KeyPair;
/**
 * Signs an authentication payload with the device private key.
 */
export declare function signPayload(privateKeyPem: string, data: string): string;
/**
 * Verifies proof of possession using the device's public key.
 */
export declare function verifySignature(publicKeyPem: string, data: string, signatureBase64: string): boolean;
