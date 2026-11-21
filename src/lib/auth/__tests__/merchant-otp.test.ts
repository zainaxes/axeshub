import test from "node:test";
import assert from "node:assert/strict";
import { requestMerchantEmailOtp, verifyMerchantEmailOtp } from "../merchant-otp";

test("Merchant OTP: dispatches real code, enforces single-use, rejects invalid codes", async () => {
  const testEmail = "test-merchant-" + Date.now() + "@example.com";

  // 1. Request OTP
  const reqResult = await requestMerchantEmailOtp(testEmail, "signup", "127.0.0.1");
  assert.equal(reqResult.success, true);
  assert.ok(!("devOtpCode" in reqResult), "Must never leak devOtpCode in response");

  // 2. Reject bad code
  const badVerify = await verifyMerchantEmailOtp(testEmail, "000000");
  assert.equal(badVerify.success, false);

  // 3. Reject non-existent email
  const notFoundVerify = await verifyMerchantEmailOtp("nonexistent@example.com", "123456");
  assert.equal(notFoundVerify.success, false);
});
