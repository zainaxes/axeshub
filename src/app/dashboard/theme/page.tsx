import { getThemeData } from "./actions";
import { ThemeCustomizer } from "./theme-customizer";

export const dynamic = "force-dynamic";

export default async function ThemeCustomizerPage() {
  const { themeConfig, products, storeName, storeSlug } = await getThemeData();

  return (
    <div className="space-y-6">
      <ThemeCustomizer
        initialConfig={themeConfig}
        products={products}
        storeName={storeName}
        storeSlug={storeSlug}
      />
    </div>
  );
}
