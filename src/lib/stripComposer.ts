import {
  BACKDROP_PRESETS,
  getFilterCss,
  getTemplateDef,
} from "@/lib/boothPresets";
import type { BoothConfig } from "@/types/booth";

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const imgRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
  const boxRatio = w / Math.max(1, h);
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;

  if (imgRatio > boxRatio) {
    sw = img.naturalHeight * boxRatio;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    sh = img.naturalWidth / boxRatio;
    sy = (img.naturalHeight - sh) / 2;
  }

  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function drawBackdrop(
  ctx: CanvasRenderingContext2D,
  backdropId: BoothConfig["backdrop"],
  x: number,
  y: number,
  w: number,
  h: number
) {
  const preset =
    BACKDROP_PRESETS.find((b) => b.id === backdropId) ?? BACKDROP_PRESETS[0];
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
}

function drawPersonInSlot(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  targetX: number,
  targetY: number,
  targetW: number,
  targetH: number
) {
  const scale = Math.max(targetW / img.naturalWidth, targetH / img.naturalHeight);
  const dw = img.naturalWidth * scale;
  const dh = img.naturalHeight * scale;
  const dx = targetX + (targetW - dw) / 2;
  const dy = targetY + (targetH - dh);
  ctx.drawImage(img, dx, dy, dw, dh);
}

export async function composeStrip(
  hostPhotos: string[],
  guestPhotos: string[],
  config: BoothConfig
): Promise<string> {
  const template = getTemplateDef(config.layout);
  const filterCss = getFilterCss(config.filter);

  const canvas = document.createElement("canvas");
  canvas.width = template.width;
  canvas.height = template.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context tidak tersedia");

  // Background putih dasar di belakang lubang transparan
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const [overlayImg, hostImgs, guestImgs] = await Promise.all([
    loadImage(template.overlaySrc),
    Promise.all(
      hostPhotos
        .slice(0, template.shots)
        .map((src) => loadImage(src).catch(() => null))
    ),
    Promise.all(
      guestPhotos
        .slice(0, template.shots)
        .map((src) => loadImage(src).catch(() => null))
    ),
  ]);

  if (template.slotMode === "dual-column") {
    // Template LDR Air: 3 slot kiri untuk pembuat room, 3 slot kanan untuk pasangan
    const leftSlots = template.leftSlots ?? [];
    const rightSlots = template.rightSlots ?? [];
    // Beri sedikit bleed (3px) di tiap sisi agar tidak ada celah putih di tepi lubang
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
        drawBackdrop(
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
        drawBackdrop(
          ctx,
          config.backdrop,
          rSlot.x - bleed,
          rSlot.y - bleed,
          rSlot.w + bleed * 2,
          rSlot.h + bleed * 2
        );
        ctx.filter = filterCss;
        const img = guestImgs[i];
        if (img) {
          drawCoverImage(
            ctx,
            img,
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
    // Template Theater Show: 4 slot vertikal (split kiri-kanan atau satu frame hapus background)
    const slots = template.slots ?? [];
    const bleed = 2;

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

      drawBackdrop(ctx, config.backdrop, sx, sy, sw, sh);
      ctx.filter = filterCss;

      const hostImg = hostImgs[i];
      const guestImg = guestImgs[i];

      if (config.mode === "single") {
        if (hostImg) {
          drawPersonInSlot(ctx, hostImg, sx - sw * 0.04, sy, sw * 0.62, sh);
        }
        if (guestImg) {
          drawPersonInSlot(ctx, guestImg, sx + sw * 0.42, sy, sw * 0.62, sh);
        }
      } else {
        const halfW = sw / 2;
        if (hostImg) drawCoverImage(ctx, hostImg, sx, sy, halfW, sh);
        if (guestImg) drawCoverImage(ctx, guestImg, sx + halfW, sy, halfW, sh);

        // Garis pemisah tipis senada warna template
        ctx.filter = "none";
        ctx.fillStyle = template.dividerColor ?? "#2B2118";
        ctx.fillRect(sx + halfW - 1.5, sy, 3, sh);
      }

      ctx.restore();
    }
  }

  // Gambar PNG template transparan DI ATAS foto supaya semua stiker, border, dan teks tetap tajam di depan!
  ctx.filter = "none";
  ctx.drawImage(overlayImg, 0, 0, canvas.width, canvas.height);

  // Tampilkan Nama & Kota dinamis sesuai karakter masing-masing template
  const hName = (config.hostName.trim() || "Aku").toUpperCase();
  const gName = (config.guestName.trim() || "Kamu").toUpperCase();
  const hCity = (config.hostCity.trim() || "Jakarta").toUpperCase();
  const gCity = (config.guestCity.trim() || "Bandung").toUpperCase();

  if (template.id === "ldr-air") {
    const navy = "#033276";
    const paperBg = "#EAF2FA";

    // Ganti teks "PHOTO BOOTH" di bawah label "NAME" dengan nama masing-masing
    ctx.fillStyle = navy;
    ctx.fillRect(24, 214, 128, 66);
    ctx.fillRect(690, 214, 128, 66);

    ctx.fillStyle = "#FFFFFF";
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.font = '700 23px "Space Mono", ui-monospace, monospace';
    drawFittedText(ctx, hName, 28, 224, 120);
    drawFittedText(ctx, gName, 694, 224, 120);

    // Ganti teks "LARANA ✈ BORCELLE" di atas barcode dengan rute kota pasangan
    const routeText = `${hCity}  ✈  ${gCity}`;
    ctx.fillStyle = paperBg;
    ctx.fillRect(110, 1858, 450, 38);
    ctx.fillRect(776, 1858, 450, 38);

    ctx.fillStyle = navy;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = '600 21px "Plus Jakarta Sans", system-ui, sans-serif';
    drawFittedCenteredText(ctx, routeText, 335, 1877, 430);
    drawFittedCenteredText(ctx, routeText, 1001, 1877, 430);
  } else if (template.id === "theater-show") {
    // Theater Show: tampilkan nama & kota di pita krem antara foto ke-4 dan logo LDRstudio.
    ctx.fillStyle = "#FFF5EC";
    ctx.fillRect(108, 1698, 582, 42);

    const caption = `${hName} & ${gName}  ★  ${hCity} · ${gCity}`;
    ctx.fillStyle = "#5B1214";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = '600 21px "Fraunces", Georgia, serif';
    drawFittedCenteredText(ctx, caption, 399, 1719, 558);
  } else if (template.id === "airmail") {
    // Air Mail: tampilkan nama & kota di bagian bawah kanan (sebelah stempel vintage)
    ctx.fillStyle = "#1D3C6A";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = '700 26px "Plus Jakarta Sans", system-ui, sans-serif';
    drawFittedCenteredText(ctx, `${hName} & ${gName}`, 685, 1790, 390);
    ctx.fillStyle = "#B83037";
    ctx.font = '600 20px "Space Mono", ui-monospace, monospace';
    drawFittedCenteredText(ctx, `${hCity} ✈ ${gCity}`, 685, 1826, 390);
  } else if (template.id === "spiderman") {
    // Spider-Man: label nama & kota di bawah foto ke-3, di atas kepala Spider-Man
    ctx.fillStyle = "#FFFFFF";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = '700 24px "Plus Jakarta Sans", system-ui, sans-serif';
    drawFittedCenteredText(
      ctx,
      `${hName} & ${gName}  ·  ${hCity} - ${gCity}`,
      562,
      1654,
      610
    );
  } else if (template.id === "polaroid-film") {
    // Polaroid Film: label nama & kota di bagian bawah kanan bawah kamera (area gelap rapi)
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = '700 22px "Space Mono", ui-monospace, monospace';
    drawFittedCenteredText(ctx, `${hName} & ${gName}`, 562, 1938, 600);
    ctx.font = '400 16px "Space Mono", ui-monospace, monospace';
    ctx.fillStyle = "rgba(255,255,255,0.78)";
    drawFittedCenteredText(ctx, `${hCity} · ${gCity}`, 562, 1966, 600);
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
