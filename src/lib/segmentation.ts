"use client";

import type { ImageSegmenter } from "@mediapipe/tasks-vision";

export interface CutoutOptions {
  /** Radius kikis tepi dalam pixel (fractional didukung, disarankan 0.5-2 px) */
  erodePx?: number;
  /** Radius blur/feather tepi dalam pixel (disarankan 1-2.5 px) */
  featherPx?: number;
  /** Kuat penghilang pinggiran terang / halo putih (0..1) */
  defringeStrength?: number;
}

interface CachedMask {
  width: number;
  height: number;
  /** Mask foreground mentah 0..1 sudah diperbesar halus & snapped ke tepi gambar */
  fgMask: Float32Array;
  /** Mask khusus area rambut (class 1) untuk proteksi helai tipis */
  hairMask: Float32Array;
  /** Pixel RGBA asli foto */
  rawPixels: Uint8ClampedArray;
}

const WASM_CDN =
  "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304/wasm";
const MULTICLASS_MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/latest/selfie_multiclass_256x256.tflite";

let segmenterPromise: Promise<ImageSegmenter | null> | null = null;
let segmenterInstance: ImageSegmenter | null = null;

/** Cache mask per foto (dibatasi maks 16 foto agar RAM HP aman) */
const MAX_CACHE_ENTRIES = 16;
const maskCache = new Map<string, CachedMask>();

function setCacheEntry(key: string, entry: CachedMask) {
  if (maskCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = maskCache.keys().next().value;
    if (oldestKey) maskCache.delete(oldestKey);
  }
  maskCache.set(key, entry);
}

/**
 * Memuat model MediaPipe Image Segmenter `selfie_multiclass_256x256` lebih awal.
 * Kelas model:
 * 0 = background, 1 = hair, 2 = body-skin, 3 = face-skin, 4 = clothes, 5 = others/accessories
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
 * Perbesar mask (mis. 256×256) ke ukuran foto asli dengan interpolasi bilinear.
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
 * Box filter cepat O(N) separable (dipakai oleh Guided Filter & Feather).
 */
function boxFilter(
  src: Float32Array,
  w: number,
  h: number,
  radius: number
): Float32Array {
  const r = Math.max(0, Math.round(radius));
  if (r <= 0) return new Float32Array(src);

  const tmp = new Float32Array(w * h);
  const out = new Float32Array(w * h);

  // Horizontal pass
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let sum = 0;
    let count = 0;
    const maxInit = Math.min(w - 1, r);
    for (let x = 0; x <= maxInit; x++) {
      sum += src[row + x];
      count++;
    }
    for (let x = 0; x < w; x++) {
      tmp[row + x] = sum / count;
      const removeIdx = x - r;
      const addIdx = x + r + 1;
      if (removeIdx >= 0) {
        sum -= src[row + removeIdx];
        count--;
      }
      if (addIdx < w) {
        sum += src[row + addIdx];
        count++;
      }
    }
  }

  // Vertical pass
  for (let x = 0; x < w; x++) {
    let sum = 0;
    let count = 0;
    const maxInit = Math.min(h - 1, r);
    for (let y = 0; y <= maxInit; y++) {
      sum += tmp[y * w + x];
      count++;
    }
    for (let y = 0; y < h; y++) {
      out[y * w + x] = sum / count;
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

  return out;
}

/**
 * Edge-Aware Guided Filter (He et al.) menggunakan luminansi foto asli sebagai panduan.
 * Mengunci tepi mask 256×256 yang buram tepat ke tepi rambut, hijab, bahu, dan jari asli!
 */
function guidedFilterMask(
  mask: Float32Array,
  rawPixels: Uint8ClampedArray,
  w: number,
  h: number,
  radius = 4,
  eps = 0.0028
): Float32Array {
  const n = w * h;
  const guide = new Float32Array(n);
  const guideSq = new Float32Array(n);
  const guideMask = new Float32Array(n);

  for (let i = 0; i < n; i++) {
    const idx = i * 4;
    // Normalized luminance [0..1]
    const lum =
      (0.299 * rawPixels[idx] +
        0.587 * rawPixels[idx + 1] +
        0.114 * rawPixels[idx + 2]) /
      255;
    guide[i] = lum;
    guideSq[i] = lum * lum;
    guideMask[i] = lum * mask[i];
  }

  const meanI = boxFilter(guide, w, h, radius);
  const meanP = boxFilter(mask, w, h, radius);
  const meanII = boxFilter(guideSq, w, h, radius);
  const meanIP = boxFilter(guideMask, w, h, radius);

  const a = new Float32Array(n);
  const b = new Float32Array(n);

  for (let i = 0; i < n; i++) {
    const varI = meanII[i] - meanI[i] * meanI[i];
    const covIP = meanIP[i] - meanI[i] * meanP[i];
    const ai = covIP / (varI + eps);
    a[i] = ai;
    b[i] = meanP[i] - ai * meanI[i];
  }

  const meanA = boxFilter(a, w, h, radius);
  const meanB = boxFilter(b, w, h, radius);

  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const v = meanA[i] * guide[i] + meanB[i];
    out[i] = v < 0 ? 0 : v > 1 ? 1 : v;
  }
  return out;
}

/**
 * Erosi halus (supports fractional radius) menggunakan interpolasi antara mask asli
 * dan mask erosi integer agar kontur bahu & rambut tetap mulus, tidak kotak-kotak.
 */
function erodeMaskSoft(
  mask: Float32Array,
  w: number,
  h: number,
  radius: number
): Float32Array {
  if (radius <= 0.02) return mask;

  const rCeil = Math.ceil(radius);
  const rFloor = Math.floor(radius);
  const frac = radius - rFloor;

  const erodeInt = (input: Float32Array, r: number): Float32Array => {
    if (r <= 0) return input;
    const tmp = new Float32Array(w * h);
    const out = new Float32Array(w * h);

    for (let y = 0; y < h; y++) {
      const row = y * w;
      for (let x = 0; x < w; x++) {
        let minVal = 1;
        const x0 = Math.max(0, x - r);
        const x1 = Math.min(w - 1, x + r);
        for (let k = x0; k <= x1; k++) {
          const v = input[row + k];
          if (v < minVal) minVal = v;
        }
        tmp[row + x] = minVal;
      }
    }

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
  };

  const base = rFloor > 0 ? erodeInt(mask, rFloor) : mask;
  if (frac <= 0.02) return base;

  const fuller = erodeInt(mask, rCeil);
  const out = new Float32Array(w * h);
  for (let i = 0; i < out.length; i++) {
    out[i] = base[i] * (1 - frac) + fuller[i] * frac;
  }
  return out;
}

/**
 * Feather Gaussian-like (2-pass separable box filter) dengan dukungan nilai pecahan.
 */
function featherMaskSoft(
  mask: Float32Array,
  w: number,
  h: number,
  radius: number
): Float32Array {
  if (radius <= 0.05) return mask;

  const rFloor = Math.floor(radius);
  const rCeil = Math.ceil(radius);
  const frac = radius - rFloor;

  const blurPass = (r: number) => {
    if (r <= 0) return mask;
    return boxFilter(boxFilter(mask, w, h, r), w, h, r);
  };

  const low = blurPass(rFloor);
  if (frac <= 0.05) return low;
  const high = blurPass(rCeil);

  const out = new Float32Array(w * h);
  for (let i = 0; i < out.length; i++) {
    out[i] = low[i] * (1 - frac) + high[i] * frac;
  }
  return out;
}

/**
 * True Color Decontamination (FG/BG un-premultiply):
 * Memperkirakan warna dinding/background lokal di luar siluet lalu mengurangi bias warna
 * background dari tepi semi-transparan rambut, hijab, dan bahu sehingga halo putih hilang total.
 */
function decontaminateEdges(
  outData: Uint8ClampedArray,
  alphaMask: Float32Array,
  w: number,
  h: number,
  strength: number
) {
  if (strength <= 0.01) return;

  const fgRadius = 5;
  const bgRadius = 6;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      const a = alphaMask[p];
      if (a <= 0.02 || a >= 0.96) continue;

      let fgR = 0,
        fgG = 0,
        fgB = 0,
        fgW = 0;
      let bgR = 0,
        bgG = 0,
        bgB = 0,
        bgW = 0;

      const y0 = Math.max(0, y - bgRadius);
      const y1 = Math.min(h - 1, y + bgRadius);
      const x0 = Math.max(0, x - bgRadius);
      const x1 = Math.min(w - 1, x + bgRadius);

      for (let ny = y0; ny <= y1; ny++) {
        const dy = Math.abs(ny - y);
        const row = ny * w;
        for (let nx = x0; nx <= x1; nx++) {
          const dx = Math.abs(nx - x);
          const np = row + nx;
          const na = alphaMask[np];
          const idx = np * 4;

          if (na > 0.93 && dy <= fgRadius && dx <= fgRadius) {
            const wgt = na * na / (1 + (dx + dy) * 0.25);
            fgR += outData[idx] * wgt;
            fgG += outData[idx + 1] * wgt;
            fgB += outData[idx + 2] * wgt;
            fgW += wgt;
          } else if (na < 0.08) {
            const wgt = (1 - na) / (1 + (dx + dy) * 0.2);
            bgR += outData[idx] * wgt;
            bgG += outData[idx + 1] * wgt;
            bgB += outData[idx + 2] * wgt;
            bgW += wgt;
          }
        }
      }

      if (fgW <= 0) continue;

      const avgFgR = fgR / fgW;
      const avgFgG = fgG / fgW;
      const avgFgB = fgB / fgW;

      const idx = p * 4;
      const curR = outData[idx];
      const curG = outData[idx + 1];
      const curB = outData[idx + 2];

      // 1. Jika ada estimasi warna background lokal, hitung un-premultiply color: F = (C - (1-a)B)/a
      let cleanR = avgFgR;
      let cleanG = avgFgG;
      let cleanB = avgFgB;

      if (bgW > 0 && a > 0.14) {
        const avgBgR = bgR / bgW;
        const avgBgG = bgG / bgW;
        const avgBgB = bgB / bgW;

        const invA = Math.min(4.5, 1 / Math.max(0.22, a));
        const unR = Math.max(0, Math.min(255, (curR - (1 - a) * avgBgR) * invA));
        const unG = Math.max(0, Math.min(255, (curG - (1 - a) * avgBgG) * invA));
        const unB = Math.max(0, Math.min(255, (curB - (1 - a) * avgBgB) * invA));

        // Campur un-premultiplied (untuk detail natural) dengan warna interior FG (stabilisasi noise)
        cleanR = unR * 0.45 + avgFgR * 0.55;
        cleanG = unG * 0.45 + avgFgG * 0.55;
        cleanB = unB * 0.45 + avgFgB * 0.55;
      }

      // 2. Boost kuat bila piksel tepi jelas lebih terang dari interior (halo dinding putih)
      const edgeLum = 0.299 * curR + 0.587 * curG + 0.114 * curB;
      const innerLum = 0.299 * avgFgR + 0.587 * avgFgG + 0.114 * avgFgB;
      const haloBoost = edgeLum > innerLum + 14 ? 1.0 : 0.72;
      const blend = Math.min(1, strength * (1 - a * 0.65) * haloBoost);

      outData[idx] = Math.round(curR * (1 - blend) + cleanR * blend);
      outData[idx + 1] = Math.round(curG * (1 - blend) + cleanG * blend);
      outData[idx + 2] = Math.round(curB * (1 - blend) + cleanB * blend);
    }
  }
}

/**
 * Terapkan erode halus + kurva lembut (melindungi rambut) + feather + color decontamination
 * ke mask cache dan hasilkan canvas PNG cutout.
 */
function renderCutoutFromCache(
  cached: CachedMask,
  opts: CutoutOptions
): HTMLCanvasElement {
  const { width: w, height: h, fgMask, hairMask, rawPixels } = cached;
  const erodePx = opts.erodePx ?? 1;
  const featherPx = opts.featherPx ?? 1.5;
  const defringeStrength = opts.defringeStrength ?? 0.9;

  // Threshold adaptif: area rambut memakai batas lebih lembut supaya helai tidak hilang
  const refined = new Float32Array(w * h);
  for (let i = 0; i < fgMask.length; i++) {
    const hairFactor = Math.min(1, hairMask[i] * 1.4);
    const low = 0.36 - hairFactor * 0.12;
    const high = 0.74 - hairFactor * 0.08;
    refined[i] = smoothstep(low, high, fgMask[i]);
  }

  // Kurangi erosi sedikit di area rambut agar tidak mengikis poni/rambut tipis
  const erodedFull = erodeMaskSoft(refined, w, h, erodePx);
  const erodedSoft = erodeMaskSoft(refined, w, h, Math.max(0, erodePx * 0.38));

  const combined = new Float32Array(w * h);
  for (let i = 0; i < combined.length; i++) {
    const hMix = Math.min(1, hairMask[i] * 1.5);
    combined[i] = erodedFull[i] * (1 - hMix) + erodedSoft[i] * hMix;
  }

  const feathered = featherMaskSoft(combined, w, h, featherPx);

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const imgData = new ImageData(new Uint8ClampedArray(rawPixels), w, h);
  const d = imgData.data;

  for (let i = 0; i < feathered.length; i++) {
    const a = feathered[i];
    // Hapus noise alpha sangat kecil (< 0.025) supaya tidak ada kabut kotor di latar
    d[i * 4 + 3] = a < 0.025 ? 0 : Math.round(Math.min(1, a) * 255);
  }

  decontaminateEdges(d, feathered, w, h, defringeStrength);
  ctx.putImageData(imgData, 0, 0);
  return canvas;
}

/**
 * Jalankan segmentasi multiclass + edge-aware Guided Filter dan simpan mask mentahnya di cache.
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
    const hairLowRes = new Float32Array(count);

    if (masks.length > 1) {
      const classArrays = masks.map((m) => m.getAsFloat32Array());
      const bgArr = classArrays[0];
      const hairArr = classArrays[1];

      for (let i = 0; i < count; i++) {
        let fgSum = 0;
        for (let c = 1; c < classArrays.length; c++) {
          fgSum += classArrays[c][i] ?? 0;
        }
        const invBg = 1 - (bgArr[i] ?? 0);
        fgLowRes[i] = Math.min(1, Math.max(fgSum, invBg * 0.96));
        hairLowRes[i] = Math.max(0, Math.min(1, hairArr?.[i] ?? 0));
      }
    } else {
      const single = masks[0].getAsFloat32Array();
      for (let i = 0; i < count; i++) {
        fgLowRes[i] = Math.max(0, Math.min(1, single[i] ?? 0));
      }
    }

    result.close();

    const rawPixels = fctx.getImageData(0, 0, w, h).data;

    // 1. Perbesar mask ke resolusi foto secara halus (bilinear)
    const fgUpscaled = upscaleMaskBilinear(fgLowRes, maskW, maskH, w, h);
    const hairMask = upscaleMaskBilinear(hairLowRes, maskW, maskH, w, h);

    // 2. Edge-aware Guided Filter: kunci tepi mask tepat ke kontur foto asli
    const guidedFg = guidedFilterMask(fgUpscaled, rawPixels, w, h, 4, 0.0028);

    const entry: CachedMask = {
      width: w,
      height: h,
      fgMask: guidedFg,
      hairMask,
      rawPixels: new Uint8ClampedArray(rawPixels),
    };
    setCacheEntry(dataUrl, entry);

    return {
      canvas: renderCutoutFromCache(entry, opts),
      removed: true,
    };
  } catch (err) {
    console.warn("Proses segmentasi gagal, memakai foto asli:", err);
    return { canvas: fallbackCanvas, removed: false };
  }
}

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
