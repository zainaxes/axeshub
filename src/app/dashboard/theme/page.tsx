import { getThemeStudioData } from "./actions";
import { ThemeStudio } from "./theme-studio";

export const dynamic = "force-dynamic";

export default async function ThemeStudioPage() {
  const { themeDoc, commerce, storeName, storeSlug } = await getThemeStudioData();

  return (
    <div className="-m-4 lg:-m-8">
      <ThemeStudio
        initialDoc={themeDoc}
        commerce={commerce}
        storeName={storeName}
        storeSlug={storeSlug}
      />
    </div>
  );
}

