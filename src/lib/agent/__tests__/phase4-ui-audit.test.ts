import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

function walkTsFiles(dir: string, acc: string[] = []): string[] {
  if (!fs.existsSync(dir)) return acc;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkTsFiles(full, acc);
    } else if (entry.isFile() && /\.(ts|tsx|css)$/.test(entry.name)) {
      acc.push(full);
    }
  }
  return acc;
}

test("Phase 4 UI Static Audit: Zero AI-slop emojis, Sparkles, Bot icons, neon gradients, or CopilotKit imports", () => {
  const root = process.cwd();
  const targets = [
    ...walkTsFiles(path.join(root, "src/components/agent")),
    ...walkTsFiles(path.join(root, "src/components/clair")),
    ...walkTsFiles(path.join(root, "src/app/dashboard/agent")),
    ...walkTsFiles(path.join(root, "src/app/dashboard/clair")),
    ...walkTsFiles(path.join(root, "src/app/dashboard/settings/ai")),
    ...walkTsFiles(path.join(root, "src/app/concierge")),
    path.join(root, "src/components/navigation.tsx"),
    path.join(root, "src/components/sidekick/ByokSettingsPanel.tsx"),
    path.join(root, "src/app/dashboard/layout.tsx"),
    path.join(root, "src/app/globals.css"),
  ];

  const emojiRegex = /[\u{1F300}-\u{1FAFF}]/u;
  const bannedPatterns: Array<{ label: string; regex: RegExp }> = [
    { label: "Sparkles/Bot icon", regex: /\b(Sparkles|Wand2)\b|<Bot\b/ },
    {
      label: "Neon AI gradient",
      regex: /(from-indigo-|via-violet-|to-fuchsia-|bg-indigo-|shadow-indigo-|from-purple-)/,
    },
    { label: "CopilotKit import", regex: /@copilotkit\// },
    { label: "Copilot CSS vars", regex: /copilot-kit|copilotKit/ },
  ];

  for (const file of targets) {
    const rel = path.relative(root, file);
    const content = fs.readFileSync(file, "utf8");
    assert.equal(
      emojiRegex.test(content),
      false,
      `Found prohibited emoji character in UI file: ${rel}`
    );
    for (const check of bannedPatterns) {
      assert.equal(
        check.regex.test(content),
        false,
        `Found prohibited ${check.label} in ${rel}`
      );
    }
  }

  assert.ok(targets.length >= 14, `Expected >= 14 UI files audited, got ${targets.length}`);
});
