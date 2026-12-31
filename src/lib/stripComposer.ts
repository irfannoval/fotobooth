import {
  BACKDROP_PRESETS,
  getFilterCss,
  getShotsCount,
  isDarkHex,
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

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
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

  // Cahaya bokeh lembut agar latar terasa seperti studio foto
  ctx.save();
  const glow1 = ctx.createRadialGradient(
    x + w * 0.25,
    y + h * 0.2,
    w * 0.04,
    x + w * 0.25,
    y + h * 0.2,
    w * 0.45
  );
  glow1.addColorStop(0, "rgba(255,255,255,0.28)");
  glow1.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = glow1;
  ctx.fillRect(x, y, w, h);

  const glow2 = ctx.createRadialGradient(
    x + w * 0.8,
    y + h * 0.85,
    w * 0.03,
    x + w * 0.8,
    y + h * 0.85,
    w * 0.4
  );
  glow2.addColorStop(0, "rgba(255,255,255,0.18)");
  glow2.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = glow2;
  ctx.fillRect(x, y, w, h);
  ctx.restore();
}

function drawPersonInSlot(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  targetX: number,
  targetY: number,
  targetW: number,
  targetH: number
) {
  // Untuk mode satu frame (PNG transparan), posisikan orang rapat di bawah tengah slotnya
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
  const shots = getShotsCount(config.layout);
  const filterCss = getFilterCss(config.filter);
  const darkFrame = isDarkHex(config.frameColor);
  const textColor = darkFrame ? "#FAF6F0" : "#2B2118";
  const mutedTextColor = darkFrame
    ? "rgba(250, 246, 240, 0.72)"
    : "rgba(43, 33, 24, 0.62)";

  let canvasW = 900;
  let canvasH = 1980;
  const pad = 44;
  const gap = 28;
  const headerH = 26;
  const footerH = 170;

  let slotPositions: { x: number; y: number; w: number; h: number }[] = [];

  if (config.layout === "strip-3") {
    canvasW = 900;
    const slotW = canvasW - pad * 2;
    const slotH = 540;
    slotPositions = Array.from({ length: 3 }, (_, i) => ({
      x: pad,
      y: pad + headerH + i * (slotH + gap),
      w: slotW,
      h: slotH,
    }));
    canvasH = pad + headerH + 3 * slotH + 2 * gap + footerH;
  } else if (config.layout === "strip-4") {
    canvasW = 900;
    const slotW = canvasW - pad * 2;
    const slotH = 490;
    slotPositions = Array.from({ length: 4 }, (_, i) => ({
      x: pad,
      y: pad + headerH + i * (slotH + gap),
      w: slotW,
      h: slotH,
    }));
    canvasH = pad + headerH + 4 * slotH + 3 * gap + footerH;
  } else if (config.layout === "polaroid") {
    canvasW = 1080;
    const slotW = canvasW - pad * 2;
    const slotH = 920;
    slotPositions = [
      {
        x: pad,
        y: pad + 18,
        w: slotW,
        h: slotH,
      },
    ];
    canvasH = pad + 18 + slotH + 240;
  } else {
    // grid-2x2
    canvasW = 1280;
    const slotW = (canvasW - pad * 2 - gap) / 2;
    const slotH = 470;
    slotPositions = [0, 1, 2, 3].map((i) => ({
      x: pad + (i % 2) * (slotW + gap),
      y: pad + headerH + Math.floor(i / 2) * (slotH + gap),
      w: slotW,
      h: slotH,
    }));
    canvasH = pad + headerH + 2 * slotH + gap + footerH;
  }

  const canvas = document.createElement("canvas");
  canvas.width = canvasW;
  canvas.height = canvasH;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context tidak tersedia");

  // Background warna frame
  ctx.fillStyle = config.frameColor;
  ctx.fillRect(0, 0, canvasW, canvasH);

  // Subtle inner frame border
  ctx.save();
  ctx.strokeStyle = darkFrame
    ? "rgba(255,255,255,0.08)"
    : "rgba(43,33,24,0.06)";
  ctx.lineWidth = 3;
  ctx.strokeRect(18, 18, canvasW - 36, canvasH - 36);
  ctx.restore();

  const hostImgs = await Promise.all(
    hostPhotos.slice(0, shots).map((src) => loadImage(src).catch(() => null))
  );
  const guestImgs = await Promise.all(
    guestPhotos.slice(0, shots).map((src) => loadImage(src).catch(() => null))
  );

  for (let i = 0; i < shots; i++) {
    const slot = slotPositions[i];
    const hostImg = hostImgs[i];
    const guestImg = guestImgs[i];

    ctx.save();
    drawRoundedRect(ctx, slot.x, slot.y, slot.w, slot.h, 18);
    ctx.clip();

    // Latar belakang slot
    drawBackdrop(ctx, config.backdrop, slot.x, slot.y, slot.w, slot.h);

    ctx.filter = filterCss;

    if (config.mode === "single") {
      // Mode satu frame: kedua orang digabung di atas latar yang sama
      if (hostImg) {
        drawPersonInSlot(
          ctx,
          hostImg,
          slot.x - slot.w * 0.04,
          slot.y,
          slot.w * 0.62,
          slot.h
        );
      }
      if (guestImg) {
        drawPersonInSlot(
          ctx,
          guestImg,
          slot.x + slot.w * 0.42,
          slot.y,
          slot.w * 0.62,
          slot.h
        );
      }
    } else {
      // Mode split kiri-kanan: pembuat room di kiri, pasangan di kanan
      const halfW = slot.w / 2;
      if (hostImg) {
        drawCoverImage(ctx, hostImg, slot.x, slot.y, halfW, slot.h);
      }
      if (guestImg) {
        drawCoverImage(ctx, guestImg, slot.x + halfW, slot.y, halfW, slot.h);
      }

      // Garis pemisah halus di tengah
      ctx.filter = "none";
      ctx.fillStyle = config.frameColor;
      ctx.fillRect(slot.x + halfW - 3, slot.y, 6, slot.h);
    }

    ctx.restore();

    // Frame outline tipis pada tiap foto
    ctx.save();
    drawRoundedRect(ctx, slot.x, slot.y, slot.w, slot.h, 18);
    ctx.strokeStyle = darkFrame
      ? "rgba(255,255,255,0.14)"
      : "rgba(43,33,24,0.09)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  // Footer caption: nama, kota, tanggal
  const footerCenterY =
    config.layout === "polaroid"
      ? canvasH - 135
      : canvasH - Math.round(footerH / 2) - 4;

  const hName = config.hostName.trim() || "Aku";
  const gName = config.guestName.trim() || "Kamu";
  const hCity = config.hostCity.trim();
  const gCity = config.guestCity.trim();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  // Garis aksen kecil
  ctx.fillStyle = "#D96B52";
  drawRoundedRect(ctx, canvasW / 2 - 22, footerCenterY - 46, 44, 4, 2);
  ctx.fill();

  // Nama pasangan
  ctx.fillStyle = textColor;
  ctx.font = `600 ${config.layout === "polaroid" ? 44 : 36}px "Fraunces", Georgia, serif`;
  ctx.fillText(`${hName}  &  ${gName}`, canvasW / 2, footerCenterY - 12);

  // Kota
  const citiesText =
    hCity && gCity
      ? `${hCity}  ·  ${gCity}`
      : hCity || gCity || "Fotobooth LDR";
  ctx.fillStyle = mutedTextColor;
  ctx.font = `500 ${config.layout === "polaroid" ? 24 : 21}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillText(citiesText.toUpperCase(), canvasW / 2, footerCenterY + 26);

  // Tanggal
  if (config.showDate) {
    const today = new Intl.DateTimeFormat("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(new Date());
    ctx.fillStyle = mutedTextColor;
    ctx.font = `400 ${config.layout === "polaroid" ? 18 : 16}px "Space Mono", ui-monospace, monospace`;
    ctx.fillText(today, canvasW / 2, footerCenterY + 58);
  }

  return canvas.toDataURL("image/png", 0.96);
}
