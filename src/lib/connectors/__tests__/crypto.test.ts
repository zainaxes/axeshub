import { generateStoreDek, unwrapStoreDek, compressAndEncrypt, decryptAndDecompress } from "../security/crypto";

async function run() {
  const storeId = "11111111-2222-3333-4444-555555555555";
  console.log("1. Testing Store-Isolated DEK Generation & Wrapping...");
  const { rawDek, wrappedDek } = generateStoreDek(storeId);
  console.log("   Wrapped DEK length:", wrappedDek.length);

  const unwrapped = unwrapStoreDek(storeId, wrappedDek);
  if (!unwrapped.equals(rawDek)) {
    throw new Error("Unwrapped DEK does not match original DEK");
  }
  console.log("   ✓ DEK Wrap & Unwrap verified successfully.");

  const samplePayload = {
    test: "axes-hub-sample-backup-data",
    products: [{ id: "p1", title: "Luxury Leather Shoes", price: 199.99 }],
    timestamp: new Date().toISOString(),
  };

  console.log("2. Testing GZIP Compression + AES-256-GCM Encryption...");
  const encrypted = await compressAndEncrypt(samplePayload, rawDek, storeId);
  console.log("   Encrypted payload size:", encrypted.ciphertext.length, "bytes, SHA-256:", encrypted.checksumSha256);

  console.log("3. Testing Decryption + Decompression + SHA-256 Verification...");
  const decrypted = await decryptAndDecompress(encrypted.ciphertext, encrypted.nonceBase64, rawDek, storeId);

  if (decrypted.checksumSha256 !== encrypted.checksumSha256) {
    throw new Error("Checksum mismatch after decryption");
  }

  const parsed = JSON.parse(decrypted.data.toString("utf8"));
  if (parsed.products[0].title !== "Luxury Leather Shoes") {
    throw new Error("Decrypted payload data corrupted");
  }

  console.log("   ✓ Decryption & payload integrity verified.");
  console.log("ALL CRYPTO TESTS PASSED: Store-isolated envelope encryption verified!");
}

run().catch((err) => {
  console.error("Test failed:", err);
  process.exit(1);
});
