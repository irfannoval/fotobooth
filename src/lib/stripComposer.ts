import {
  BACKDROP_PRESETS,
  DEFAULT_TUNING,
  getFilterCss,
  getTemplateDef,
} from "@/lib/boothPresets";
import { detectEyesFromImage, median, type EyeMetrics } from "@/lib/faceAlign";
import { segmentImageToCutoutCanvas } from "@/lib/segmentation";
import type { BoothConfig } from "@/types/booth";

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

  let sr = 0;
  let sg = 0;
  let sb = 0;
  let count = 0;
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
 * Hitung rata-rata warna & kecerahan hanya dari piksel solid (opaque) subjek.
 */
function sampleSubjectStats(canvas: HTMLCanvasElement): RgbStats {
  const ctx = canvas.getContext("2d");
  if (!ctx) return { r: 150, g: 140, b: 130, lum: 142 };
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;

  let sr = 0;
  let sg = 0;
  let sb = 0;
  let count = 0;
  const step = Math.max(4, Math.floor((canvas.width * canvas.height) / 1400)) * 4;

  for (let i = 0; i < data.length; i += step) {
    if (data[i + 3] < 200) continue;
    sr += data[i];
    sg += data[i + 1];
    sb += data[i + 2];
    count++;
  }

  if (count === 0) return { r: 150, g: 140, b: 130, lum: 142 };
  const r = sr / count;
  const g = sg / count;
  const b = sb / count;
  return { r, g, b, lum: 0.299 * r + 0.587 * g + 0.114 * b };
}

/**
 * Samakan kecerahan dan white balance subjek secara halus ke warna ambient latar.
 * Blend dibuat lembut (max ~32%) supaya warna kulit tetap natural dan sehat.
 */
function matchSubjectLighting(
  srcCanvas: HTMLCanvasElement,
  bgStats: RgbStats
): HTMLCanvasElement {
  const w = srcCanvas.width;
  const h = srcCanvas.height;
  const out = document.createElement("canvas");
  out.width = w;
  out.height = h;
  const ctx = out.getContext("2d");
  if (!ctx) return srcCanvas;

  ctx.drawImage(srcCanvas, 0, 0);
  const subj = sampleSubjectStats(out);

  // Target kecerahan lembut (sedikit lebih terang daripada latar agar wajah tetap hidup)
  const targetLum = Math.max(105, Math.min(205, bgStats.lum * 0.65 + subj.lum * 0.35));
  const lumRatio = Math.max(0.84, Math.min(1.18, targetLum / Math.max(45, subj.lum)));

  // White balance shift dari warna latar (sangat halus)
  const bgAvg = Math.max(1, (bgStats.r + bgStats.g + bgStats.b) / 3);
  const wbStrength = 0.22;
  const gainR = Math.max(0.9, Math.min(1.12, 1 + (bgStats.r / bgAvg - 1) * wbStrength));
  const gainG = Math.max(0.92, Math.min(1.08, 1 + (bgStats.g / bgAvg - 1) * wbStrength));
  const gainB = Math.max(0.88, Math.min(1.12, 1 + (bgStats.b / bgAvg - 1) * wbStrength));

  const mR = lumRatio * gainR;
  const mG = lumRatio * gainG;
  const mB = lumRatio * gainB;

  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    d[i] = Math.min(255, Math.max(0, Math.round(d[i] * mR)));
    d[i + 1] = Math.min(255, Math.max(0, Math.round(d[i + 1] * mG)));
    d[i + 2] = Math.min(255, Math.max(0, Math.round(d[i + 2] * mB)));
  }
  ctx.putImageData(imgData, 0, 0);
  return out;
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
    // Mode Tanpa Background: biarkan bersih polos putih tanpa blur/vignette
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(x, y, w, h);
    return { r: 245, g: 245, b: 245, lum: 245 };
  }

  const preset =
    BACKDROP_PRESETS.find((b) => b.id === backdropId) ?? BACKDROP_PRESETS[0];

  if (preset.imageSrc) {
    const bgImg = await loadBackdropImage(preset.imageSrc);
    if (bgImg) {
      ctx.save();
      // Blur ringan agar depth-of-field foto terlihat alami seperti kamera asli
      ctx.filter = "blur(4px)";
      const pad = 12;
      drawCoverImage(
        ctx,
        bgImg,
        bgImg.naturalWidth,
        bgImg.naturalHeight,
        x - pad,
        y - pad,
        w + pad * 2,
        h + pad * 2
      );
      ctx.restore();

      // Subtle vignette lembut supaya fokus mata tetap ke kedua orang
      ctx.save();
      const vig = ctx.createRadialGradient(
        x + w * 0.5,
        y + h * 0.48,
        w * 0.18,
        x + w * 0.5,
        y + h * 0.5,
        Math.max(w, h) * 0.72
      );
      vig.addColorStop(0, "rgba(0,0,0,0)");
      vig.addColorStop(1, "rgba(18,14,12,0.22)");
      ctx.fillStyle = vig;
      ctx.fillRect(x, y, w, h);
      ctx.restore();

      return sampleBackdropStats(ctx, x, y, w, h);
    }
  }

  // Fallback gradient bila preset tidak memiliki gambar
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
 * serta menempel rapi ke tepi bawah slot (tidak melayang).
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
  shadowOffsetX: number
) {
  const pw = personCanvas.width;
  const ph = personCanvas.height;

  const dw = pw * sharedScale;
  const dh = ph * sharedScale;

  // Pusat horizontal berdasarkan titik tengah kedua mata (fallback ke tengah gambar)
  const eyeX = eyes ? eyes.eyeCenterX * sharedScale : dw * 0.5;
  const eyeY = eyes ? eyes.eyeCenterY * sharedScale : dh * 0.4;

  const anchorX = slotX + slotW * anchorXRatio;
  const dx = anchorX - eyeX;

  // Samakan garis mata, tapi pastikan badan tetap menempel ke tepi bawah frame
  let dy = targetEyeLineY - eyeY;
  const slotBottom = slotY + slotH;
  if (dy + dh < slotBottom + 2) {
    dy = slotBottom + 2 - dh;
  }

  // Bayangan lembut di belakang subjek agar menyatu dengan latar
  ctx.save();
  ctx.shadowColor = "rgba(20, 14, 10, 0.34)";
  ctx.shadowBlur = Math.round(slotW * 0.048);
  ctx.shadowOffsetX = shadowOffsetX;
  ctx.shadowOffsetY = Math.round(slotH * 0.014);
  ctx.drawImage(personCanvas, dx, dy, dw, dh);
  ctx.restore();

  // Pass utama tanpa shadow agar tepi wajah tetap tajam
  ctx.drawImage(personCanvas, dx, dy, dw, dh);
}

export async function composeStrip(
  hostPhotos: string[],
  guestPhotos: string[],
  config: BoothConfig,
  options?: { solo?: boolean }
): Promise<string> {
  const isSolo = Boolean(options?.solo);
  const template = getTemplateDef(config.layout);
  const filterCss = getFilterCss(config.filter);
  const tuning = config.tuning ?? DEFAULT_TUNING;

  const canvas = document.createElement("canvas");
  canvas.width = template.width;
  canvas.height = template.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context tidak tersedia");

  // Background putih dasar di belakang lubang transparan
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
    // Template LDR Air: 3 slot kiri untuk pembuat room, 3 slot kanan untuk pasangan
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
        ctx.filter = filterCss;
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
        ctx.filter = filterCss;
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
        ctx.restore();
      }
    }
  } else {
    const slots = template.slots ?? [];
    const bleed = 2;

    if (config.mode === "single") {
      // 1. Segmentasi multiclass + erode + feather + defringe (di-cache per foto)
      const cutoutOpts = {
        erodePx: tuning.erodePx,
        featherPx: tuning.featherPx,
        defringeStrength: 0.92,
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
          Promise.all(validGuestSrcs.map(loadRawCutout)),
          Promise.all(
            hostImgs.map((img, i) =>
              img && validHostSrcs[i] && !validHostSrcs[i].startsWith("data:image/svg+xml")
                ? detectEyesFromImage(img, validHostSrcs[i])
                : Promise.resolve(null)
            )
          ),
          Promise.all(
            guestImgs.map((img, i) =>
              img && validGuestSrcs[i] && !validGuestSrcs[i].startsWith("data:image/svg+xml")
                ? detectEyesFromImage(img, validGuestSrcs[i])
                : Promise.resolve(null)
            )
          ),
        ]);

      // 2. Hitung SATU skala konsisten per orang dari median jarak mata semua pose
      const refSlot = slots[0];
      const slotW = refSlot.w + bleed * 2;
      const slotH = refSlot.h + bleed * 2;
      const targetEyeDist = slotW * 0.125 * tuning.scale;

      const hostEyeDists = hostEyesList
        .map((e) => e?.eyeDistance)
        .filter((d): d is number => Boolean(d && d > 0));
      const guestEyeDists = guestEyesList
        .map((e) => e?.eyeDistance)
        .filter((d): d is number => Boolean(d && d > 0));

      const hostMedianEyeDist = median(hostEyeDists);
      const guestMedianEyeDist = median(guestEyeDists);

      // Fallback proporsional jika wajah tidak terdeteksi pada semua foto
      const defaultScaleFor = (c: HTMLCanvasElement | null) =>
        c ? (slotH / Math.max(1, c.height)) * 1.02 * tuning.scale : 1;

      const clampScale = (s: number, c: HTMLCanvasElement | null) => {
        if (!c) return s;
        const minS = (slotH / Math.max(1, c.height)) * 0.72;
        const maxS = (slotW / Math.max(1, c.width)) * 1.65;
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

        // Latar belakang foto asli + blur ringan
        const bgStats = await drawBackdrop(ctx, config.backdrop, sx, sy, sw, sh);

        ctx.filter = filterCss;

        const targetEyeLineY = sy + sh * (0.39 + tuning.eyeLineOffset);
        const leftAnchor = Math.max(
          0.18,
          Math.min(0.42, 0.30 - tuning.horizontalOffset)
        );
        const rightAnchor = Math.max(
          0.58,
          Math.min(0.82, 0.70 + tuning.horizontalOffset)
        );

        const hCut = hostCutouts[i]?.canvas ?? null;
        const gCut = isSolo ? null : (guestCutouts[i]?.canvas ?? null);
        const isNoBg = config.backdrop === "none";

        if (isSolo) {
          if (hCut) {
            const prepared = isNoBg
              ? hCut
              : matchSubjectLighting(hCut, bgStats);
            drawAlignedPerson(
              ctx,
              prepared,
              hostEyesList[i],
              hostSharedScale,
              sx,
              sy,
              sw,
              sh,
              0.5,
              targetEyeLineY,
              isNoBg ? 0 : Math.round(sw * 0.01)
            );
          }
        } else {
          if (hCut) {
            const preparedHost = isNoBg
              ? hCut
              : matchSubjectLighting(hCut, bgStats);
            drawAlignedPerson(
              ctx,
              preparedHost,
              hostEyesList[i],
              hostSharedScale,
              sx,
              sy,
              sw,
              sh,
              leftAnchor,
              targetEyeLineY,
              isNoBg ? 0 : Math.round(sw * 0.01)
            );
          }

          if (gCut) {
            const preparedGuest = isNoBg
              ? gCut
              : matchSubjectLighting(gCut, bgStats);
            drawAlignedPerson(
              ctx,
              preparedGuest,
              guestEyesList[i],
              guestSharedScale,
              sx,
              sy,
              sw,
              sh,
              rightAnchor,
              targetEyeLineY,
              isNoBg ? 0 : -Math.round(sw * 0.01)
            );
          }
        }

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
        ctx.filter = filterCss;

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

          ctx.filter = "none";
          ctx.fillStyle = template.dividerColor ?? "#2B2118";
          ctx.fillRect(sx + halfW - 1.5, sy, 3, sh);
        }
        ctx.restore();
      }
    }
  }

  // Gambar PNG template transparan DI ATAS foto supaya semua stiker, border, dan teks tetap tajam di depan!
  ctx.filter = "none";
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
