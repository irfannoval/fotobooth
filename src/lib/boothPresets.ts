import type {
  BackdropPreset,
  BoothConfig,
  FilterPreset,
  StripLayout,
} from "@/types/booth";

export const DEFAULT_BOOTH_CONFIG: BoothConfig = {
  layout: "ldr-air",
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

export interface TemplateSlot {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface StripTemplateDef {
  id: StripLayout;
  label: string;
  shots: number;
  desc: string;
  overlaySrc: string;
  width: number;
  height: number;
  /**
   * "dual-column": kolom kiri penuh untuk host, kolom kanan penuh untuk guest (mis. LDR Air).
   * "stacked": tiap slot berisi host+guest (split kiri-kanan atau single frame hapus background).
   */
  slotMode: "dual-column" | "stacked";
  dividerColor?: string;
  leftSlots?: TemplateSlot[];
  rightSlots?: TemplateSlot[];
  slots?: TemplateSlot[];
}

export const STRIP_LAYOUTS: StripTemplateDef[] = [
  {
    id: "ldr-air",
    label: "LDR Air",
    shots: 3,
    desc: "Boarding pass · 3 foto",
    overlaySrc: "/templates/ldr-air.png",
    width: 1333,
    height: 2000,
    slotMode: "dual-column",
    leftSlots: [
      { x: 62, y: 356, w: 542, h: 443 },
      { x: 62, y: 868, w: 542, h: 442 },
      { x: 62, y: 1379, w: 542, h: 443 },
    ],
    rightSlots: [
      { x: 725, y: 356, w: 542, h: 443 },
      { x: 725, y: 868, w: 542, h: 442 },
      { x: 725, y: 1379, w: 542, h: 443 },
    ],
  },
  {
    id: "theater-show",
    label: "Theater Show",
    shots: 4,
    desc: "Tiket maroon · 4 foto",
    overlaySrc: "/templates/theater-show.png",
    width: 788,
    height: 2000,
    slotMode: "stacked",
    dividerColor: "#5B1214",
    slots: [
      { x: 117, y: 354, w: 563, h: 310 },
      { x: 117, y: 688, w: 563, h: 309 },
      { x: 117, y: 1023, w: 563, h: 309 },
      { x: 117, y: 1358, w: 563, h: 306 },
    ],
  },
  {
    id: "spiderman",
    label: "Spider-Man",
    shots: 3,
    desc: "Brand New Day · 3 foto",
    overlaySrc: "/templates/spiderman.png",
    width: 1125,
    height: 2000,
    slotMode: "stacked",
    dividerColor: "#6B0F1A",
    slots: [
      { x: 250, y: 104, w: 609, h: 475 },
      { x: 252, y: 625, w: 609, h: 473 },
      { x: 254, y: 1148, w: 609, h: 474 },
    ],
  },
  {
    id: "airmail",
    label: "Air Mail",
    shots: 3,
    desc: "Vintage stamp · 3 foto",
    overlaySrc: "/templates/airmail.png",
    width: 1125,
    height: 2000,
    slotMode: "stacked",
    dividerColor: "#1D3C6A",
    slots: [
      { x: 255, y: 124, w: 608, h: 424 },
      { x: 257, y: 611, w: 607, h: 403 },
      { x: 258, y: 1076, w: 608, h: 389 },
    ],
  },
  {
    id: "polaroid-film",
    label: "Polaroid Film",
    shots: 4,
    desc: "Kamera OneStep · 4 foto",
    overlaySrc: "/templates/polaroid-film.png",
    width: 1125,
    height: 2000,
    slotMode: "stacked",
    dividerColor: "#221D1A",
    slots: [
      { x: 377, y: 648, w: 366, h: 267 },
      { x: 378, y: 970, w: 365, h: 267 },
      { x: 378, y: 1293, w: 365, h: 263 },
      { x: 377, y: 1618, w: 366, h: 260 },
    ],
  },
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

export function getTemplateDef(layout: StripLayout): StripTemplateDef {
  return STRIP_LAYOUTS.find((l) => l.id === layout) ?? STRIP_LAYOUTS[0];
}

export function getShotsCount(layout: StripLayout): number {
  return getTemplateDef(layout).shots;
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
