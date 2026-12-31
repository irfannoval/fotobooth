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

        // Garis pemisah tipis senada warna maroon tiket
        ctx.filter = "none";
        ctx.fillStyle = "#5B1214";
        ctx.fillRect(sx + halfW - 1.5, sy, 3, sh);
      }

      ctx.restore();
    }
  }

  // Gambar PNG template transparan DI ATAS foto supaya semua stiker, border, dan teks tetap tajam di depan!
  ctx.filter = "none";
  ctx.drawImage(overlayImg, 0, 0, canvas.width, canvas.height);

  return canvas.toDataURL("image/png", 0.96);
}
