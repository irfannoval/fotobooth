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
