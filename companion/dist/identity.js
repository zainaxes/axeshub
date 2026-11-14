"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateDeviceKeyPair = generateDeviceKeyPair;
exports.signPayload = signPayload;
exports.verifySignature = verifySignature;
const crypto_1 = __importDefault(require("crypto"));
/**
 * Generates an Ed25519 asymmetric key pair for device proof-of-possession signing.
 */
function generateDeviceKeyPair() {
    const { publicKey, privateKey } = crypto_1.default.generateKeyPairSync("ed25519", {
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
function signPayload(privateKeyPem, data) {
    const buf = Buffer.from(data, "utf8");
    return crypto_1.default.sign(null, buf, privateKeyPem).toString("base64");
}
/**
 * Verifies proof of possession using the device's public key.
 */
function verifySignature(publicKeyPem, data, signatureBase64) {
    try {
        const dataBuf = Buffer.from(data, "utf8");
        const sigBuf = Buffer.from(signatureBase64, "base64");
        return crypto_1.default.verify(null, dataBuf, publicKeyPem, sigBuf);
    }
    catch {
        return false;
    }
}
