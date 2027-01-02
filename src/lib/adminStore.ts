"use client";

import { useCallback, useEffect, useState } from "react";
import type {
  BackdropPresetDef,
  StripTemplateDef,
  TemplateSlot,
} from "@/lib/boothPresets";

export interface CustomFrameItem extends StripTemplateDef {
  isCustom: true;
  createdAt: number;
}

export interface CustomBackdropItem extends BackdropPresetDef {
  isCustom: true;
  createdAt: number;
}

export interface TestimonialItem {
  id: string;
  names: string;
  cities: string;
  message: string;
  photoSrc?: string;
  createdAt: number;
}

export interface AdminCatalog {
  frames: CustomFrameItem[];
  backgrounds: CustomBackdropItem[];
  testimonials: TestimonialItem[];
}

const STORAGE_KEY = "fotobooth-ldr-admin-catalog-v1";
const CATALOG_EVENT = "fotobooth-catalog-updated";

const EMPTY_CATALOG: AdminCatalog = {
  frames: [],
  backgrounds: [],
  testimonials: [],
};

export function loadAdminCatalog(): AdminCatalog {
  if (typeof window === "undefined") return EMPTY_CATALOG;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_CATALOG;
    const parsed = JSON.parse(raw) as Partial<AdminCatalog>;
    return {
      frames: Array.isArray(parsed.frames) ? parsed.frames : [],
      backgrounds: Array.isArray(parsed.backgrounds) ? parsed.backgrounds : [],
      testimonials: Array.isArray(parsed.testimonials)
        ? parsed.testimonials
        : [],
    };
  } catch {
    return EMPTY_CATALOG;
  }
}

export function saveAdminCatalog(catalog: AdminCatalog): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(catalog));
    window.dispatchEvent(new Event(CATALOG_EVENT));
    return true;
  } catch (err) {
    console.warn("Gagal menyimpan katalog admin (mungkin penyimpanan penuh):", err);
    return false;
  }
}

export function useAdminCatalog() {
  const [catalog, setCatalog] = useState<AdminCatalog>(EMPTY_CATALOG);
  const [loaded, setLoaded] = useState(false);

  const refresh = useCallback(() => {
    setCatalog(loadAdminCatalog());
  }, []);

  useEffect(() => {
    refresh();
    setLoaded(true);
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) refresh();
    };
    const onCustom = () => refresh();
    window.addEventListener("storage", onStorage);
    window.addEventListener(CATALOG_EVENT, onCustom);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(CATALOG_EVENT, onCustom);
    };
  }, [refresh]);

  const updateCatalog = useCallback(
    (updater: (prev: AdminCatalog) => AdminCatalog): boolean => {
      const prev = loadAdminCatalog();
      const next = updater(prev);
      const ok = saveAdminCatalog(next);
      if (ok) setCatalog(next);
      return ok;
    },
    []
  );

  return { catalog, loaded, refresh, updateCatalog };
}

/**
 * Hitung koordinat slot otomatis berdasarkan ukuran asli PNG frame
 * dan jumlah foto (1..4) agar owner tidak perlu menebak pixel secara manual.
 */
export function generateStackedSlots(
  imgW: number,
  imgH: number,
  shots: number,
  topPct = 14,
  bottomPct = 18,
  sidePct = 12,
  gapPct = 2.5
): TemplateSlot[] {
  const count = Math.max(1, Math.min(4, shots));
  const x = Math.round(imgW * (sidePct / 100));
  const w = Math.round(imgW * (1 - (sidePct * 2) / 100));
  const topY = Math.round(imgH * (topPct / 100));
  const usableH = Math.round(imgH * (1 - (topPct + bottomPct) / 100));
  const gap = Math.round(imgH * (gapPct / 100));
  const slotH = Math.max(
    20,
    Math.round((usableH - gap * (count - 1)) / count)
  );

  return Array.from({ length: count }, (_, i) => ({
    x,
    y: topY + i * (slotH + gap),
    w,
    h: slotH,
  }));
}

/**
 * Kompres file gambar upload menjadi Data URL agar ringan disimpan
 * (mempertahankan transparansi PNG untuk frame strip).
 */
export function readImageFileAsDataUrl(
  file: File,
  options?: { maxWidth?: number; preserveTransparency?: boolean; quality?: number }
): Promise<{ dataUrl: string; width: number; height: number }> {
  const maxWidth = options?.maxWidth ?? 1200;
  const preserveTransparency = Boolean(options?.preserveTransparency);
  const quality = options?.quality ?? 0.84;

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Gagal membaca file gambar."));
    reader.onload = () => {
      const src = reader.result as string;
      const img = new Image();
      img.onerror = () => reject(new Error("File bukan gambar yang valid."));
      img.onload = () => {
        const scale = img.naturalWidth > maxWidth ? maxWidth / img.naturalWidth : 1;
        const width = Math.round(img.naturalWidth * scale);
        const height = Math.round(img.naturalHeight * scale);
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve({ dataUrl: src, width: img.naturalWidth, height: img.naturalHeight });
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const mime = preserveTransparency ? "image/png" : "image/jpeg";
        const dataUrl = preserveTransparency
          ? canvas.toDataURL(mime)
          : canvas.toDataURL(mime, quality);
        resolve({ dataUrl, width, height });
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}

export interface SlotTransparencyInfo {
  index: number;
  /** Persentase piksel transparan (alpha < 40) di dalam kotak slot (0..100) */
  transparentPct: number;
  /** Apakah slot sudah dianggap cukup transparan untuk ditempati foto (>= 70%) */
  isClear: boolean;
}

export interface FrameTransparencyReport {
  overallTransparentPct: number;
  allClear: boolean;
  slots: SlotTransparencyInfo[];
}

function loadCanvasImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Gagal memuat gambar frame."));
    img.src = src;
  });
}

/**
 * Memeriksa apakah area lubang foto pada frame sudah transparan atau masih tertutup gambar/warna.
 */
export async function analyzeFrameSlots(
  dataUrl: string,
  slots: TemplateSlot[]
): Promise<FrameTransparencyReport> {
  if (slots.length === 0) {
    return { overallTransparentPct: 0, allClear: false, slots: [] };
  }

  const img = await loadCanvasImage(dataUrl);
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return { overallTransparentPct: 0, allClear: false, slots: [] };
  }
  ctx.drawImage(img, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h).data;

  const results: SlotTransparencyInfo[] = slots.map((slot, index) => {
    const sx = Math.max(0, Math.round(slot.x));
    const sy = Math.max(0, Math.round(slot.y));
    const sw = Math.min(w - sx, Math.round(slot.w));
    const sh = Math.min(h - sy, Math.round(slot.h));
    if (sw <= 0 || sh <= 0) {
      return { index, transparentPct: 0, isClear: false };
    }

    let total = 0;
    let transparent = 0;
    const step = Math.max(1, Math.floor(Math.min(sw, sh) / 60));

    for (let y = sy; y < sy + sh; y += step) {
      for (let x = sx; x < sx + sw; x += step) {
        const a = data[(y * w + x) * 4 + 3];
        total++;
        if (a < 40) transparent++;
      }
    }

    const pct = total > 0 ? Math.round((transparent / total) * 100) : 0;
    return {
      index,
      transparentPct: pct,
      isClear: pct >= 70,
    };
  });

  const avg =
    results.reduce((acc, r) => acc + r.transparentPct, 0) / results.length;

  return {
    overallTransparentPct: Math.round(avg),
    allClear: results.every((r) => r.isClear),
    slots: results,
  };
}

/**
 * Mensterilkan area lubang foto pada frame menjadi transparan.
 * - mode "rect": mengosongkan penuh setiap kotak slot (cocok untuk placeholder polos/foto/gradasi).
 * - mode "color": hanya menghapus piksel warna mirip tengah slot / putih (menjaga stiker yang menjorok ke dalam).
 */
export async function sterilizeFrameSlots(
  dataUrl: string,
  slots: TemplateSlot[],
  mode: "rect" | "color" = "rect",
  tolerance = 38
): Promise<string> {
  const img = await loadCanvasImage(dataUrl);
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return dataUrl;

  ctx.drawImage(img, 0, 0, w, h);

  if (mode === "rect") {
    for (const slot of slots) {
      ctx.clearRect(
        Math.round(slot.x),
        Math.round(slot.y),
        Math.round(slot.w),
        Math.round(slot.h)
      );
    }
    return canvas.toDataURL("image/png");
  }

  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;

  for (const slot of slots) {
    const sx = Math.max(0, Math.round(slot.x));
    const sy = Math.max(0, Math.round(slot.y));
    const ex = Math.min(w, Math.round(slot.x + slot.w));
    const ey = Math.min(h, Math.round(slot.y + slot.h));

    const cx = Math.min(w - 1, Math.round((sx + ex) / 2));
    const cy = Math.min(h - 1, Math.round((sy + ey) / 2));
    const cIdx = (cy * w + cx) * 4;
    const refR = d[cIdx];
    const refG = d[cIdx + 1];
    const refB = d[cIdx + 2];

    for (let y = sy; y < ey; y++) {
      for (let x = sx; x < ex; x++) {
        const idx = (y * w + x) * 4;
        const r = d[idx];
        const g = d[idx + 1];
        const b = d[idx + 2];

        const dist = Math.hypot(r - refR, g - refG, b - refB);
        const isNearWhite =
          r >= 238 &&
          g >= 236 &&
          b >= 236 &&
          Math.abs(r - g) < 14 &&
          Math.abs(g - b) < 14;

        if (dist <= tolerance || isNearWhite) {
          d[idx + 3] = 0;
        }
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return canvas.toDataURL("image/png");
}
