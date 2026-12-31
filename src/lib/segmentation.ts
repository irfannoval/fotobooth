"use client";

import type { ImageSegmenter } from "@mediapipe/tasks-vision";

let segmenterPromise: Promise<ImageSegmenter | null> | null = null;
let segmenterInstance: ImageSegmenter | null = null;

/**
 * Memuat model segmentasi MediaPipe di browser lebih awal
 * agar proses hapus background terasa cepat saat mode satu frame aktif.
 */
export async function preloadSegmenter(): Promise<boolean> {
  if (typeof window === "undefined") return false;
  if (segmenterInstance) return true;
  if (!segmenterPromise) {
    segmenterPromise = (async () => {
      try {
        const vision = await import("@mediapipe/tasks-vision");
        const fileset = await vision.FilesetResolver.forVisionTasks(
          "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304/wasm"
        );
        const segmenter = await vision.ImageSegmenter.createFromOptions(
          fileset,
          {
            baseOptions: {
              modelAssetPath:
                "https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite",
              delegate: "GPU",
            },
            runningMode: "IMAGE",
            outputCategoryMask: false,
            outputConfidenceMasks: true,
          }
        );
        segmenterInstance = segmenter;
        return segmenter;
      } catch {
        // Fallback ke CPU jika GPU delegate gagal (umum di beberapa browser HP lama)
        try {
          const vision = await import("@mediapipe/tasks-vision");
          const fileset = await vision.FilesetResolver.forVisionTasks(
            "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304/wasm"
          );
          const segmenter = await vision.ImageSegmenter.createFromOptions(
            fileset,
            {
              baseOptions: {
                modelAssetPath:
                  "https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite",
                delegate: "CPU",
              },
              runningMode: "IMAGE",
              outputCategoryMask: false,
              outputConfidenceMasks: true,
            }
          );
          segmenterInstance = segmenter;
          return segmenter;
        } catch (err) {
          console.warn("Gagal memuat model hapus background:", err);
          segmenterPromise = null;
          return null;
        }
      }
    })();
  }
  const result = await segmenterPromise;
  return Boolean(result);
}

/**
 * Menghapus background dari dataURL gambar menjadi PNG transparan.
 * Jika model gagal dimuat, mengembalikan gambar asli agar alur tidak macet.
 */
export async function removeBackgroundFromDataUrl(
  dataUrl: string
): Promise<{ dataUrl: string; removed: boolean }> {
  try {
    const ready = await preloadSegmenter();
    if (!ready || !segmenterInstance) {
      return { dataUrl, removed: false };
    }

    const img = await loadImage(dataUrl);
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth || img.width;
    canvas.height = img.naturalHeight || img.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return { dataUrl, removed: false };

    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const result = segmenterInstance.segment(canvas);
    const masks = result.confidenceMasks;
    if (!masks || masks.length === 0) {
      result.close();
      return { dataUrl, removed: false };
    }

    const mask = masks[0];
    const maskData = mask.getAsFloat32Array();
    const maskW = mask.width;
    const maskH = mask.height;

    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const pixels = imageData.data;

    for (let y = 0; y < canvas.height; y++) {
      const my = Math.min(maskH - 1, Math.floor((y / canvas.height) * maskH));
      for (let x = 0; x < canvas.width; x++) {
        const mx = Math.min(maskW - 1, Math.floor((x / canvas.width) * maskW));
        const conf = maskData[my * maskW + mx] ?? 0;
        // Soft edge alpha feathering untuk potongan rambut/bahu lebih natural
        const alpha = smoothstep(0.28, 0.72, conf);
        const idx = (y * canvas.width + x) * 4;
        pixels[idx + 3] = Math.round(pixels[idx + 3] * alpha);
      }
    }

    ctx.putImageData(imageData, 0, 0);
    result.close();

    return {
      dataUrl: canvas.toDataURL("image/png"),
      removed: true,
    };
  } catch (err) {
    console.warn("Proses hapus background gagal, memakai foto asli:", err);
    return { dataUrl, removed: false };
  }
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(e);
    img.src = src;
  });
}
