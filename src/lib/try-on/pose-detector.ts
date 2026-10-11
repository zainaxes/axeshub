import { FilesetResolver, PoseLandmarker } from "@mediapipe/tasks-vision";
import { LandmarkPoint } from "./types";

let landmarkerInstance: PoseLandmarker | null = null;
let isLoadingInstance = false;
let loadPromise: Promise<PoseLandmarker> | null = null;

export async function getPoseLandmarker(): Promise<PoseLandmarker> {
  if (landmarkerInstance) {
    return landmarkerInstance;
  }

  if (isLoadingInstance && loadPromise) {
    return loadPromise;
  }

  isLoadingInstance = true;

  loadPromise = (async () => {
    try {
      const vision = await FilesetResolver.forVisionTasks(
        "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm"
      );

      const landmarker = await PoseLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath:
            "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task",
          delegate: "GPU",
        },
        runningMode: "VIDEO",
        numPoses: 1,
        minPoseDetectionConfidence: 0.5,
        minPosePresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
      });

      landmarkerInstance = landmarker;
      isLoadingInstance = false;
      return landmarker;
    } catch (err) {
      isLoadingInstance = false;
      loadPromise = null;
      console.warn("GPU delegate initialization failed, attempting CPU fallback:", err);

      // CPU fallback for older devices/browsers without WebGL2
      const vision = await FilesetResolver.forVisionTasks(
        "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm"
      );
      const landmarker = await PoseLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath:
            "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task",
          delegate: "CPU",
        },
        runningMode: "VIDEO",
        numPoses: 1,
      });

      landmarkerInstance = landmarker;
      return landmarker;
    }
  })();

  return loadPromise;
}

export function detectPoseInVideo(
  landmarker: PoseLandmarker,
  videoElement: HTMLVideoElement,
  timestampMs: number
): LandmarkPoint[] | null {
  if (!videoElement || videoElement.readyState < 2) {
    return null;
  }

  try {
    const result = landmarker.detectForVideo(videoElement, timestampMs);
    if (result.landmarks && result.landmarks.length > 0) {
      return result.landmarks[0] as LandmarkPoint[];
    }
  } catch (e) {
    // Graceful skip on frame drop
  }

  return null;
}
