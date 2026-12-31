import type {
  BackdropPreset,
  BoothConfig,
  FilterPreset,
  StripLayout,
} from "@/types/booth";

export const DEFAULT_BOOTH_CONFIG: BoothConfig = {
  layout: "strip-3",
  mode: "split",
  backdrop: "sunset",
  frameColor: "#FAF6F0",
  filter: "warm",
  hostName: "Aku",
  hostCity: "Jakarta",
  guestName: "Kamu",
  guestCity: "Bandung",
  showDate: true,
};

export const STRIP_LAYOUTS: {
  id: StripLayout;
  label: string;
  shots: number;
  desc: string;
}[] = [
  { id: "strip-3", label: "3 Foto", shots: 3, desc: "Strip klasik 3 frame" },
  { id: "strip-4", label: "4 Foto", shots: 4, desc: "Strip panjang 4 frame" },
  { id: "polaroid", label: "Polaroid", shots: 1, desc: "1 foto besar ikonik" },
  { id: "grid-2x2", label: "Grid 2×2", shots: 4, desc: "Kotak 2×2 seimbang" },
];

export const BACKDROP_PRESETS: {
  id: BackdropPreset;
  label: string;
  colors: [string, string, string?];
  textDark: boolean;
}[] = [
  {
    id: "cream",
    label: "Krem Hangat",
    colors: ["#F8EFE4", "#EAD8C3", "#DFC3A6"],
    textDark: true,
  },
  {
    id: "sunset",
    label: "Senja",
    colors: ["#FFD8BE", "#F2A07B", "#C86B6B"],
    textDark: false,
  },
  {
    id: "blush",
    label: "Blush",
    colors: ["#FCE2E6", "#F3C3CC", "#DF9EAE"],
    textDark: true,
  },
  {
    id: "meadow",
    label: "Taman Sage",
    colors: ["#E4EEE6", "#BDD4C4", "#8DB09A"],
    textDark: true,
  },
  {
    id: "midnight",
    label: "Malam",
    colors: ["#1E2538", "#313B57", "#534B6B"],
    textDark: false,
  },
  {
    id: "studio",
    label: "Studio",
    colors: ["#E8E4DF", "#CFC8BF", "#B7AEA2"],
    textDark: true,
  },
];

export const FRAME_COLOR_PRESETS: {
  hex: string;
  label: string;
  isDark: boolean;
}[] = [
  { hex: "#FAF6F0", label: "Krem", isDark: false },
  { hex: "#FFFFFF", label: "Putih", isDark: false },
  { hex: "#2B2118", label: "Espresso", isDark: true },
  { hex: "#F2CFC4", label: "Peach", isDark: false },
  { hex: "#D7E4DB", label: "Sage", isDark: false },
  { hex: "#CBD8E6", label: "Langit", isDark: false },
];

export const FILTER_PRESETS: {
  id: FilterPreset;
  label: string;
  css: string;
}[] = [
  { id: "normal", label: "Normal", css: "none" },
  {
    id: "warm",
    label: "Hangat",
    css: "sepia(0.16) saturate(1.12) contrast(1.03) brightness(1.03)",
  },
  {
    id: "bw",
    label: "Hitam Putih",
    css: "grayscale(1) contrast(1.12) brightness(1.02)",
  },
  {
    id: "vintage",
    label: "Vintage",
    css: "sepia(0.32) contrast(0.95) brightness(0.98) saturate(0.88)",
  },
  {
    id: "soft",
    label: "Lembut",
    css: "contrast(0.92) brightness(1.07) saturate(0.95)",
  },
];

export const POSE_PROMPTS = [
  "Senyum paling manis ✨",
  "Pose peace ✌️",
  "Tatap kamera sambil melambai 👋",
  "Bikin gaya kocak bareng 😄",
];

export function getShotsCount(layout: StripLayout): number {
  return STRIP_LAYOUTS.find((l) => l.id === layout)?.shots ?? 3;
}

export function getFilterCss(filter: FilterPreset): string {
  return FILTER_PRESETS.find((f) => f.id === filter)?.css ?? "none";
}

export function isDarkHex(hex: string): boolean {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.5;
}
