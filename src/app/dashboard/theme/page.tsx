import { getThemeStudioData } from "./actions";
import { ThemeStudio } from "./theme-studio";

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Online Store Theme",
  description: "Customize storefront theme, typography, layout, and visual styling.",
};

export const dynamic = "force-dynamic";

import { ThemeCustomizerEngine } from "@/components/shopify-core-upgrade";

export default async function ThemeStudioPage() {
  const { themeDoc, commerce, storeName, storeSlug } = await getThemeStudioData();

  return (
    <div className="-m-4 lg:-m-8">
      <ThemeCustomizerEngine
        initialDoc={themeDoc}
        commerce={commerce}
        storeName={storeName}
        storeSlug={storeSlug}
      />
    </div>
  );
}

