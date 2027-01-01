"use client";

import type { ImageSegmenter } from "@mediapipe/tasks-vision";

export interface CutoutOptions {
  /** Radius kikis tepi dalam pixel (disarankan 1-2 px) */
  erodePx?: number;
  /** Radius blur/feather tepi dalam pixel (disarankan 2 px) */
  featherPx?: number;
  /** Kuat penghilang pinggiran terang / halo putih (0..1) */
  defringeStrength?: number;
}

interface CachedMask {
  width: number;
  height: number;
  /** Mask foreground mentah 0..1 sudah diperbesar halus ke resolusi foto */
  fgMask: Float32Array;
  /** Pixel RGB asli foto (RGBA Uint8ClampedArray) */
  rawPixels: Uint8ClampedArray;
}

const WASM_CDN =
  "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304/wasm";
const MULTICLASS_MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/latest/selfie_multiclass_256x256.tflite";

let segmenterPromise: Promise<ImageSegmenter | null> | null = null;
let segmenterInstance: ImageSegmenter | null = null;

/** Cache mask per foto agar slider feather/erode terasa instan di browser */
const maskCache = new Map<string, CachedMask>();

/**
 * Memuat model MediaPipe Image Segmenter `selfie_multiclass_256x256` lebih awal.
 * Model ini memisahkan background (0) dari hair (1), body-skin (2), face-skin (3),
 * clothes (4), dan others/accessories (5).
 */
export async function preloadSegmenter(): Promise<boolean> {
  if (typeof window === "undefined") return false;
  if (segmenterInstance) return true;
  if (!segmenterPromise) {
    segmenterPromise = (async () => {
      try {
        const vision = await import("@mediapipe/tasks-vision");
        const fileset = await vision.FilesetResolver.forVisionTasks(WASM_CDN);
        try {
          segmenterInstance = await vision.ImageSegmenter.createFromOptions(
            fileset,
            {
              baseOptions: {
                modelAssetPath: MULTICLASS_MODEL_URL,
                delegate: "GPU",
              },
              runningMode: "IMAGE",
              outputCategoryMask: false,
              outputConfidenceMasks: true,
            }
          );
          return segmenterInstance;
        } catch {
          // Fallback ke CPU bila GPU delegate tidak didukung di browser HP lama
          segmenterInstance = await vision.ImageSegmenter.createFromOptions(
            fileset,
            {
              baseOptions: {
                modelAssetPath: MULTICLASS_MODEL_URL,
                delegate: "CPU",
              },
              runningMode: "IMAGE",
              outputCategoryMask: false,
              outputConfidenceMasks: true,
            }
          );
          return segmenterInstance;
        }
      } catch (err) {
        console.warn("Gagal memuat model selfie_multiclass_256x256:", err);
        segmenterPromise = null;
        return null;
      }
    })();
  }
  const result = await segmenterPromise;
  return Boolean(result);
}

/**
 * Perbesar mask (mis. 256×256) ke ukuran foto asli menggunakan interpolasi bilinear
 * agar tidak patah-patah / bergerigi.
 */
function upscaleMaskBilinear(
  src: Float32Array,
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number
): Float32Array {
  const dst = new Float32Array(dstW * dstH);
  const scaleX = (srcW - 1) / Math.max(1, dstW - 1);
  const scaleY = (srcH - 1) / Math.max(1, dstH - 1);

  for (let y = 0; y < dstH; y++) {
    const sy = y * scaleY;
    const y0 = Math.floor(sy);
    const y1 = Math.min(srcH - 1, y0 + 1);
    const fy = sy - y0;

    for (let x = 0; x < dstW; x++) {
      const sx = x * scaleX;
      const x0 = Math.floor(sx);
      const x1 = Math.min(srcW - 1, x0 + 1);
      const fx = sx - x0;

      const v00 = src[y0 * srcW + x0];
      const v10 = src[y0 * srcW + x1];
      const v01 = src[y1 * srcW + x0];
      const v11 = src[y1 * srcW + x1];

      const top = v00 + (v10 - v00) * fx;
      const bot = v01 + (v11 - v01) * fx;
      dst[y * dstW + x] = top + (bot - top) * fy;
    }
  }
  return dst;
}

/**
 * Morphological erosion separable (horizontal lalu vertical min-filter)
 * untuk mengikis pinggiran luar mask sebesar 1-2 px.
 */
function erodeMask(
  mask: Float32Array,
  w: number,
  h: number,
  radius: number
): Float32Array {
  const r = Math.round(radius);
  if (r <= 0) return mask;

  const tmp = new Float32Array(w * h);
  const out = new Float32Array(w * h);

  // Horizontal pass
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      let minVal = 1;
      const x0 = Math.max(0, x - r);
      const x1 = Math.min(w - 1, x + r);
      for (let k = x0; k <= x1; k++) {
        const v = mask[row + k];
        if (v < minVal) minVal = v;
      }
      tmp[row + x] = minVal;
    }
  }

  // Vertical pass
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) {
      let minVal = 1;
      const y0 = Math.max(0, y - r);
      const y1 = Math.min(h - 1, y + r);
      for (let k = y0; k <= y1; k++) {
        const v = tmp[k * w + x];
        if (v < minVal) minVal = v;
      }
      out[y * w + x] = minVal;
    }
  }

  return out;
}

/**
 * Box blur separable dua kali (mendekati Gaussian blur lembut) untuk feather tepi.
 */
function featherMask(
  mask: Float32Array,
  w: number,
  h: number,
  radius: number
): Float32Array {
  const r = Math.max(0, Math.round(radius));
  if (r <= 0) return mask;

  let cur = mask;
  const tmp = new Float32Array(w * h);

  // 2 pass untuk hasil halus menyerupai Gaussian
  for (let pass = 0; pass < 2; pass++) {
    // Horizontal
    for (let y = 0; y < h; y++) {
      const row = y * w;
      let sum = 0;
      let count = 0;
      for (let x = 0; x <= Math.min(w - 1, r); x++) {
        sum += cur[row + x];
        count++;
      }
      for (let x = 0; x < w; x++) {
        tmp[row + x] = sum / count;
        const removeIdx = x - r;
        const addIdx = x + r + 1;
        if (removeIdx >= 0) {
          sum -= cur[row + removeIdx];
          count--;
        }
        if (addIdx < w) {
          sum += cur[row + addIdx];
          count++;
        }
      }
    }

    const next = new Float32Array(w * h);
    // Vertical
    for (let x = 0; x < w; x++) {
      let sum = 0;
      let count = 0;
      for (let y = 0; y <= Math.min(h - 1, r); y++) {
        sum += tmp[y * w + x];
        count++;
      }
      for (let y = 0; y < h; y++) {
        next[y * w + x] = sum / count;
        const removeIdx = y - r;
        const addIdx = y + r + 1;
        if (removeIdx >= 0) {
          sum -= tmp[removeIdx * w + x];
          count--;
        }
        if (addIdx < h) {
          sum += tmp[addIdx * w + x];
          count++;
        }
      }
    }
    cur = next;
  }

  return cur;
}

/**
 * Defringe: hilangkan pinggiran terang/halo putih pada piksel tepi semi-transparan
 * dengan menarik warna RGB tepi ke warna piksel interior yang benar-benar solid.
 */
function defringePixels(
  outData: Uint8ClampedArray,
  alphaMask: Float32Array,
  w: number,
  h: number,
  strength: number
) {
  if (strength <= 0) return;

  const sampleRadius = 4;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      const a = alphaMask[p];
      if (a <= 0.02 || a >= 0.96) continue;

      let sr = 0;
      let sg = 0;
      let sb = 0;
      let weightSum = 0;

      const y0 = Math.max(0, y - sampleRadius);
      const y1 = Math.min(h - 1, y + sampleRadius);
      const x0 = Math.max(0, x - sampleRadius);
      const x1 = Math.min(w - 1, x + sampleRadius);

      for (let ny = y0; ny <= y1; ny++) {
        const row = ny * w;
        for (let nx = x0; nx <= x1; nx++) {
          const np = row + nx;
          const na = alphaMask[np];
          if (na < 0.92) continue;
          const idx = np * 4;
          const wgt = na * na;
          sr += outData[idx] * wgt;
          sg += outData[idx + 1] * wgt;
          sb += outData[idx + 2] * wgt;
          weightSum += wgt;
        }
      }

      if (weightSum > 0) {
        const avgR = sr / weightSum;
        const avgG = sg / weightSum;
        const avgB = sb / weightSum;
        const idx = p * 4;

        // Makin terang tepi dibanding interior, makin kuat pembersihan halo putihnya
        const edgeLum =
          (outData[idx] + outData[idx + 1] + outData[idx + 2]) / 3;
        const innerLum = (avgR + avgG + avgB) / 3;
        const brightBoost = edgeLum > innerLum + 18 ? 1 : 0.65;
        const blend = Math.min(1, strength * (1 - a * 0.72) * brightBoost);

        outData[idx] = Math.round(outData[idx] * (1 - blend) + avgR * blend);
        outData[idx + 1] = Math.round(
          outData[idx + 1] * (1 - blend) + avgG * blend
        );
        outData[idx + 2] = Math.round(
          outData[idx + 2] * (1 - blend) + avgB * blend
        );
      }
    }
  }
}

/**
 * Terapkan erode + feather + defringe ke mask cache dan hasilkan canvas PNG cutout.
 */
function renderCutoutFromCache(
  cached: CachedMask,
  opts: CutoutOptions
): HTMLCanvasElement {
  const { width: w, height: h, fgMask, rawPixels } = cached;
  const erodePx = opts.erodePx ?? 1.5;
  const featherPx = opts.featherPx ?? 2;
  const defringeStrength = opts.defringeStrength ?? 0.9;

  // Threshold lembut awal supaya background lemah langsung hilang
  const tightened = new Float32Array(w * h);
  for (let i = 0; i < fgMask.length; i++) {
    tightened[i] = smoothstep(0.32, 0.72, fgMask[i]);
  }

  const eroded = erodeMask(tightened, w, h, erodePx);
  const feathered = featherMask(eroded, w, h, featherPx);

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const imgData = new ImageData(new Uint8ClampedArray(rawPixels), w, h);
  const d = imgData.data;

  for (let i = 0; i < feathered.length; i++) {
    d[i * 4 + 3] = Math.round(Math.max(0, Math.min(1, feathered[i])) * 255);
  }

  defringePixels(d, feathered, w, h, defringeStrength);
  ctx.putImageData(imgData, 0, 0);
  return canvas;
}

/**
 * Jalankan segmentasi multiclass pada gambar dan simpan mask mentahnya di cache.
 */
export async function segmentImageToCutoutCanvas(
  dataUrl: string,
  opts: CutoutOptions = {}
): Promise<{ canvas: HTMLCanvasElement; removed: boolean }> {
  const cached = maskCache.get(dataUrl);
  if (cached) {
    return {
      canvas: renderCutoutFromCache(cached, opts),
      removed: true,
    };
  }

  const img = await loadImage(dataUrl);
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;

  const fallbackCanvas = document.createElement("canvas");
  fallbackCanvas.width = w;
  fallbackCanvas.height = h;
  const fctx = fallbackCanvas.getContext("2d");
  if (!fctx) return { canvas: fallbackCanvas, removed: false };
  fctx.drawImage(img, 0, 0, w, h);

  try {
    const ready = await preloadSegmenter();
    if (!ready || !segmenterInstance) {
      return { canvas: fallbackCanvas, removed: false };
    }

    const result = segmenterInstance.segment(fallbackCanvas);
    const masks = result.confidenceMasks;
    if (!masks || masks.length === 0) {
      result.close();
      return { canvas: fallbackCanvas, removed: false };
    }

    const maskW = masks[0].width;
    const maskH = masks[0].height;
    const count = maskW * maskH;

    // Gabungkan SEMUA kelas selain background (index 0):
    // 1=hair, 2=body-skin, 3=face-skin, 4=clothes, 5=others/accessories
    const fgLowRes = new Float32Array(count);
    if (masks.length > 1) {
      const classArrays = masks.map((m) => m.getAsFloat32Array());
      for (let i = 0; i < count; i++) {
        let fgSum = 0;
        for (let c = 1; c < classArrays.length; c++) {
          fgSum += classArrays[c][i] ?? 0;
        }
        fgLowRes[i] = Math.min(1, fgSum);
      }
    } else {
      // Cadangan bila hanya 1 mask tersedia
      const single = masks[0].getAsFloat32Array();
      for (let i = 0; i < count; i++) {
        fgLowRes[i] = Math.max(0, Math.min(1, single[i] ?? 0));
      }
    }

    result.close();

    // Perbesar mask ke resolusi foto secara halus (bilinear)
    const fgMask = upscaleMaskBilinear(fgLowRes, maskW, maskH, w, h);
    const rawPixels = fctx.getImageData(0, 0, w, h).data;

    const entry: CachedMask = {
      width: w,
      height: h,
      fgMask,
      rawPixels: new Uint8ClampedArray(rawPixels),
    };
    maskCache.set(dataUrl, entry);

    return {
      canvas: renderCutoutFromCache(entry, opts),
      removed: true,
    };
  } catch (err) {
    console.warn("Proses segmentasi gagal, memakai foto asli:", err);
    return { canvas: fallbackCanvas, removed: false };
  }
}

/**
 * Helper kompatibilitas untuk menghasilkan PNG data URL langsung.
 * Untuk mode satu frame, sebaiknya kirim foto mentah lewat WebRTC
 * lalu biarkan stripComposer melakukan segmentasi + penyetelan feather/erode live.
 */
export async function removeBackgroundFromDataUrl(
  dataUrl: string,
  opts: CutoutOptions = {}
): Promise<{ dataUrl: string; removed: boolean }> {
  const res = await segmentImageToCutoutCanvas(dataUrl, opts);
  return {
    dataUrl: res.canvas.toDataURL("image/png"),
    removed: res.removed,
  };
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
