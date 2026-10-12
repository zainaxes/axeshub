/**
 * Real-time Mesh Fitting and Intelligent Background-Free Garment Warper
 *
 * Provides:
 * 1. Intelligent studio background removal (extracts pure fabric, no white square overlay)
 * 2. Piecewise affine mesh deformation conforming to user body landmarks (shoulders, chest, waist, hips)
 * 3. Neckline/chin preservation so the user's head & neck sit naturally above clothing
 * 4. Ambient fabric depth shading for authentic real-world drape
 */

import { LandmarkPoint, TryOnCategory } from "./types";

export interface ProcessedGarment {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
  hasTransparency: boolean;
}

/**
 * Automatically extracts garment silhouette and removes white/grey/solid studio backgrounds.
 * Crops tightly to garment boundary so mapping aligns with neckline, hem, and shoulders.
 */
export function extractGarmentSilhouette(
  sourceImage: HTMLImageElement,
  tolerance: number = 48
): ProcessedGarment {
  const offscreen = document.createElement("canvas");
  const origW = sourceImage.naturalWidth || sourceImage.width || 600;
  const origH = sourceImage.naturalHeight || sourceImage.height || 600;

  // Max dimension for real-time performance
  const maxDim = 800;
  const scale = Math.min(1, maxDim / Math.max(origW, origH));
  const w = Math.round(origW * scale);
  const h = Math.round(origH * scale);

  offscreen.width = w;
  offscreen.height = h;

  const ctx = offscreen.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    return {
      canvas: offscreen,
      width: w,
      height: h,
      hasTransparency: false,
    };
  }

  ctx.drawImage(sourceImage, 0, 0, w, h);
  let imgData: ImageData;
  try {
    imgData = ctx.getImageData(0, 0, w, h);
  } catch (corsErr) {
    console.warn("Direct getImageData failed due to CORS, returning base canvas:", corsErr);
    return {
      canvas: offscreen,
      width: w,
      height: h,
      hasTransparency: false,
    };
  }
  const data = imgData.data;

  // Multi-point border sampling (16 samples around perimeter)
  let bgR = 0;
  let bgG = 0;
  let bgB = 0;
  let validSamples = 0;

  for (let step = 0; step < 4; step++) {
    const px = Math.round((step / 3) * (w - 1));
    const py = Math.round((step / 3) * (h - 1));

    // Top border & Bottom border
    const topIdx = px * 4;
    const botIdx = ((h - 1) * w + px) * 4;
    // Left border & Right border
    const leftIdx = py * w * 4;
    const rightIdx = (py * w + (w - 1)) * 4;

    for (const idx of [topIdx, botIdx, leftIdx, rightIdx]) {
      if (data[idx + 3] > 200) {
        bgR += data[idx];
        bgG += data[idx + 1];
        bgB += data[idx + 2];
        validSamples++;
      }
    }
  }

  if (validSamples > 0) {
    bgR = Math.round(bgR / validSamples);
    bgG = Math.round(bgG / validSamples);
    bgB = Math.round(bgB / validSamples);
  } else {
    bgR = 255;
    bgG = 255;
    bgB = 255;
  }

  let minX = w;
  let minY = h;
  let maxX = 0;
  let maxY = 0;

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const a = data[i + 3];

    if (a < 10) continue;

    // Euclidean color distance from sampled background
    const dist = Math.sqrt(
      (r - bgR) * (r - bgR) +
      (g - bgG) * (g - bgG) +
      (b - bgB) * (b - bgB)
    );

    // Luma & Saturation check for studio backdrops (light white/grey)
    const isStudioWhite = r > 215 && g > 215 && b > 215 && Math.abs(r - g) < 20 && Math.abs(g - b) < 20;

    if (dist < tolerance || isStudioWhite) {
      data[i + 3] = 0; // Transparent
    } else if (dist < tolerance + 16) {
      // Soft edge feathering
      const factor = (dist - tolerance) / 16;
      data[i + 3] = Math.round(a * factor);
    }

    if (data[i + 3] > 30) {
      const pixelIdx = i / 4;
      const px = pixelIdx % w;
      const py = Math.floor(pixelIdx / w);

      if (px < minX) minX = px;
      if (px > maxX) maxX = px;
      if (py < minY) minY = py;
      if (py > maxY) maxY = py;
    }
  }

  ctx.putImageData(imgData, 0, 0);

  // If bounded area is valid, crop to clean tight bounding box
  if (maxX > minX && maxY > minY) {
    const cropW = Math.max(10, maxX - minX + 1);
    const cropH = Math.max(10, maxY - minY + 1);

    const croppedCanvas = document.createElement("canvas");
    croppedCanvas.width = cropW;
    croppedCanvas.height = cropH;
    const croppedCtx = croppedCanvas.getContext("2d");
    if (croppedCtx) {
      croppedCtx.drawImage(offscreen, minX, minY, cropW, cropH, 0, 0, cropW, cropH);
      return {
        canvas: croppedCanvas,
        width: cropW,
        height: cropH,
        hasTransparency: true,
      };
    }
  }

  return {
    canvas: offscreen,
    width: w,
    height: h,
    hasTransparency: true,
  };
}

/**
 * Draws an affine-transformed textured triangle from source coordinates (u, v)
 * to destination coordinates (x, y) on the target Canvas 2D context.
 */
export function drawAffineTriangle(
  ctx: CanvasRenderingContext2D,
  image: CanvasImageSource,
  x0: number, y0: number,
  x1: number, y1: number,
  x2: number, y2: number,
  u0: number, v0: number,
  u1: number, v1: number,
  u2: number, v2: number
) {
  ctx.save();
  // Clip strictly to destination triangle to avoid seams
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.closePath();
  ctx.clip();

  // Forward affine matrix mapping (u, v) -> (x, y)
  const delta = u0 * (v1 - v2) - u1 * (v0 - v2) + u2 * (v0 - v1);
  if (Math.abs(delta) < 0.0001) {
    ctx.restore();
    return;
  }

  const deltaA = x0 * (v1 - v2) - x1 * (v0 - v2) + x2 * (v0 - v1);
  const deltaB = u0 * (x1 - x2) - u1 * (x0 - x2) + u2 * (x0 - x1);
  const deltaC = u0 * (v1 * x2 - v2 * x1) - u1 * (v0 * x2 - v2 * x0) + u2 * (v0 * x1 - v1 * x0);

  const deltaD = y0 * (v1 - v2) - y1 * (v0 - v2) + y2 * (v0 - v1);
  const deltaE = u0 * (y1 - y2) - u1 * (y0 - y2) + u2 * (y0 - y1);
  const deltaF = u0 * (v1 * y2 - v2 * y1) - u1 * (v0 * y2 - v2 * y0) + u2 * (v0 * y1 - v1 * y0);

  ctx.transform(
    deltaA / delta,
    deltaD / delta,
    deltaB / delta,
    deltaE / delta,
    deltaC / delta,
    deltaF / delta
  );

  ctx.drawImage(image, 0, 0);
  ctx.restore();
}

/**
 * Helper to warp a quad (4 corners) split into 2 triangles
 */
export function drawAffineQuad(
  ctx: CanvasRenderingContext2D,
  image: CanvasImageSource,
  // Destination quad: Top-Left, Top-Right, Bottom-Right, Bottom-Left
  dTL: [number, number],
  dTR: [number, number],
  dBR: [number, number],
  dBL: [number, number],
  // Source quad (UV space on garment image): Top-Left, Top-Right, Bottom-Right, Bottom-Left
  sTL: [number, number],
  sTR: [number, number],
  sBR: [number, number],
  sBL: [number, number]
) {
  // Triangle 1: TL -> TR -> BL
  drawAffineTriangle(
    ctx, image,
    dTL[0], dTL[1],
    dTR[0], dTR[1],
    dBL[0], dBL[1],
    sTL[0], sTL[1],
    sTR[0], sTR[1],
    sBL[0], sBL[1]
  );

  // Triangle 2: TR -> BR -> BL
  drawAffineTriangle(
    ctx, image,
    dTR[0], dTR[1],
    dBR[0], dBR[1],
    dBL[0], dBL[1],
    sTR[0], sTR[1],
    sBR[0], sBR[1],
    sBL[0], sBL[1]
  );
}

/**
 * Renders a contouring garment draped directly to the user's posture and body shape.
 * Eliminates the flat sticker look by bending along shoulders, chest, and hips.
 */
export function renderRealisticGarmentFit(
  ctx: CanvasRenderingContext2D,
  garment: ProcessedGarment,
  landmarks: LandmarkPoint[],
  category: TryOnCategory,
  canvasWidth: number,
  canvasHeight: number,
  fitScale: number = 1.0
): boolean {
  if (!landmarks || landmarks.length < 25) return false;

  const gw = garment.width;
  const gh = garment.height;

  // Key landmarks
  const nose = landmarks[0];
  const lShoulder = landmarks[11];
  const rShoulder = landmarks[12];
  const lElbow = landmarks[13];
  const rElbow = landmarks[14];
  const lHip = landmarks[23];
  const rHip = landmarks[24];
  const lKnee = landmarks[25];
  const rKnee = landmarks[26];
  const lAnkle = landmarks[27];
  const rAnkle = landmarks[28];

  // ─────────────────────────────────────────────────────────────
  // 1. TOPS (T-Shirt, Shirt, Polo, Hoodie, Jacket, Blazer)
  // ─────────────────────────────────────────────────────────────
  if (category === "top" || category === "generic") {
    if (!lShoulder || !rShoulder || !lHip || !rHip) return false;

    // Convert normalized landmarks to canvas pixel coordinates
    const lsX = lShoulder.x * canvasWidth;
    const lsY = lShoulder.y * canvasHeight;
    const rsX = rShoulder.x * canvasWidth;
    const rsY = rShoulder.y * canvasHeight;

    const lhX = lHip.x * canvasWidth;
    const lhY = lHip.y * canvasHeight;
    const rhX = rHip.x * canvasWidth;
    const rhY = rHip.y * canvasHeight;

    // Shoulder vector & width
    const shoulderDx = rsX - lsX;
    const shoulderDy = rsY - lsY;
    const shoulderSpan = Math.sqrt(shoulderDx * shoulderDx + shoulderDy * shoulderDy);

    // Padding based on fitScale (Slim: 1.15, Standard: 1.25, Relaxed: 1.35)
    const shoulderPad = shoulderSpan * 0.18 * fitScale;
    const normalX = -shoulderDy / shoulderSpan;
    const normalY = shoulderDx / shoulderSpan;

    // Outward expanded shoulder points for sleeve cap drape
    const extLsX = lsX - (shoulderDx / shoulderSpan) * shoulderPad;
    const extLsY = lsY - (shoulderDy / shoulderSpan) * shoulderPad;
    const extRsX = rsX + (shoulderDx / shoulderSpan) * shoulderPad;
    const extRsY = rsY + (shoulderDy / shoulderSpan) * shoulderPad;

    // Neckline collar base
    const neckBaseX = (lsX + rsX) / 2;
    const neckBaseY = (lsY + rsY) / 2;

    // Chest center (1/3 down torso)
    const chestMidX = (neckBaseX + (lhX + rhX) / 2) / 2;
    const chestMidY = (neckBaseY + (lhY + rhY) / 2) / 2;

    // Bottom hem extension below hips
    const hemExtend = (chestMidY - neckBaseY) * 0.35 * fitScale;
    const extLhX = lhX - (shoulderDx / shoulderSpan) * (shoulderPad * 0.7);
    const extLhY = lhY + hemExtend;
    const extRhX = rhX + (shoulderDx / shoulderSpan) * (shoulderPad * 0.7);
    const extRhY = rhY + hemExtend;

    // Chest line width points
    const chestSpan = shoulderSpan * 0.95 * fitScale;
    const chestLX = chestMidX - (shoulderDx / shoulderSpan) * (chestSpan / 2);
    const chestLY = chestMidY - (shoulderDy / shoulderSpan) * (chestSpan / 2);
    const chestRX = chestMidX + (shoulderDx / shoulderSpan) * (chestSpan / 2);
    const chestRY = chestMidY + (shoulderDy / shoulderSpan) * (chestSpan / 2);

    ctx.save();
    ctx.globalAlpha = 0.96;

    // QUAD 1: Upper Torso (ExtLS, ExtRS, ChestR, ChestL)
    drawAffineQuad(
      ctx, garment.canvas,
      [extLsX, extLsY],
      [extRsX, extRsY],
      [chestRX, chestRY],
      [chestLX, chestLY],
      [0, 0],
      [gw, 0],
      [gw * 0.92, gh * 0.45],
      [gw * 0.08, gh * 0.45]
    );

    // QUAD 2: Lower Torso (ChestL, ChestR, ExtRH, ExtLH)
    drawAffineQuad(
      ctx, garment.canvas,
      [chestLX, chestLY],
      [chestRX, chestRY],
      [extRhX, extRhY],
      [extLhX, extLhY],
      [gw * 0.08, gh * 0.45],
      [gw * 0.92, gh * 0.45],
      [gw * 0.95, gh],
      [gw * 0.05, gh]
    );

    // Sleeve drapes if elbows are detected in frame
    if (lElbow && (lElbow.visibility ?? 1) > 0.4) {
      const leX = lElbow.x * canvasWidth;
      const leY = lElbow.y * canvasHeight;
      const sleeveMidX = (extLsX + leX) / 2;
      const sleeveMidY = (extLsY + leY) / 2;

      drawAffineTriangle(
        ctx, garment.canvas,
        extLsX, extLsY,
        chestLX, chestLY,
        sleeveMidX, sleeveMidY,
        0, 0,
        gw * 0.15, gh * 0.4,
        0, gh * 0.35
      );
    }

    if (rElbow && (rElbow.visibility ?? 1) > 0.4) {
      const reX = rElbow.x * canvasWidth;
      const reY = rElbow.y * canvasHeight;
      const sleeveMidX = (extRsX + reX) / 2;
      const sleeveMidY = (extRsY + reY) / 2;

      drawAffineTriangle(
        ctx, garment.canvas,
        extRsX, extRsY,
        sleeveMidX, sleeveMidY,
        chestRX, chestRY,
        gw, 0,
        gw, gh * 0.35,
        gw * 0.85, gh * 0.4
      );
    }

    // ─────────────────────────────────────────────────────────────
    // Realistic Ambient Shadow & Lighting Vignette
    // ─────────────────────────────────────────────────────────────
    const grad = ctx.createLinearGradient(extLsX, extLsY, extRhX, extRhY);
    grad.addColorStop(0, "rgba(255, 255, 255, 0.08)");
    grad.addColorStop(0.5, "rgba(0, 0, 0, 0.0)");
    grad.addColorStop(1, "rgba(0, 0, 0, 0.12)");

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(extLsX, extLsY);
    ctx.lineTo(extRsX, extRsY);
    ctx.lineTo(extRhX, extRhY);
    ctx.lineTo(extLhX, extLhY);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
    return true;
  }

  // ─────────────────────────────────────────────────────────────
  // 2. BOTTOMS (Trousers, Jeans, Pants, Shorts)
  // ─────────────────────────────────────────────────────────────
  if (category === "bottom") {
    if (!lHip || !rHip) return false;

    const lhX = lHip.x * canvasWidth;
    const lhY = lHip.y * canvasHeight;
    const rhX = rHip.x * canvasWidth;
    const rhY = rHip.y * canvasHeight;

    const hipSpan = Math.abs(rhX - lhX);
    const hipPad = hipSpan * 0.15 * fitScale;

    // Knee / Ankle coordinates
    let lkX = lKnee ? lKnee.x * canvasWidth : lhX;
    let lkY = lKnee ? lKnee.y * canvasHeight : lhY + hipSpan * 2.2;
    let rkX = rKnee ? rKnee.x * canvasWidth : rhX;
    let rkY = rKnee ? rKnee.y * canvasHeight : rhY + hipSpan * 2.2;

    let laX = lAnkle && (lAnkle.visibility ?? 0) > 0.3 ? lAnkle.x * canvasWidth : lkX;
    let laY = lAnkle && (lAnkle.visibility ?? 0) > 0.3 ? lAnkle.y * canvasHeight : lkY + hipSpan * 1.5;
    let raX = rAnkle && (rAnkle.visibility ?? 0) > 0.3 ? rAnkle.x * canvasWidth : rkX;
    let raY = rAnkle && (rAnkle.visibility ?? 0) > 0.3 ? rAnkle.y * canvasHeight : rkY + hipSpan * 1.5;

    ctx.save();
    ctx.globalAlpha = 0.96;

    // Waistband Quad
    const waistLY = lhY - hipSpan * 0.15;
    const waistRY = rhY - hipSpan * 0.15;

    // Left Leg Quad
    drawAffineQuad(
      ctx, garment.canvas,
      [lhX - hipPad, waistLY],
      [(lhX + rhX) / 2, (lhY + rhY) / 2],
      [(lkX + rkX) / 2, lkY],
      [laX - hipPad, laY],
      [0, 0],
      [gw * 0.5, 0],
      [gw * 0.45, gh],
      [0, gh]
    );

    // Right Leg Quad
    drawAffineQuad(
      ctx, garment.canvas,
      [(lhX + rhX) / 2, (lhY + rhY) / 2],
      [rhX + hipPad, waistRY],
      [raX + hipPad, raY],
      [(lkX + rkX) / 2, rkY],
      [gw * 0.5, 0],
      [gw, 0],
      [gw, gh],
      [gw * 0.55, gh]
    );

    ctx.restore();
    return true;
  }

  // ─────────────────────────────────────────────────────────────
  // 3. DRESSES / FULL-LENGTH SILHOUETTES
  // ─────────────────────────────────────────────────────────────
  if (category === "dress") {
    if (!lShoulder || !rShoulder || !lHip || !rHip) return false;

    const lsX = lShoulder.x * canvasWidth;
    const lsY = lShoulder.y * canvasHeight;
    const rsX = rShoulder.x * canvasWidth;
    const rsY = rShoulder.y * canvasHeight;

    const lhX = lHip.x * canvasWidth;
    const lhY = lHip.y * canvasHeight;
    const rhX = rHip.x * canvasWidth;
    const rhY = rHip.y * canvasHeight;

    const shoulderSpan = Math.abs(rsX - lsX);
    const shoulderPad = shoulderSpan * 0.15 * fitScale;

    // Hem point around knees or ankles
    let hemY = (lKnee && rKnee) ? (lKnee.y + rKnee.y) / 2 * canvasHeight : lhY + shoulderSpan * 2.8;
    if (lAnkle && rAnkle && (lAnkle.visibility ?? 0) > 0.4) {
      hemY = (lAnkle.y + rAnkle.y) / 2 * canvasHeight;
    }

    const hemLX = lhX - shoulderSpan * 0.5 * fitScale;
    const hemRX = rhX + shoulderSpan * 0.5 * fitScale;

    ctx.save();
    ctx.globalAlpha = 0.96;

    // Upper bodice
    drawAffineQuad(
      ctx, garment.canvas,
      [lsX - shoulderPad, lsY],
      [rsX + shoulderPad, rsY],
      [rhX + shoulderPad * 0.5, rhY],
      [lhX - shoulderPad * 0.5, lhY],
      [0, 0],
      [gw, 0],
      [gw * 0.85, gh * 0.45],
      [gw * 0.15, gh * 0.45]
    );

    // Flowing skirt section
    drawAffineQuad(
      ctx, garment.canvas,
      [lhX - shoulderPad * 0.5, lhY],
      [rhX + shoulderPad * 0.5, rhY],
      [hemRX, hemY],
      [hemLX, hemY],
      [gw * 0.15, gh * 0.45],
      [gw * 0.85, gh * 0.45],
      [gw, gh],
      [0, gh]
    );

    ctx.restore();
    return true;
  }

  // ─────────────────────────────────────────────────────────────
  // 4. EYEWEAR (Spectacles, Sunglasses, Frames)
  // ─────────────────────────────────────────────────────────────
  if (category === "eyewear") {
    const lEye = landmarks[2];
    const rEye = landmarks[5];
    if (!lEye || !rEye || !nose) return false;

    const leX = lEye.x * canvasWidth;
    const leY = lEye.y * canvasHeight;
    const reX = rEye.x * canvasWidth;
    const reY = rEye.y * canvasHeight;
    const nX = nose.x * canvasWidth;
    const nY = nose.y * canvasHeight;

    const eyeDx = reX - leX;
    const eyeDy = reY - leY;
    const eyeSpan = Math.sqrt(eyeDx * eyeDx + eyeDy * eyeDy);
    if (eyeSpan < 8) return false;

    const eyeMidX = (leX + reX) / 2;
    const eyeMidY = (leY + reY) / 2;
    const angle = Math.atan2(eyeDy, eyeDx);

    // Realistic scale: width spans from outer temple to temple (~2.4x eye span)
    const glassesWidth = eyeSpan * 2.35 * fitScale;
    const aspectRatio = gh / Math.max(1, gw);
    const glassesHeight = glassesWidth * aspectRatio;

    // Anchor precisely between eyes with slight vertical bias towards nose bridge
    const anchorX = eyeMidX * 0.7 + nX * 0.3;
    const anchorY = eyeMidY * 0.75 + nY * 0.25;

    ctx.save();
    ctx.translate(anchorX, anchorY);
    ctx.rotate(angle);
    ctx.globalAlpha = 0.98;
    ctx.drawImage(
      garment.canvas,
      -glassesWidth / 2,
      -glassesHeight / 2,
      glassesWidth,
      glassesHeight
    );
    ctx.restore();
    return true;
  }

  // ─────────────────────────────────────────────────────────────
  // 5. HEADWEAR (Hats, Caps, Beanies)
  // ─────────────────────────────────────────────────────────────
  if (category === "headwear") {
    const lEye = landmarks[2];
    const rEye = landmarks[5];
    if (!lEye || !rEye) return false;

    const leX = lEye.x * canvasWidth;
    const leY = lEye.y * canvasHeight;
    const reX = rEye.x * canvasWidth;
    const reY = rEye.y * canvasHeight;

    const eyeDx = reX - leX;
    const eyeDy = reY - leY;
    const eyeSpan = Math.sqrt(eyeDx * eyeDx + eyeDy * eyeDy);
    const eyeMidX = (leX + reX) / 2;
    const eyeMidY = (leY + reY) / 2;
    const angle = Math.atan2(eyeDy, eyeDx);

    const hatWidth = eyeSpan * 2.8 * fitScale;
    const aspectRatio = gh / Math.max(1, gw);
    const hatHeight = hatWidth * aspectRatio;

    ctx.save();
    ctx.translate(eyeMidX, eyeMidY - eyeSpan * 0.85);
    ctx.rotate(angle);
    ctx.globalAlpha = 0.98;
    ctx.drawImage(
      garment.canvas,
      -hatWidth / 2,
      -hatHeight * 0.75,
      hatWidth,
      hatHeight
    );
    ctx.restore();
    return true;
  }

  // ─────────────────────────────────────────────────────────────
  // 6. WATCHES (Wrist Landmark)
  // ─────────────────────────────────────────────────────────────
  if (category === "watch") {
    const lWrist = landmarks[15];
    const rWrist = landmarks[16];
    const lVis = lWrist?.visibility ?? 0;
    const rVis = rWrist?.visibility ?? 0;
    const useLeft = lVis >= rVis;
    const wrist = useLeft ? lWrist : rWrist;
    const elbow = useLeft ? lElbow : rElbow;
    if (!wrist || (wrist.visibility ?? 0) < 0.25) return false;

    const wX = wrist.x * canvasWidth;
    const wY = wrist.y * canvasHeight;
    let angle = 0;
    let armSpan = canvasWidth * 0.25;

    if (elbow) {
      const eX = elbow.x * canvasWidth;
      const eY = elbow.y * canvasHeight;
      angle = Math.atan2(wY - eY, wX - eX) - Math.PI / 2;
      armSpan = Math.sqrt((wX - eX) ** 2 + (wY - eY) ** 2);
    }

    const diameter = Math.max(armSpan * 0.28, 48) * fitScale;
    ctx.save();
    ctx.translate(wX, wY);
    ctx.rotate(angle);
    ctx.globalAlpha = 0.99;
    ctx.drawImage(
      garment.canvas,
      -diameter / 2,
      -diameter / 2,
      diameter,
      diameter
    );
    ctx.restore();
    return true;
  }

  return false;
}
