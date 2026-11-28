import assert from "node:assert/strict";
import test from "node:test";
import { formatMoney, slugifyText } from "../src/utils/format";
import {
  getPasswordRules,
  isPasswordValid,
  loginSchema,
  productSchema,
  sanitizeDigitsOnly,
} from "../src/utils/validation";

test("formatMoney handles currencies and invalid inputs cleanly", () => {
  assert.equal(formatMoney(12500, "PKR Rs."), "Rs. 12,500");
  assert.equal(formatMoney(499, "USD $"), "$499");
  assert.equal(formatMoney(0, "GBP £"), "£0");
  assert.equal(formatMoney(undefined, "PKR"), "Rs. 0");
});

test("slugifyText normalizes store and product slugs", () => {
  assert.equal(slugifyText("  Studio Karakoram!! "), "studio-karakoram");
  assert.equal(slugifyText("A---B"), "a-b");
});

test("password complexity rules match backend policy", () => {
  assert.equal(isPasswordValid("weakpass"), false);
  assert.equal(isPasswordValid("Strong123"), false);
  assert.equal(isPasswordValid("Strong123!"), true);
  assert.equal(getPasswordRules("Ab1!").length, 4);
  assert.equal(sanitizeDigitsOnly("+92 (300) 123-4567"), "923001234567");
});

test("loginSchema and productSchema validate real forms cleanly", () => {
  const okLogin = loginSchema.safeParse({ email: "owner@store.pk", password: "secret" });
  assert.equal(okLogin.success, true);

  const badLogin = loginSchema.safeParse({ email: "invalid-email", password: "" });
  assert.equal(badLogin.success, false);

  const okProd = productSchema.safeParse({
    name: "Merino Sweater",
    price: "4500",
    salePrice: "3900",
    sku: "MRN-01",
    stockQuantity: "12",
    stockTrackingEnabled: true,
    status: "published",
  });
  assert.equal(okProd.success, true);

  const badProd = productSchema.safeParse({
    name: "",
    price: "-5",
    stockQuantity: "1.5",
    stockTrackingEnabled: true,
    status: "published",
  });
  assert.equal(badProd.success, false);
});
