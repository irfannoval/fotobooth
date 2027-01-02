import { loadAdminCatalog } from "@/lib/adminStore";
import {
  DEFAULT_TUNING,
  getBackdropDef,
  getTemplateDef,
} from "@/lib/boothPresets";
import { detectEyesFromImage, median, type EyeMetrics } from "@/lib/faceAlign";
import { segmentImageToCutoutCanvas } from "@/lib/segmentation";
import type { BoothConfig, FilterPreset } from "@/types/booth";

const bgCache = new Map<string, HTMLImageElement>();

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

async function loadBackdropImage(src: string): Promise<HTMLImageElement | null> {
  if (bgCache.has(src)) return bgCache.get(src) ?? null;
  try {
    const img = await loadImage(src);
    bgCache.set(src, img);
    return img;
  } catch {
    return null;
  }
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: CanvasImageSource,
  srcW: number,
  srcH: number,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const imgRatio = srcW / Math.max(1, srcH);
  const boxRatio = w / Math.max(1, h);
  let sx = 0;
  let sy = 0;
  let sw = srcW;
  let sh = srcH;

  if (imgRatio > boxRatio) {
    sw = srcH * boxRatio;
    sx = (srcW - sw) / 2;
  } else {
    sh = srcW / boxRatio;
    sy = (srcH - sh) / 2;
  }

  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

/**
 * Safari-safe soft blur dengan downscale-upscale bilinear dua tahap.
 * Menghasilkan bokeh latar yang mulus di Chrome Android maupun Safari iPhone
 * tanpa bergantung pada ctx.filter.
 */
function drawBlurredCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  blurFactor = 10
) {
  const bw = Math.max(16, Math.round(w / blurFactor));
  const bh = Math.max(16, Math.round(h / blurFactor));

  const tmp = document.createElement("canvas");
  tmp.width = bw;
  tmp.height = bh;
  const tctx = tmp.getContext("2d");
  if (!tctx) {
    drawCoverImage(ctx, img, img.naturalWidth, img.naturalHeight, x, y, w, h);
    return;
  }

  tctx.imageSmoothingEnabled = true;
  tctx.imageSmoothingQuality = "high";
  drawCoverImage(tctx, img, img.naturalWidth, img.naturalHeight, 0, 0, bw, bh);

  // Tahap kedua untuk hasil bokeh lembut tanpa artefak kotak
  const tmp2 = document.createElement("canvas");
  tmp2.width = Math.max(24, Math.round(bw * 1.6));
  tmp2.height = Math.max(24, Math.round(bh * 1.6));
  const t2ctx = tmp2.getContext("2d");
  if (t2ctx) {
    t2ctx.imageSmoothingEnabled = true;
    t2ctx.imageSmoothingQuality = "high";
    t2ctx.drawImage(tmp, 0, 0, tmp2.width, tmp2.height);
  }

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(t2ctx ? tmp2 : tmp, x, y, w, h);
  ctx.restore();
}

interface RgbStats {
  r: number;
  g: number;
  b: number;
  lum: number;
}

/**
 * Hitung rata-rata warna & kecerahan dari area tengah latar belakang.
 */
function sampleBackdropStats(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number
): RgbStats {
  const sx = Math.round(x + w * 0.12);
  const sy = Math.round(y + h * 0.12);
  const sw = Math.max(1, Math.round(w * 0.76));
  const sh = Math.max(1, Math.round(h * 0.76));
  const data = ctx.getImageData(sx, sy, sw, sh).data;

  let sr = 0,
    sg = 0,
    sb = 0,
    count = 0;
  const step = Math.max(4, Math.floor((sw * sh) / 900)) * 4;

  for (let i = 0; i < data.length; i += step) {
    sr += data[i];
    sg += data[i + 1];
    sb += data[i + 2];
    count++;
  }

  if (count === 0) return { r: 160, g: 150, b: 140, lum: 152 };
  const r = sr / count;
  const g = sg / count;
  const b = sb / count;
  return { r, g, b, lum: 0.299 * r + 0.587 * g + 0.114 * b };
}

/**
 * Sampling kecerahan & warna di AREA WAJAH (berdasarkan mata dari FaceDetector)
 * agar warna baju hitam / hijab putih tidak mengacaukan perhitungan eksposur wajah!
 */
function sampleFaceRegionStats(
  canvas: HTMLCanvasElement,
  eyes: EyeMetrics | null
): RgbStats {
  const ctx = canvas.getContext("2d");
  if (!ctx) return { r: 155, g: 138, b: 126, lum: 142 };

  const w = canvas.width;
  const h = canvas.height;

  // Gunakan kotak wajah di bawah garis mata bila deteksi tersedia
  let sx = Math.round(w * 0.28);
  let sy = Math.round(h * 0.22);
  let sw = Math.round(w * 0.44);
  let sh = Math.round(h * 0.36);

  if (eyes) {
    const faceR = eyes.eyeDistance * 0.95;
    sx = Math.max(0, Math.round(eyes.eyeCenterX - faceR));
    sy = Math.max(0, Math.round(eyes.eyeCenterY - faceR * 0.25));
    sw = Math.min(w - sx, Math.max(16, Math.round(faceR * 2)));
    sh = Math.min(h - sy, Math.max(16, Math.round(faceR * 1.9)));
  }

  const data = ctx.getImageData(sx, sy, sw, sh).data;
  let sr = 0,
    sg = 0,
    sb = 0,
    count = 0;

  for (let i = 0; i < data.length; i += 16) {
    if (data[i + 3] < 210) continue;
    const r = data[i],
      g = data[i + 1],
      b = data[i + 2];
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    // Abaikan bayangan sangat pekat (rambut hitam) atau pantulan flash ekstrem
    if (lum < 35 || lum > 242) continue;
    sr += r;
    sg += g;
    sb += b;
    count++;
  }

  if (count < 10) {
    return { r: 155, g: 138, b: 126, lum: 142 };
  }
  const r = sr / count;
  const g = sg / count;
  const b = sb / count;
  return { r, g, b, lum: 0.299 * r + 0.587 * g + 0.114 * b };
}

/**
 * Harmonisasi warna, kecerahan, white balance, dan kontras subjek secara cerdas:
 * 1. Menyamakan eksposur WAJAH kedua orang ke target bersama (cross-person matching)
 * 2. Menyesuaikan ambient white balance secara halus ke latar belakang
 * 3. Mengaplikasikan light wrap lembut pada tepi siluet agar tidak terlihat seperti stiker
 */
function harmonizeSubjectCanvas(
  srcCanvas: HTMLCanvasElement,
  subjStats: RgbStats,
  targetFaceLum: number,
  bgStats: RgbStats,
  opts: {
    harmonize: number;
    lightWrap: number;
    contrast: number;
    warmth: number;
    isNoBg: boolean;
  }
): HTMLCanvasElement {
  const w = srcCanvas.width;
  const h = srcCanvas.height;
  const out = document.createElement("canvas");
  out.width = w;
  out.height = h;
  const ctx = out.getContext("2d");
  if (!ctx) return srcCanvas;

  ctx.drawImage(srcCanvas, 0, 0);

  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;

  // Hitung faktor kecerahan ke target bersama (dijaga aman agar kulit tetap hidup)
  const hAmt = Math.max(0, Math.min(1, opts.harmonize));
  const rawLumRatio = targetFaceLum / Math.max(55, subjStats.lum);
  const clampedLumRatio = Math.max(0.8, Math.min(1.25, rawLumRatio));
  const lumRatio = 1 + (clampedLumRatio - 1) * hAmt;

  // White balance shift halus ke ambient latar (skip jika tanpa BG)
  const bgAvg = Math.max(1, (bgStats.r + bgStats.g + bgStats.b) / 3);
  const wbStrength = opts.isNoBg ? 0 : 0.26 * hAmt;
  const gainR = Math.max(
    0.88,
    Math.min(1.16, 1 + (bgStats.r / bgAvg - 1) * wbStrength + opts.warmth * 0.28)
  );
  const gainG = Math.max(
    0.92,
    Math.min(1.1, 1 + (bgStats.g / bgAvg - 1) * wbStrength + opts.warmth * 0.06)
  );
  const gainB = Math.max(
    0.84,
    Math.min(1.16, 1 + (bgStats.b / bgAvg - 1) * wbStrength - opts.warmth * 0.28)
  );

  const c = Math.max(0.75, Math.min(1.35, opts.contrast));

  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;

    let r = d[i] * lumRatio * gainR;
    let g = d[i + 1] * lumRatio * gainG;
    let b = d[i + 2] * lumRatio * gainB;

    // Gentle S-curve contrast centered on mid-tone
    r = (r - 128) * c + 128;
    g = (g - 128) * c + 128;
    b = (b - 128) * c + 128;

    // Light wrap halus pada piksel tepi semi-transparan agar menyatu dengan cahaya latar
    const a = d[i + 3] / 255;
    if (!opts.isNoBg && opts.lightWrap > 0.01 && a > 0.05 && a < 0.92) {
      const wrapMix = (1 - a) * opts.lightWrap * 0.55;
      r = r * (1 - wrapMix) + bgStats.r * wrapMix;
      g = g * (1 - wrapMix) + bgStats.g * wrapMix;
      b = b * (1 - wrapMix) + bgStats.b * wrapMix;
    }

    d[i] = r < 0 ? 0 : r > 255 ? 255 : Math.round(r);
    d[i + 1] = g < 0 ? 0 : g > 255 ? 255 : Math.round(g);
    d[i + 2] = b < 0 ? 0 : b > 255 ? 255 : Math.round(b);
  }

  ctx.putImageData(imgData, 0, 0);

  // Inner soft rim glow (Ambient Light Wrap 2-pass) agar siluet rambut/bahu menyatu dengan latar
  if (!opts.isNoBg && opts.lightWrap > 0.04) {
    const rimCanvas = document.createElement("canvas");
    rimCanvas.width = w;
    rimCanvas.height = h;
    const rctx = rimCanvas.getContext("2d");
    if (rctx) {
      // Buat siluet terbalik (bagian luar di sekitar tepi)
      rctx.fillStyle = `rgb(${Math.round(bgStats.r)}, ${Math.round(
        bgStats.g
      )}, ${Math.round(bgStats.b)})`;
      rctx.fillRect(0, 0, w, h);
      rctx.globalCompositeOperation = "destination-out";
      rctx.drawImage(out, 0, 0);

      // Gambar rim tipis masuk ke dalam tepi subjek (source-atop)
      ctx.save();
      ctx.globalCompositeOperation = "source-atop";
      ctx.globalAlpha = Math.min(0.45, opts.lightWrap * 0.42);
      // Offset 4 arah kecil agar Safari juga mendapat light wrap merata tanpa ctx.filter
      const o = Math.max(1, Math.round(Math.min(w, h) * 0.006));
      ctx.drawImage(rimCanvas, -o, 0);
      ctx.drawImage(rimCanvas, o, 0);
      ctx.drawImage(rimCanvas, 0, -o);
      ctx.drawImage(rimCanvas, 0, o);
      ctx.restore();
    }
  }

  return out;
}

/**
 * Terapkan filter strip (normal/warm/bw/vintage/soft) per piksel di area slot.
 * Dipakai agar Chrome Android & Safari iPhone menghasilkan warna yang 100% IDENTIK.
 */
function applyFilterPresetPixels(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  filter: FilterPreset
) {
  if (filter === "normal") return;

  const rx = Math.max(0, Math.round(x));
  const ry = Math.max(0, Math.round(y));
  const rw = Math.min(ctx.canvas.width - rx, Math.round(w));
  const rh = Math.min(ctx.canvas.height - ry, Math.round(h));
  if (rw <= 0 || rh <= 0) return;

  const imgData = ctx.getImageData(rx, ry, rw, rh);
  const d = imgData.data;

  for (let i = 0; i < d.length; i += 4) {
    let r = d[i];
    let g = d[i + 1];
    let b = d[i + 2];

    if (filter === "bw") {
      const gray = 0.299 * r + 0.587 * g + 0.114 * b;
      const v = (gray - 128) * 1.12 + 130;
      r = g = b = v;
    } else if (filter === "warm") {
      // Sepia ringan + saturasi hangat + brightness lembut
      const sr = r * 0.88 + g * 0.16 + b * 0.04;
      const sg = r * 0.06 + g * 0.89 + b * 0.04;
      const sb = r * 0.04 + g * 0.08 + b * 0.78;
      r = (sr - 128) * 1.03 + 131;
      g = (sg - 128) * 1.03 + 130;
      b = (sb - 128) * 1.02 + 127;
    } else if (filter === "vintage") {
      const sr = r * 0.82 + g * 0.22 + b * 0.08;
      const sg = r * 0.1 + g * 0.8 + b * 0.08;
      const sb = r * 0.08 + g * 0.14 + b * 0.68;
      r = (sr - 128) * 0.92 + 126;
      g = (sg - 128) * 0.92 + 124;
      b = (sb - 128) * 0.9 + 122;
    } else if (filter === "soft") {
      r = (r - 128) * 0.91 + 135;
      g = (g - 128) * 0.91 + 135;
      b = (b - 128) * 0.91 + 136;
    }

    d[i] = r < 0 ? 0 : r > 255 ? 255 : Math.round(r);
    d[i + 1] = g < 0 ? 0 : g > 255 ? 255 : Math.round(g);
    d[i + 2] = b < 0 ? 0 : b > 255 ? 255 : Math.round(b);
  }

  ctx.putImageData(imgData, rx, ry);
}

async function drawBackdrop(
  ctx: CanvasRenderingContext2D,
  backdropId: BoothConfig["backdrop"],
  x: number,
  y: number,
  w: number,
  h: number
): Promise<RgbStats> {
  if (backdropId === "none") {
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(x, y, w, h);
    return { r: 245, g: 245, b: 245, lum: 245 };
  }

  const customCatalog =
    typeof window !== "undefined" ? loadAdminCatalog() : undefined;
  const preset = getBackdropDef(backdropId, customCatalog?.backgrounds);

  if (preset.imageSrc) {
    const bgImg = await loadBackdropImage(preset.imageSrc);
    if (bgImg) {
      drawBlurredCover(ctx, bgImg, x, y, w, h, 9);

      // Vignette lembut agar kedua orang menonjol alami
      ctx.save();
      const vig = ctx.createRadialGradient(
        x + w * 0.5,
        y + h * 0.45,
        w * 0.16,
        x + w * 0.5,
        y + h * 0.5,
        Math.max(w, h) * 0.72
      );
      vig.addColorStop(0, "rgba(0,0,0,0)");
      vig.addColorStop(1, "rgba(18,12,10,0.24)");
      ctx.fillStyle = vig;
      ctx.fillRect(x, y, w, h);
      ctx.restore();

      return sampleBackdropStats(ctx, x, y, w, h);
    }
  }

  const grad = ctx.createLinearGradient(x, y, x + w, y + h);
  grad.addColorStop(0, preset.colors[0]);
  if (preset.colors[2]) {
    grad.addColorStop(0.55, preset.colors[1]);
    grad.addColorStop(1, preset.colors[2]);
  } else {
    grad.addColorStop(1, preset.colors[1]);
  }
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);
  return sampleBackdropStats(ctx, x, y, w, h);
}

/**
 * Gambar satu orang di posisi & skala yang sudah disamakan berdasarkan garis mata
 * serta menempel rapi ke tepi bawah slot (tidak melayang) + bayangan 2 lapis lembut.
 */
function drawAlignedPerson(
  ctx: CanvasRenderingContext2D,
  personCanvas: HTMLCanvasElement,
  eyes: EyeMetrics | null,
  sharedScale: number,
  slotX: number,
  slotY: number,
  slotW: number,
  slotH: number,
  anchorXRatio: number,
  targetEyeLineY: number,
  shadowOffsetX: number,
  withShadow: boolean
) {
  const pw = personCanvas.width;
  const ph = personCanvas.height;

  const dw = pw * sharedScale;
  const dh = ph * sharedScale;

  const eyeX = eyes ? eyes.eyeCenterX * sharedScale : dw * 0.5;
  const eyeY = eyes ? eyes.eyeCenterY * sharedScale : dh * 0.4;

  const anchorX = slotX + slotW * anchorXRatio;
  const dx = anchorX - eyeX;

  let dy = targetEyeLineY - eyeY;
  const slotBottom = slotY + slotH;
  if (dy + dh < slotBottom + 2) {
    dy = slotBottom + 2 - dh;
  }

  if (withShadow) {
    // Bayangan ambient lebar
    ctx.save();
    ctx.shadowColor = "rgba(18, 12, 10, 0.26)";
    ctx.shadowBlur = Math.round(slotW * 0.065);
    ctx.shadowOffsetX = shadowOffsetX;
    ctx.shadowOffsetY = Math.round(slotH * 0.018);
    ctx.drawImage(personCanvas, dx, dy, dw, dh);
    ctx.restore();

    // Bayangan kontak lebih rapat agar terlihat berpijak di latar yang sama
    ctx.save();
    ctx.shadowColor = "rgba(15, 10, 8, 0.30)";
    ctx.shadowBlur = Math.round(slotW * 0.022);
    ctx.shadowOffsetX = Math.round(shadowOffsetX * 0.5);
    ctx.shadowOffsetY = Math.round(slotH * 0.008);
    ctx.drawImage(personCanvas, dx, dy, dw, dh);
    ctx.restore();
  }

  ctx.drawImage(personCanvas, dx, dy, dw, dh);
}

export async function composeStrip(
  hostPhotos: string[],
  guestPhotos: string[],
  config: BoothConfig,
  options?: { solo?: boolean }
): Promise<string> {
  const isSolo = Boolean(options?.solo);
  const customCatalog =
    typeof window !== "undefined" ? loadAdminCatalog() : undefined;
  const template = getTemplateDef(config.layout, customCatalog?.frames);
  const tuning = { ...DEFAULT_TUNING, ...(config.tuning ?? {}) };

  const canvas = document.createElement("canvas");
  canvas.width = template.width;
  canvas.height = template.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context tidak tersedia");

  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const validHostSrcs = hostPhotos.slice(0, template.shots);
  const validGuestSrcs = guestPhotos.slice(0, template.shots);

  const [overlayImg, hostImgs, guestImgs] = await Promise.all([
    loadImage(template.overlaySrc),
    Promise.all(
      validHostSrcs.map((src) =>
        src ? loadImage(src).catch(() => null) : Promise.resolve(null)
      )
    ),
    Promise.all(
      validGuestSrcs.map((src) =>
        src ? loadImage(src).catch(() => null) : Promise.resolve(null)
      )
    ),
  ]);

  if (template.slotMode === "dual-column") {
    const leftSlots = template.leftSlots ?? [];
    const rightSlots = template.rightSlots ?? [];
    const bleed = 3;

    for (let i = 0; i < template.shots; i++) {
      const lSlot = leftSlots[i];
      if (lSlot) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(
          lSlot.x - bleed,
          lSlot.y - bleed,
          lSlot.w + bleed * 2,
          lSlot.h + bleed * 2
        );
        ctx.clip();
        await drawBackdrop(
          ctx,
          config.backdrop,
          lSlot.x - bleed,
          lSlot.y - bleed,
          lSlot.w + bleed * 2,
          lSlot.h + bleed * 2
        );
        const img = hostImgs[i];
        if (img) {
          drawCoverImage(
            ctx,
            img,
            img.naturalWidth,
            img.naturalHeight,
            lSlot.x - bleed,
            lSlot.y - bleed,
            lSlot.w + bleed * 2,
            lSlot.h + bleed * 2
          );
        }
        applyFilterPresetPixels(
          ctx,
          lSlot.x - bleed,
          lSlot.y - bleed,
          lSlot.w + bleed * 2,
          lSlot.h + bleed * 2,
          config.filter
        );
        ctx.restore();
      }

      const rSlot = rightSlots[i];
      if (rSlot) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(
          rSlot.x - bleed,
          rSlot.y - bleed,
          rSlot.w + bleed * 2,
          rSlot.h + bleed * 2
        );
        ctx.clip();
        await drawBackdrop(
          ctx,
          config.backdrop,
          rSlot.x - bleed,
          rSlot.y - bleed,
          rSlot.w + bleed * 2,
          rSlot.h + bleed * 2
        );
        const img = isSolo ? hostImgs[i] : guestImgs[i];
        if (img) {
          drawCoverImage(
            ctx,
            img,
            img.naturalWidth,
            img.naturalHeight,
            rSlot.x - bleed,
            rSlot.y - bleed,
            rSlot.w + bleed * 2,
            rSlot.h + bleed * 2
          );
        }
        applyFilterPresetPixels(
          ctx,
          rSlot.x - bleed,
          rSlot.y - bleed,
          rSlot.w + bleed * 2,
          rSlot.h + bleed * 2,
          config.filter
        );
        ctx.restore();
      }
    }
  } else {
    const slots = template.slots ?? [];
    const bleed = 2;

    if (config.mode === "single") {
      const cutoutOpts = {
        erodePx: tuning.erodePx,
        featherPx: tuning.featherPx,
        defringeStrength: tuning.defringe,
      };

      const loadRawCutout = async (src: string) => {
        if (!src) return null;
        if (src.startsWith("data:image/svg+xml")) {
          const img = await loadImage(src).catch(() => null);
          if (!img) return null;
          const c = document.createElement("canvas");
          c.width = img.naturalWidth || img.width;
          c.height = img.naturalHeight || img.height;
          c.getContext("2d")?.drawImage(img, 0, 0);
          return { canvas: c, removed: true };
        }
        return segmentImageToCutoutCanvas(src, cutoutOpts).catch(() => null);
      };

      const [hostCutouts, guestCutouts, hostEyesList, guestEyesList] =
        await Promise.all([
          Promise.all(validHostSrcs.map(loadRawCutout)),
          Promise.all(isSolo ? [] : validGuestSrcs.map(loadRawCutout)),
          Promise.all(
            hostImgs.map((img, i) =>
              img &&
              validHostSrcs[i] &&
              !validHostSrcs[i].startsWith("data:image/svg+xml")
                ? detectEyesFromImage(img, validHostSrcs[i])
                : Promise.resolve(null)
            )
          ),
          Promise.all(
            isSolo
              ? []
              : guestImgs.map((img, i) =>
                  img &&
                  validGuestSrcs[i] &&
                  !validGuestSrcs[i].startsWith("data:image/svg+xml")
                    ? detectEyesFromImage(img, validGuestSrcs[i])
                    : Promise.resolve(null)
                )
          ),
        ]);

      const refSlot = slots[0];
      const slotW = refSlot.w + bleed * 2;
      const slotH = refSlot.h + bleed * 2;
      const targetEyeDist = slotW * 0.122 * tuning.scale;

      const hostEyeDists = hostEyesList
        .map((e) => e?.eyeDistance)
        .filter((d): d is number => Boolean(d && d > 0));
      const guestEyeDists = guestEyesList
        .map((e) => e?.eyeDistance)
        .filter((d): d is number => Boolean(d && d > 0));

      const hostMedianEyeDist = median(hostEyeDists);
      const guestMedianEyeDist = median(guestEyeDists);

      const defaultScaleFor = (c: HTMLCanvasElement | null) =>
        c ? (slotH / Math.max(1, c.height)) * 0.98 * tuning.scale : 1;

      const clampScale = (s: number, c: HTMLCanvasElement | null) => {
        if (!c) return s;
        const minS = (slotH / Math.max(1, c.height)) * 0.7;
        const maxS = (slotW / Math.max(1, c.width)) * 1.55;
        return Math.max(minS, Math.min(maxS, s));
      };

      const hostSharedScale = hostMedianEyeDist
        ? clampScale(
            targetEyeDist / hostMedianEyeDist,
            hostCutouts.find(Boolean)?.canvas ?? null
          )
        : defaultScaleFor(hostCutouts.find(Boolean)?.canvas ?? null);

      const guestSharedScale = guestMedianEyeDist
        ? clampScale(
            targetEyeDist / guestMedianEyeDist,
            guestCutouts.find(Boolean)?.canvas ?? null
          )
        : defaultScaleFor(guestCutouts.find(Boolean)?.canvas ?? null);

      const isNoBg = config.backdrop === "none";

      for (let i = 0; i < template.shots; i++) {
        const slot = slots[i];
        if (!slot) continue;
        const sx = slot.x - bleed;
        const sy = slot.y - bleed;
        const sw = slot.w + bleed * 2;
        const sh = slot.h + bleed * 2;

        ctx.save();
        ctx.beginPath();
        ctx.rect(sx, sy, sw, sh);
        ctx.clip();

        const bgStats = await drawBackdrop(ctx, config.backdrop, sx, sy, sw, sh);

        const targetEyeLineY = sy + sh * (0.4 + tuning.eyeLineOffset);
        const leftAnchor = Math.max(
          0.18,
          Math.min(0.42, 0.29 - tuning.horizontalOffset)
        );
        const rightAnchor = Math.max(
          0.58,
          Math.min(0.82, 0.71 + tuning.horizontalOffset)
        );

        const hCut = hostCutouts[i]?.canvas ?? null;
        const gCut = isSolo ? null : (guestCutouts[i]?.canvas ?? null);

        // Sampling kecerahan di AREA WAJAH (bukan baju/hijab)
        const hFaceStats = hCut
          ? sampleFaceRegionStats(hCut, hostEyesList[i] ?? null)
          : null;
        const gFaceStats = gCut
          ? sampleFaceRegionStats(gCut, guestEyesList[i] ?? null)
          : null;

        // Target kecerahan bersama untuk kedua wajah (rata-rata berdua + sedikit bias latar)
        let targetFaceLum = 152;
        if (hFaceStats && gFaceStats) {
          const pairAvg = (hFaceStats.lum + gFaceStats.lum) / 2;
          const bgInfluence = isNoBg ? 0 : 0.22;
          const clampedBg = Math.max(115, Math.min(185, bgStats.lum));
          targetFaceLum = pairAvg * (1 - bgInfluence) + clampedBg * bgInfluence;
        } else if (hFaceStats) {
          const bgInfluence = isNoBg ? 0 : 0.22;
          const clampedBg = Math.max(115, Math.min(185, bgStats.lum));
          targetFaceLum =
            hFaceStats.lum * (1 - bgInfluence) + clampedBg * bgInfluence;
        }

        const drawHost = () => {
          if (!hCut || !hFaceStats) return;
          const prepared = harmonizeSubjectCanvas(
            hCut,
            hFaceStats,
            targetFaceLum,
            bgStats,
            {
              harmonize: tuning.harmonize,
              lightWrap: tuning.lightWrap,
              contrast: tuning.contrast,
              warmth: tuning.warmth,
              isNoBg,
            }
          );
          drawAlignedPerson(
            ctx,
            prepared,
            hostEyesList[i] ?? null,
            hostSharedScale,
            sx,
            sy,
            sw,
            sh,
            isSolo ? 0.5 : leftAnchor,
            targetEyeLineY,
            Math.round(sw * 0.012),
            !isNoBg
          );
        };

        const drawGuest = () => {
          if (!gCut || !gFaceStats) return;
          const prepared = harmonizeSubjectCanvas(
            gCut,
            gFaceStats,
            targetFaceLum,
            bgStats,
            {
              harmonize: tuning.harmonize,
              lightWrap: tuning.lightWrap,
              contrast: tuning.contrast,
              warmth: tuning.warmth,
              isNoBg,
            }
          );
          drawAlignedPerson(
            ctx,
            prepared,
            guestEyesList[i] ?? null,
            guestSharedScale,
            sx,
            sy,
            sw,
            sh,
            rightAnchor,
            targetEyeLineY,
            -Math.round(sw * 0.012),
            !isNoBg
          );
        };

        if (isSolo) {
          drawHost();
        } else if (tuning.frontLayer === "left") {
          drawGuest();
          drawHost();
        } else {
          drawHost();
          drawGuest();
        }

        // Terapkan filter warna seragam ke latar + kedua subjek sekaligus (Safari-safe)
        applyFilterPresetPixels(ctx, sx, sy, sw, sh, config.filter);
        ctx.restore();
      }
    } else {
      // Mode Split kiri-kanan klasik
      for (let i = 0; i < template.shots; i++) {
        const slot = slots[i];
        if (!slot) continue;
        const sx = slot.x - bleed;
        const sy = slot.y - bleed;
        const sw = slot.w + bleed * 2;
        const sh = slot.h + bleed * 2;

        ctx.save();
        ctx.beginPath();
        ctx.rect(sx, sy, sw, sh);
        ctx.clip();

        await drawBackdrop(ctx, config.backdrop, sx, sy, sw, sh);

        if (isSolo) {
          const hostImg = hostImgs[i];
          if (hostImg) {
            drawCoverImage(
              ctx,
              hostImg,
              hostImg.naturalWidth,
              hostImg.naturalHeight,
              sx,
              sy,
              sw,
              sh
            );
          }
        } else {
          const halfW = sw / 2;
          const hostImg = hostImgs[i];
          const guestImg = guestImgs[i];
          if (hostImg) {
            drawCoverImage(
              ctx,
              hostImg,
              hostImg.naturalWidth,
              hostImg.naturalHeight,
              sx,
              sy,
              halfW,
              sh
            );
          }
          if (guestImg) {
            drawCoverImage(
              ctx,
              guestImg,
              guestImg.naturalWidth,
              guestImg.naturalHeight,
              sx + halfW,
              sy,
              halfW,
              sh
            );
          }

          ctx.fillStyle = template.dividerColor ?? "#2B2118";
          ctx.fillRect(sx + halfW - 1.5, sy, 3, sh);
        }

        applyFilterPresetPixels(ctx, sx, sy, sw, sh, config.filter);
        ctx.restore();
      }
    }
  }

  // Gambar PNG template transparan DI ATAS foto supaya semua stiker, border, dan teks tetap tajam di depan!
  ctx.drawImage(overlayImg, 0, 0, canvas.width, canvas.height);

  // Tampilkan Nama & Kota dinamis sesuai karakter masing-masing template
  const hName = (config.hostName.trim() || "Aku").toUpperCase();
  const gName = isSolo ? hName : (config.guestName.trim() || "Kamu").toUpperCase();
  const hCity = (config.hostCity.trim() || "Jakarta").toUpperCase();
  const gCity = isSolo ? "" : (config.guestCity.trim() || "Bandung").toUpperCase();
  const pairLabel = isSolo ? hName : `${hName} & ${gName}`;
  const cityLabel = isSolo ? hCity : `${hCity} · ${gCity}`;
  const routeLabel = isSolo ? `${hCity}  ·  SOLO` : `${hCity}  ✈  ${gCity}`;

  if (template.id === "ldr-air") {
    const navy = "#033276";
    const paperBg = "#EAF2FA";

    ctx.fillStyle = navy;
    ctx.fillRect(24, 214, 128, 66);
    ctx.fillRect(690, 214, 128, 66);

    ctx.fillStyle = "#FFFFFF";
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.font = '700 23px "Space Mono", ui-monospace, monospace';
    drawFittedText(ctx, hName, 28, 224, 120);
    drawFittedText(ctx, gName, 694, 224, 120);

    ctx.fillStyle = paperBg;
    ctx.fillRect(110, 1858, 450, 38);
    ctx.fillRect(776, 1858, 450, 38);

    ctx.fillStyle = navy;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = '600 21px "Plus Jakarta Sans", system-ui, sans-serif';
    drawFittedCenteredText(ctx, routeLabel, 335, 1877, 430);
    drawFittedCenteredText(ctx, routeLabel, 1001, 1877, 430);
  } else if (template.id === "theater-show") {
    ctx.fillStyle = "#FFF5EC";
    ctx.fillRect(108, 1698, 582, 42);

    const caption = `${pairLabel}  ★  ${cityLabel}`;
    ctx.fillStyle = "#5B1214";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = '600 21px "Fraunces", Georgia, serif';
    drawFittedCenteredText(ctx, caption, 399, 1719, 558);
  } else if (template.id === "airmail") {
    ctx.fillStyle = "#1D3C6A";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = '700 26px "Plus Jakarta Sans", system-ui, sans-serif';
    drawFittedCenteredText(ctx, pairLabel, 685, 1790, 390);
    ctx.fillStyle = "#B83037";
    ctx.font = '600 20px "Space Mono", ui-monospace, monospace';
    drawFittedCenteredText(ctx, routeLabel, 685, 1826, 390);
  } else if (template.id === "spiderman") {
    ctx.fillStyle = "#FFFFFF";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = '700 24px "Plus Jakarta Sans", system-ui, sans-serif';
    drawFittedCenteredText(
      ctx,
      `${pairLabel}  ·  ${cityLabel}`,
      562,
      1654,
      610
    );
  } else if (template.id === "polaroid-film") {
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = '700 22px "Space Mono", ui-monospace, monospace';
    drawFittedCenteredText(ctx, pairLabel, 562, 1938, 600);
    ctx.font = '400 16px "Space Mono", ui-monospace, monospace';
    ctx.fillStyle = "rgba(255,255,255,0.78)";
    drawFittedCenteredText(ctx, cityLabel, 562, 1966, 600);
  }

  return canvas.toDataURL("image/png", 0.96);
}

function drawFittedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number
) {
  ctx.fillText(text, x, y, maxWidth);
}

function drawFittedCenteredText(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  y: number,
  maxWidth: number
) {
  ctx.fillText(text, centerX, y, maxWidth);
}
