export type TryOnCategory =
  | "top"
  | "bottom"
  | "intimate_top"
  | "intimate_bottom"
  | "dress"
  | "watch"
  | "eyewear"
  | "headwear"
  | "generic";

export interface LandmarkPoint {
  x: number;
  y: number;
  z: number;
  visibility?: number;
}

export interface GarmentPlacement {
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number; // in radians
  opacity: number;
}

/**
 * Intelligent category detection from product title, category name, or tags.
 * Works seamlessly across menswear, womenswear, accessories, and intimates.
 */
export function detectProductAnchorCategory(
  title: string = "",
  categoryName: string = "",
  tags: string[] = []
): TryOnCategory {
  const text = `${title} ${categoryName} ${tags.join(" ")}`.toLowerCase();

  // 1. Watches & Wristwear
  if (
    text.includes("watch") ||
    text.includes("bracelet") ||
    text.includes("wrist") ||
    text.includes("bangle")
  ) {
    return "watch";
  }

  // 2. Eyewear
  if (
    text.includes("glass") ||
    text.includes("sunglass") ||
    text.includes("spectacle") ||
    text.includes("eyewear") ||
    text.includes("frame") ||
    text.includes("optical") ||
    text.includes("shades") ||
    text.includes("aviator") ||
    text.includes("wayfarer") ||
    text.includes("goggle") ||
    text.includes("lenses")
  ) {
    return "eyewear";
  }

  // 3. Headwear
  if (
    text.includes("hat") ||
    text.includes("cap") ||
    text.includes("beanie") ||
    text.includes("turban")
  ) {
    return "headwear";
  }

  // 4. Intimates - Top (Bra, Brassiere, Bralette, Sports Bra)
  if (
    text.includes("bra") ||
    text.includes("brassiere") ||
    text.includes("bralette") ||
    text.includes("lingerie top")
  ) {
    return "intimate_top";
  }

  // 5. Intimates - Bottom (Panties, Thong, Briefs, Underwear)
  if (
    text.includes("panty") ||
    text.includes("panties") ||
    text.includes("brief") ||
    text.includes("thong") ||
    text.includes("underwear") ||
    text.includes("boxer")
  ) {
    return "intimate_bottom";
  }

  // 6. Full length Dresses / Jumpsuits / Abayas / Gowns
  if (
    text.includes("dress") ||
    text.includes("gown") ||
    text.includes("jumpsuit") ||
    text.includes("abaya") ||
    text.includes("kurta") ||
    text.includes("maxi") ||
    text.includes("robe")
  ) {
    return "dress";
  }

  // 7. Bottoms (Trousers, Pants, Jeans, Leggings, Shorts)
  if (
    text.includes("pant") ||
    text.includes("trouser") ||
    text.includes("jean") ||
    text.includes("short") ||
    text.includes("legging") ||
    text.includes("sweatpant") ||
    text.includes("jogger") ||
    text.includes("chinos") ||
    text.includes("skirt")
  ) {
    return "bottom";
  }

  // 8. Tops (T-shirt, Shirt, Polo, Jacket, Hoodie, Coat, Top)
  if (
    text.includes("shirt") ||
    text.includes("tee") ||
    text.includes("top") ||
    text.includes("jacket") ||
    text.includes("hoodie") ||
    text.includes("blazer") ||
    text.includes("coat") ||
    text.includes("sweater") ||
    text.includes("cardigan") ||
    text.includes("polo")
  ) {
    return "top";
  }

  return "generic";
}
