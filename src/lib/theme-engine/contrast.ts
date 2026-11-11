function parseHex(hex: string): [number, number, number] | null {
  if (!hex || typeof hex !== "string") return null;
  const clean = hex.trim().replace(/^#/, "");
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    return [
      parseInt(clean[0] + clean[0], 16),
      parseInt(clean[1] + clean[1], 16),
      parseInt(clean[2] + clean[2], 16),
    ];
  }
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16),
    ];
  }
  return null;
}

function linearize(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  return 0.2126 * linearize(r) + 0.7152 * linearize(g) + 0.0722 * linearize(b);
}

export function contrastRatio(hexA: string, hexB: string): number {
  const rgbA = parseHex(hexA);
  const rgbB = parseHex(hexB);
  if (!rgbA || !rgbB) return 1;
  const l1 = relativeLuminance(rgbA);
  const l2 = relativeLuminance(rgbB);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

/**
 * Picks dark ink (#1a1917) or pure white (#ffffff) for maximum WCAG contrast against bgHex.
 */
export function accessibleTextOnBg(bgHex: string): string {
  const darkContrast = contrastRatio("#1a1917", bgHex);
  const lightContrast = contrastRatio("#ffffff", bgHex);
  return darkContrast >= lightContrast ? "#1a1917" : "#ffffff";
}

/**
 * Ensures an accent or badge background reaches >= minRatio against white text, darkening if needed.
 */
export function ensureDarkBgForWhiteText(bgHex: string, minRatio = 4.6): string {
  const rgb = parseHex(bgHex);
  if (!rgb) return "#991b1b";
  if (contrastRatio("#ffffff", bgHex) >= minRatio) return bgHex;
  let [r, g, b] = rgb;
  for (let step = 0; step < 30; step++) {
    r = Math.max(0, Math.floor(r * 0.9));
    g = Math.max(0, Math.floor(g * 0.9));
    b = Math.max(0, Math.floor(b * 0.9));
    const candidate = `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b.toString(16).padStart(2, "0")}`;
    if (contrastRatio("#ffffff", candidate) >= minRatio) return candidate;
  }
  return "#1a1917";
}

/**
 * Darkens a store accent color (e.g. bright lime #a3e635) until it achieves >= minRatio on a light surface.
 */
export function ensureAccentContrastOnLight(
  fgHex: string,
  bgHex = "#fdfcf9",
  minRatio = 4.6
): string {
  const rgb = parseHex(fgHex);
  if (!rgb) return "#1a1917";
  if (contrastRatio(fgHex, bgHex) >= minRatio) return fgHex;
  let [r, g, b] = rgb;
  for (let step = 0; step < 32; step++) {
    r = Math.max(0, Math.floor(r * 0.88));
    g = Math.max(0, Math.floor(g * 0.88));
    b = Math.max(0, Math.floor(b * 0.88));
    const candidate = `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b.toString(16).padStart(2, "0")}`;
    if (contrastRatio(candidate, bgHex) >= minRatio) return candidate;
  }
  return "#1a1917";
}
