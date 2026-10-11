import fs from "fs";
import path from "path";

const dir = path.join(process.cwd(), "src/components/settings");

const replacements: [RegExp, string][] = [
  // Specific composite classes
  [/bg-emerald-600 hover:bg-emerald-700 text-white/g, "bg-neutral-900 hover:bg-neutral-800 text-white dark:bg-neutral-100 dark:hover:bg-neutral-200 dark:text-neutral-900"],
  [/bg-emerald-600 hover:bg-emerald-700/g, "bg-neutral-900 hover:bg-neutral-800 dark:bg-neutral-100 dark:hover:bg-neutral-200"],
  [/bg-green-600 hover:bg-green-700 text-white/g, "bg-neutral-900 hover:bg-neutral-800 text-white dark:bg-neutral-100 dark:hover:bg-neutral-200 dark:text-neutral-900"],
  [/bg-green-600 hover:bg-green-700/g, "bg-neutral-900 hover:bg-neutral-800 dark:bg-neutral-100 dark:hover:bg-neutral-200"],
  
  // Backgrounds with opacity
  [/bg-emerald-50\/40/g, "bg-[#e9e9e0]/40"],
  [/bg-emerald-50\/50/g, "bg-[#e9e9e0]/60"],
  [/bg-emerald-50\/80/g, "bg-[#e9e9e0]/80"],
  [/bg-emerald-500\/10/g, "bg-[#e9e9e0]"],
  [/bg-emerald-950\/20/g, "bg-neutral-800/20"],
  [/bg-emerald-950\/30/g, "bg-neutral-800/30"],
  [/bg-emerald-950\/40/g, "bg-neutral-800/40"],
  [/bg-green-500\/10/g, "bg-[#e9e9e0]"],
  [/bg-green-950\/40/g, "bg-neutral-800/40"],

  // Solid backgrounds
  [/bg-emerald-50/g, "bg-[#e9e9e0]"],
  [/bg-emerald-100/g, "bg-[#e9e9e0]"],
  [/bg-emerald-600/g, "bg-neutral-900 dark:bg-neutral-100"],
  [/bg-emerald-700/g, "bg-neutral-800"],
  [/bg-green-50/g, "bg-[#e9e9e0]"],
  [/bg-green-100/g, "bg-[#e9e9e0]"],
  [/bg-green-600/g, "bg-neutral-900 dark:bg-neutral-100"],

  // Borders
  [/border-emerald-200/g, "border-[#d6d6cb]"],
  [/border-emerald-300/g, "border-[#d6d6cb]"],
  [/border-emerald-500\/20/g, "border-[#d6d6cb]"],
  [/border-emerald-600/g, "border-neutral-900 dark:border-neutral-100"],
  [/border-emerald-800\/50/g, "border-neutral-700"],
  [/border-emerald-900/g, "border-neutral-700"],
  [/border-green-200/g, "border-[#d6d6cb]"],
  [/border-green-500\/20/g, "border-[#d6d6cb]"],
  [/border-green-600/g, "border-neutral-900 dark:border-neutral-100"],
  [/border-green-900/g, "border-neutral-700"],

  // Text
  [/text-emerald-400/g, "text-neutral-300"],
  [/text-emerald-500/g, "text-neutral-700 dark:text-neutral-300"],
  [/text-emerald-600/g, "text-neutral-900 dark:text-neutral-100"],
  [/text-emerald-700/g, "text-neutral-900 dark:text-neutral-100"],
  [/text-emerald-800/g, "text-[#111111] dark:text-neutral-200"],
  [/text-emerald-900/g, "text-[#111111]"],
  [/text-green-500/g, "text-neutral-700 dark:text-neutral-300"],
  [/text-green-600/g, "text-neutral-900 dark:text-neutral-100"],
  [/text-green-700/g, "text-neutral-900 dark:text-neutral-100"],
  [/text-green-800/g, "text-[#111111] dark:text-neutral-200"],

  // Additional dark & compound patterns
  [/dark:text-emerald-200/g, "dark:text-neutral-200"],
  [/dark:text-emerald-300/g, "dark:text-neutral-300"],
  [/dark:text-emerald-400/g, "dark:text-neutral-300"],
  [/dark:border-emerald-800/g, "dark:border-neutral-700"],
  [/dark:bg-emerald-900\/60/g, "dark:bg-neutral-800/60"],
  [/dark:bg-emerald-950/g, "dark:bg-neutral-800"],
  [/border-emerald-500\/30/g, "border-[#d6d6cb]"],
  [/ring-emerald-600\/20/g, "ring-neutral-900/10"],
  [/focus:border-emerald-500/g, "focus:border-neutral-500"],
  [/hover:bg-\[\#e9e9e0\]0\/20/g, "hover:bg-neutral-200/40"],

  // Rings
  [/focus:ring-emerald-500\/30/g, "focus:ring-neutral-400"],
  [/focus:ring-emerald-500/g, "focus:ring-neutral-400"],
  [/focus:ring-emerald-600/g, "focus:ring-neutral-900"],
  [/focus:ring-green-500/g, "focus:ring-neutral-400"],
  [/focus:ring-green-600/g, "focus:ring-neutral-900"],

  // Emojis
  [/🟢/g, "●"],
];

const files = fs.readdirSync(dir).filter(f => f.endsWith(".tsx") || f.endsWith(".ts"));

let totalChanged = 0;

for (const file of files) {
  const fullPath = path.join(dir, file);
  let content = fs.readFileSync(fullPath, "utf-8");
  let original = content;

  for (const [pattern, repl] of replacements) {
    content = content.replace(pattern, repl);
  }

  if (content !== original) {
    fs.writeFileSync(fullPath, content, "utf-8");
    console.log(`Updated ${file}`);
    totalChanged++;
  }
}

console.log(`Finished. Updated ${totalChanged} files.`);
