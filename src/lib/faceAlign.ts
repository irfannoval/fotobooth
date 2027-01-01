"use client";

import type { FaceDetector } from "@mediapipe/tasks-vision";

export interface EyeMetrics {
  /** Koordinat tengah antara kedua mata dalam pixel gambar asli */
  eyeCenterX: number;
  eyeCenterY: number;
  /** Jarak antar dua mata dalam pixel gambar asli */
  eyeDistance: number;
  /** Rasio tinggi/lebar wajah untuk validasi */
  imgW: number;
  imgH: number;
}

let detectorPromise: Promise<FaceDetector | null> | null = null;
let detectorInstance: FaceDetector | null = null;
const eyeCache = new Map<string, EyeMetrics | null>();

const WASM_CDN =
  "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304/wasm";
const FACE_MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/latest/blaze_face_short_range.tflite";

/**
 * Muat model MediaPipe Face Detector lebih awal di browser
 * untuk menyamakan jarak mata dan garis mata kedua orang.
 */
export async function preloadFaceDetector(): Promise<boolean> {
  if (typeof window === "undefined") return false;
  if (detectorInstance) return true;
  if (!detectorPromise) {
    detectorPromise = (async () => {
      try {
        const vision = await import("@mediapipe/tasks-vision");
        const fileset = await vision.FilesetResolver.forVisionTasks(WASM_CDN);
        try {
          detectorInstance = await vision.FaceDetector.createFromOptions(
            fileset,
            {
              baseOptions: { modelAssetPath: FACE_MODEL_URL, delegate: "GPU" },
              runningMode: "IMAGE",
              minDetectionConfidence: 0.45,
            }
          );
          return detectorInstance;
        } catch {
          detectorInstance = await vision.FaceDetector.createFromOptions(
            fileset,
            {
              baseOptions: { modelAssetPath: FACE_MODEL_URL, delegate: "CPU" },
              runningMode: "IMAGE",
              minDetectionConfidence: 0.45,
            }
          );
          return detectorInstance;
        }
      } catch (err) {
        console.warn("Gagal memuat FaceDetector:", err);
        detectorPromise = null;
        return null;
      }
    })();
  }
  const result = await detectorPromise;
  return Boolean(result);
}

/**
 * Deteksi posisi dua mata pada satu foto (hasil di-cache per dataUrl).
 * keypoints[0] = mata kanan, keypoints[1] = mata kiri (normalized 0..1).
 */
export async function detectEyesFromImage(
  img: HTMLImageElement,
  cacheKey: string
): Promise<EyeMetrics | null> {
  if (eyeCache.has(cacheKey)) {
    return eyeCache.get(cacheKey) ?? null;
  }

  try {
    const ready = await preloadFaceDetector();
    if (!ready || !detectorInstance) {
      eyeCache.set(cacheKey, null);
      return null;
    }

    const imgW = img.naturalWidth || img.width;
    const imgH = img.naturalHeight || img.height;
    if (imgW <= 0 || imgH <= 0) return null;

    const canvas = document.createElement("canvas");
    canvas.width = imgW;
    canvas.height = imgH;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, imgW, imgH);

    const result = detectorInstance.detect(canvas);
    const detections = result.detections;
    if (!detections || detections.length === 0) {
      eyeCache.set(cacheKey, null);
      return null;
    }

    // Pilih wajah terbesar (paling dekat kamera)
    const primary = detections.reduce((best, cur) => {
      const ba =
        (best.boundingBox?.width ?? 0) * (best.boundingBox?.height ?? 0);
      const ca =
        (cur.boundingBox?.width ?? 0) * (cur.boundingBox?.height ?? 0);
      return ca > ba ? cur : best;
    });

    const kp = primary.keypoints;
    if (!kp || kp.length < 2) {
      eyeCache.set(cacheKey, null);
      return null;
    }

    const p0x = kp[0].x * imgW;
    const p0y = kp[0].y * imgH;
    const p1x = kp[1].x * imgW;
    const p1y = kp[1].y * imgH;

    const eyeDistance = Math.hypot(p1x - p0x, p1y - p0y);
    if (eyeDistance < 8) {
      eyeCache.set(cacheKey, null);
      return null;
    }

    const metrics: EyeMetrics = {
      eyeCenterX: (p0x + p1x) / 2,
      eyeCenterY: (p0y + p1y) / 2,
      eyeDistance,
      imgW,
      imgH,
    };
    eyeCache.set(cacheKey, metrics);
    return metrics;
  } catch (err) {
    console.warn("Deteksi mata gagal:", err);
    eyeCache.set(cacheKey, null);
    return null;
  }
}

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
}
