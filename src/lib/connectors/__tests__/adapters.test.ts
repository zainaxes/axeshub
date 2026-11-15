import { BackblazeB2Adapter } from "../adapters/backblaze-b2";
import { KoofrWebDavAdapter } from "../adapters/koofr";

async function run() {
  console.log("1. Testing SSRF Guard for Backblaze B2...");
  let b2Blocked = false;
  try {
    new BackblazeB2Adapter({
      keyId: "test-key-id",
      applicationKey: "test-app-key",
      bucketName: "test-bucket",
      endpoint: "https://malicious-attacker.com",
    });
  } catch (err: any) {
    if (err.message.includes("Must be a verified *.backblazeb2.com domain")) {
      b2Blocked = true;
    }
  }

  if (!b2Blocked) {
    throw new Error("SSRF vulnerability: Non-Backblaze domain was not blocked!");
  }
  console.log("   ✓ Backblaze B2 SSRF domain guard successfully blocked malicious endpoint.");

  console.log("2. Testing SSRF Guard for Koofr WebDAV...");
  let koofrBlocked = false;
  try {
    new KoofrWebDavAdapter({
      email: "merchant@example.com",
      appPassword: "secret-password",
      endpoint: "https://169.254.169.254/latest/meta-data",
    });
  } catch (err: any) {
    if (err.message.includes("Must connect to a verified koofr.net or koofr.eu host")) {
      koofrBlocked = true;
    }
  }

  if (!koofrBlocked) {
    throw new Error("SSRF vulnerability: Non-Koofr domain was not blocked!");
  }
  console.log("   ✓ Koofr WebDAV SSRF domain guard successfully blocked cloud metadata IP.");

  console.log("ALL ADAPTER SECURITY TESTS PASSED!");
}

run().catch((err) => {
  console.error("Adapter test failed:", err);
  process.exit(1);
});
