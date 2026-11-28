import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { getDefaultMobileRemoteConfig, mergeRemoteConfig } from "../remote-config";

describe("Mobile Remote Config & Dynamic Menu Override", () => {
  it("merges disabledFeatures and customNavItems from Cloudflare R2 override", () => {
    const base = getDefaultMobileRemoteConfig();
    const merged = mergeRemoteConfig(
      base,
      {
        latestVersionCode: 15,
        latestVersionName: "2.1.0",
        disabledFeatures: ["POS", "Upsells"],
        customNavItems: [
          { label: "Wholesale", href: "/dashboard/wholesale", section: "channels", external: false },
        ],
        announcement: { enabled: true, text: "Scheduled maintenance tonight" },
      },
      "cloudflare-r2"
    );

    assert.equal(merged.appId, "com.zainaxes.axeshub");
    assert.equal(merged.latestVersionCode, 15);
    assert.equal(merged.latestVersionName, "2.1.0");
    assert.deepEqual(merged.disabledFeatures, ["pos", "upsells"]);
    assert.equal(merged.customNavItems.length, 1);
    assert.equal(merged.customNavItems[0].label, "Wholesale");
    assert.equal(merged.announcement.enabled, true);
    assert.equal(merged.source, "cloudflare-r2");
  });
});
