import { LandmarkPoint, GarmentPlacement, TryOnCategory } from "./types";

function dist(p1: LandmarkPoint, p2: LandmarkPoint): number {
  const dx = p1.x - p2.x;
  const dy = p1.y - p2.y;
  return Math.sqrt(dx * dx + dy * dy);
}

function angleBetween(p1: LandmarkPoint, p2: LandmarkPoint): number {
  return Math.atan2(p2.y - p1.y, p2.x - p1.x);
}

/**
 * Calculates smooth garment placement on detected body landmarks.
 * Coordinates are mapped to canvas dimensions (width, height).
 */
export function calculateGarmentPlacement(
  landmarks: LandmarkPoint[],
  category: TryOnCategory,
  canvasWidth: number,
  canvasHeight: number,
  sizeScaleModifier: number = 1.0 // 0.9 to 1.1 based on customer size adjustment
): GarmentPlacement | null {
  if (!landmarks || landmarks.length < 25) {
    return null;
  }

  // Common landmarks
  const nose = landmarks[0];
  const lEye = landmarks[2];
  const rEye = landmarks[5];
  const lShoulder = landmarks[11];
  const rShoulder = landmarks[12];
  const lElbow = landmarks[13];
  const rElbow = landmarks[14];
  const lWrist = landmarks[15];
  const rWrist = landmarks[16];
  const lHip = landmarks[23];
  const rHip = landmarks[24];
  const lKnee = landmarks[25];
  const rKnee = landmarks[26];
  const lAnkle = landmarks[27];
  const rAnkle = landmarks[28];

  switch (category) {
    // -------------------------------------------------------------
    // TOPS (T-Shirt, Shirt, Jacket, Hoodie, Coat)
    // -------------------------------------------------------------
    case "top": {
      if (!lShoulder || !rShoulder || !lHip || !rHip) return null;

      const shoulderMidX = ((lShoulder.x + rShoulder.x) / 2) * canvasWidth;
      const shoulderMidY = ((lShoulder.y + rShoulder.y) / 2) * canvasHeight;
      const hipMidY = ((lHip.y + rHip.y) / 2) * canvasHeight;

      const shoulderSpan = dist(lShoulder, rShoulder) * canvasWidth;
      const torsoHeight = Math.max(hipMidY - shoulderMidY, shoulderSpan * 0.9);

      const width = shoulderSpan * 1.85 * sizeScaleModifier;
      const height = torsoHeight * 1.35 * sizeScaleModifier;

      const rotation = angleBetween(lShoulder, rShoulder);

      return {
        x: shoulderMidX,
        y: shoulderMidY + height * 0.38,
        width,
        height,
        rotation,
        opacity: 0.97,
      };
    }

    // -------------------------------------------------------------
    // BOTTOMS (Pants, Trousers, Jeans, Shorts, Skirts)
    // -------------------------------------------------------------
    case "bottom": {
      if (!lHip || !rHip) return null;

      const hipMidX = ((lHip.x + rHip.x) / 2) * canvasWidth;
      const hipMidY = ((lHip.y + rHip.y) / 2) * canvasHeight;

      const hipSpan = dist(lHip, rHip) * canvasWidth;

      // Determine leg length (use ankles if in frame, else fallback to knees)
      let legLength = hipSpan * 2.8;
      if (lAnkle && rAnkle && (lAnkle.visibility ?? 1) > 0.4) {
        const ankleMidY = ((lAnkle.y + rAnkle.y) / 2) * canvasHeight;
        legLength = Math.max(ankleMidY - hipMidY, hipSpan * 2.2);
      } else if (lKnee && rKnee) {
        const kneeMidY = ((lKnee.y + rKnee.y) / 2) * canvasHeight;
        legLength = (kneeMidY - hipMidY) * 1.85;
      }

      const width = hipSpan * 1.55 * sizeScaleModifier;
      const height = legLength * 1.05 * sizeScaleModifier;
      const rotation = angleBetween(lHip, rHip);

      return {
        x: hipMidX,
        y: hipMidY + height * 0.48,
        width,
        height,
        rotation,
        opacity: 0.97,
      };
    }

    // -------------------------------------------------------------
    // INTIMATES - TOP (Bras, Bralettes, Sports Bras)
    // -------------------------------------------------------------
    case "intimate_top": {
      if (!lShoulder || !rShoulder || !lHip || !rHip) return null;

      const shoulderMidX = ((lShoulder.x + rShoulder.x) / 2) * canvasWidth;
      const shoulderMidY = ((lShoulder.y + rShoulder.y) / 2) * canvasHeight;
      const hipMidY = ((lHip.y + rHip.y) / 2) * canvasHeight;

      const shoulderSpan = dist(lShoulder, rShoulder) * canvasWidth;
      const torsoHeight = Math.max(hipMidY - shoulderMidY, shoulderSpan * 0.8);

      const width = shoulderSpan * 1.15 * sizeScaleModifier;
      const height = torsoHeight * 0.48 * sizeScaleModifier;
      const rotation = angleBetween(lShoulder, rShoulder);

      return {
        x: shoulderMidX,
        y: shoulderMidY + height * 0.72,
        width,
        height,
        rotation,
        opacity: 0.98,
      };
    }

    // -------------------------------------------------------------
    // INTIMATES - BOTTOM (Panties, Briefs, Underwear)
    // -------------------------------------------------------------
    case "intimate_bottom": {
      if (!lHip || !rHip) return null;

      const hipMidX = ((lHip.x + rHip.x) / 2) * canvasWidth;
      const hipMidY = ((lHip.y + rHip.y) / 2) * canvasHeight;

      const hipSpan = dist(lHip, rHip) * canvasWidth;
      const width = hipSpan * 1.25 * sizeScaleModifier;
      const height = hipSpan * 0.85 * sizeScaleModifier;
      const rotation = angleBetween(lHip, rHip);

      return {
        x: hipMidX,
        y: hipMidY + height * 0.45,
        width,
        height,
        rotation,
        opacity: 0.98,
      };
    }

    // -------------------------------------------------------------
    // DRESSES / FULL OUTFITS (Abayas, Gowns, Jumpsuits)
    // -------------------------------------------------------------
    case "dress": {
      if (!lShoulder || !rShoulder || !lHip || !rHip) return null;

      const shoulderMidX = ((lShoulder.x + rShoulder.x) / 2) * canvasWidth;
      const shoulderMidY = ((lShoulder.y + rShoulder.y) / 2) * canvasHeight;
      const shoulderSpan = dist(lShoulder, rShoulder) * canvasWidth;

      let fullLength = shoulderSpan * 3.5;
      if (lAnkle && rAnkle && (lAnkle.visibility ?? 1) > 0.4) {
        const ankleMidY = ((lAnkle.y + rAnkle.y) / 2) * canvasHeight;
        fullLength = Math.max(ankleMidY - shoulderMidY, shoulderSpan * 3.0);
      } else if (lKnee && rKnee) {
        const kneeMidY = ((lKnee.y + rKnee.y) / 2) * canvasHeight;
        fullLength = (kneeMidY - shoulderMidY) * 1.45;
      }

      const width = shoulderSpan * 1.8 * sizeScaleModifier;
      const height = fullLength * 1.05 * sizeScaleModifier;
      const rotation = angleBetween(lShoulder, rShoulder);

      return {
        x: shoulderMidX,
        y: shoulderMidY + height * 0.46,
        width,
        height,
        rotation,
        opacity: 0.97,
      };
    }

    // -------------------------------------------------------------
    // WATCHES & BRACELETS (Wrist Landmark)
    // -------------------------------------------------------------
    case "watch": {
      const lVis = lWrist?.visibility ?? 0;
      const rVis = rWrist?.visibility ?? 0;

      // Pick the wrist most prominently visible / closer to the camera
      const useLeft = lVis >= rVis;
      const targetWrist = useLeft ? lWrist : rWrist;
      const targetElbow = useLeft ? lElbow : rElbow;

      if (!targetWrist || (targetWrist.visibility ?? 0) < 0.3) return null;

      const wristX = targetWrist.x * canvasWidth;
      const wristY = targetWrist.y * canvasHeight;

      let rotation = 0;
      let forearmLength = canvasWidth * 0.25;

      if (targetElbow) {
        const elbowX = targetElbow.x * canvasWidth;
        const elbowY = targetElbow.y * canvasHeight;
        rotation = Math.atan2(wristY - elbowY, wristX - elbowX) - Math.PI / 2;
        forearmLength = dist(targetWrist, targetElbow) * canvasWidth;
      }

      const watchDiameter = Math.max(forearmLength * 0.24, 45) * sizeScaleModifier;

      return {
        x: wristX,
        y: wristY,
        width: watchDiameter,
        height: watchDiameter,
        rotation,
        opacity: 0.99,
      };
    }

    // -------------------------------------------------------------
    // EYEWEAR (Glasses / Sunglasses)
    // -------------------------------------------------------------
    case "eyewear": {
      if (!lEye || !rEye || !nose) return null;

      const eyeMidX = ((lEye.x + rEye.x) / 2) * canvasWidth;
      const eyeMidY = ((lEye.y + rEye.y) / 2) * canvasHeight;
      const eyeSpan = dist(lEye, rEye) * canvasWidth;

      const width = eyeSpan * 2.2 * sizeScaleModifier;
      const height = width * 0.48;
      const rotation = angleBetween(lEye, rEye);

      return {
        x: eyeMidX,
        y: eyeMidY,
        width,
        height,
        rotation,
        opacity: 0.98,
      };
    }

    // -------------------------------------------------------------
    // HEADWEAR (Caps, Hats)
    // -------------------------------------------------------------
    case "headwear": {
      if (!lEye || !rEye || !nose) return null;

      const eyeMidX = ((lEye.x + rEye.x) / 2) * canvasWidth;
      const eyeMidY = ((lEye.y + rEye.y) / 2) * canvasHeight;
      const eyeSpan = dist(lEye, rEye) * canvasWidth;

      const width = eyeSpan * 2.6 * sizeScaleModifier;
      const height = width * 0.85;
      const rotation = angleBetween(lEye, rEye);

      return {
        x: eyeMidX,
        y: eyeMidY - height * 0.42,
        width,
        height,
        rotation,
        opacity: 0.98,
      };
    }

    // -------------------------------------------------------------
    // GENERIC FALLBACK
    // -------------------------------------------------------------
    default: {
      if (!lShoulder || !rShoulder) return null;
      const midX = ((lShoulder.x + rShoulder.x) / 2) * canvasWidth;
      const midY = ((lShoulder.y + rShoulder.y) / 2) * canvasHeight;
      const span = dist(lShoulder, rShoulder) * canvasWidth;

      return {
        x: midX,
        y: midY + span * 0.4,
        width: span * 1.6 * sizeScaleModifier,
        height: span * 1.6 * sizeScaleModifier,
        rotation: angleBetween(lShoulder, rShoulder),
        opacity: 0.95,
      };
    }
  }
}

/**
 * Smoothing filter (Exponential Moving Average) to eliminate jitter between frames
 */
export class PlacementSmoother {
  private prev: GarmentPlacement | null = null;
  private alpha: number = 0.35; // balance between snappy responsiveness and stability

  smooth(curr: GarmentPlacement | null): GarmentPlacement | null {
    if (!curr) {
      this.prev = null;
      return null;
    }

    if (!this.prev) {
      this.prev = { ...curr };
      return curr;
    }

    const smoothed: GarmentPlacement = {
      x: this.prev.x + this.alpha * (curr.x - this.prev.x),
      y: this.prev.y + this.alpha * (curr.y - this.prev.y),
      width: this.prev.width + this.alpha * (curr.width - this.prev.width),
      height: this.prev.height + this.alpha * (curr.height - this.prev.height),
      rotation: this.prev.rotation + this.alpha * (curr.rotation - this.prev.rotation),
      opacity: curr.opacity,
    };

    this.prev = smoothed;
    return smoothed;
  }

  reset() {
    this.prev = null;
  }
}
