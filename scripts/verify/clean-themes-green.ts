import * as fs from "fs";
import * as path from "path";

const filesToClean = [
  path.join(process.cwd(), "src/app/dashboard/theme/theme-studio.tsx"),
  path.join(process.cwd(), "src/app/dashboard/theme/theme-customizer.tsx"),
  path.join(process.cwd(), "src/app/s/[storeSlug]/account/page.tsx"),
  path.join(process.cwd(), "src/app/s/[storeSlug]/account/orders/[id]/page.tsx"),
  path.join(process.cwd(), "src/app/s/[storeSlug]/account/orders/page.tsx"),
  path.join(process.cwd(), "src/app/s/[storeSlug]/account/profile/profile-client.tsx"),
  path.join(process.cwd(), "src/app/s/[storeSlug]/account/login/login-form-client.tsx"),
  path.join(process.cwd(), "src/app/s/[storeSlug]/account/addresses/addresses-client.tsx"),
];

for (const filePath of filesToClean) {
  if (!fs.existsSync(filePath)) {
    console.warn("File does not exist:", filePath);
    continue;
  }

  let content = fs.readFileSync(filePath, "utf-8");
  const original = content;

  // Replace green/emerald tokens with neutral/dark/luxury tokens
  content = content
    .replace(/bg-emerald-500\/20 text-emerald-300 border border-emerald-500\/30/g, "bg-neutral-800 text-neutral-200 border border-neutral-700")
    .replace(/bg-emerald-500\/10 border border-emerald-500\/30 text-emerald-300/g, "bg-neutral-800/80 border border-neutral-700 text-neutral-200")
    .replace(/bg-emerald-500\/10 border border-emerald-500\/20/g, "bg-neutral-800 border border-neutral-700")
    .replace(/text-emerald-500 bg-emerald-500\/10 px-3 py-1.5 rounded-md border border-emerald-500\/30/g, "text-foreground bg-muted px-3 py-1.5 rounded-md border border-border")
    .replace(/text-emerald-500 bg-emerald-500\/10 px-2 py-0.5 rounded border border-emerald-500\/20/g, "text-foreground bg-muted px-2 py-0.5 rounded border border-border")
    .replace(/text-emerald-400 hover:text-emerald-300/g, "text-neutral-200 hover:text-white")
    .replace(/text-emerald-400/g, "text-neutral-200")
    .replace(/text-emerald-300/g, "text-neutral-300")
    .replace(/text-emerald-500/g, "text-white")
    .replace(/text-emerald-600/g, "text-neutral-900")
    .replace(/text-emerald-700/g, "text-neutral-800")
    .replace(/text-emerald-800/g, "text-neutral-900")
    .replace(/bg-emerald-500 hover:bg-emerald-400 text-neutral-950/g, "bg-[#e9e9e0] hover:bg-white text-neutral-950")
    .replace(/bg-emerald-500/g, "bg-white")
    .replace(/bg-emerald-600/g, "bg-neutral-900")
    .replace(/bg-emerald-950\/60 text-emerald-400 border border-emerald-800/g, "bg-neutral-900 text-neutral-400 border border-neutral-800")
    .replace(/bg-emerald-950\/80 border border-emerald-800 text-emerald-300/g, "bg-[#141414] border border-neutral-700 text-[#e9e9e0]")
    .replace(/bg-emerald-50 text-emerald-700 border border-emerald-200/g, "bg-neutral-100 text-neutral-800 border border-neutral-300")
    .replace(/bg-emerald-50 text-emerald-800 border border-emerald-200/g, "bg-neutral-100 text-neutral-800 border border-neutral-300")
    .replace(/bg-emerald-50 rounded-lg border border-emerald-200 text-emerald-800/g, "bg-neutral-100 rounded-lg border border-neutral-300 text-neutral-800")
    .replace(/bg-emerald-50 border-emerald-200 text-emerald-800/g, "bg-neutral-100 border-neutral-300 text-neutral-800")
    .replace(/bg-emerald-50/g, "bg-neutral-100")
    .replace(/border-emerald-500\/70/g, "border-neutral-500")
    .replace(/border-emerald-500\/50/g, "border-neutral-500")
    .replace(/border-emerald-500/g, "border-neutral-500")
    .replace(/border-emerald-200/g, "border-neutral-300")
    .replace(/border-emerald-800/g, "border-neutral-700")
    .replace(/ring-emerald-500/g, "ring-white")
    .replace(/focus:border-emerald-500/g, "focus:border-neutral-400")
    .replace(/accent-emerald-500/g, "accent-neutral-200")
    .replace(/hover:border-emerald-500\/50/g, "hover:border-neutral-500")
    .replace(/group-hover:text-emerald-400/g, "group-hover:text-white")
    .replace(/hover:text-emerald-700/g, "hover:text-black")
    .replace(/"Emerald Green", hex: "#00e575"/g, '"Platinum Titanium", hex: "#e9e9e0"')
    .replace(/bg-green-500\/60/g, "bg-neutral-400");

  if (content !== original) {
    fs.writeFileSync(filePath, content, "utf-8");
    console.log(`[CLEANED] ${path.relative(process.cwd(), filePath)}`);
  } else {
    console.log(`[UNCHANGED] ${path.relative(process.cwd(), filePath)}`);
  }
}
console.log("Green ban cleansing script completed.");
