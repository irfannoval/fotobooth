import type {
  BackdropPreset,
  BoothConfig,
  CompositionTuning,
  FilterPreset,
  StripLayout,
} from "@/types/booth";

export const DEFAULT_TUNING: CompositionTuning = {
  featherPx: 1.5,
  erodePx: 1,
  scale: 1,
  horizontalOffset: 0,
  eyeLineOffset: 0.03,
  defringe: 0.9,
  harmonize: 0.65,
  lightWrap: 0.35,
  contrast: 1.04,
  warmth: 0.03,
  frontLayer: "right",
};

export const DEFAULT_BOOTH_CONFIG: BoothConfig = {
  layout: "spiderman",
  mode: "single",
  backdrop: "curtain",
  frameColor: "#FAF6F0",
  filter: "warm",
  hostName: "Aku",
  hostCity: "Jakarta",
  guestName: "Kamu",
  guestCity: "Bandung",
  showDate: true,
  tuning: DEFAULT_TUNING,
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

export interface BackdropPresetDef {
  id: BackdropPreset;
  label: string;
  colors: [string, string, string?];
  imageSrc?: string;
  textDark: boolean;
}

export const BACKDROP_PRESETS: BackdropPresetDef[] = [
  {
    id: "none",
    label: "Tanpa BG",
    colors: ["#FFFFFF", "#F7F5F2"],
    textDark: true,
  },
  {
    id: "curtain",
    label: "Tirai Merah",
    imageSrc: "/backgrounds/curtain.jpg",
    colors: ["#5C0B0E", "#380507", "#1A0203"],
    textDark: false,
  },
  {
    id: "curtain-dark",
    label: "Tirai Hitam",
    imageSrc: "/backgrounds/curtain-dark.jpg",
    colors: ["#4A4A4A", "#2B2B2B", "#141414"],
    textDark: false,
  },
  {
    id: "stars",
    label: "Bintang Plaid",
    imageSrc: "/backgrounds/stars.jpg",
    colors: ["#E8DCC8", "#9E1F20", "#5C1214"],
    textDark: true,
  },
  {
    id: "checker",
    label: "Kotak Navy",
    imageSrc: "/backgrounds/checker.jpg",
    colors: ["#E5DAC5", "#243B5C", "#16263D"],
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

export function getTemplateDef(
  layout: StripLayout,
  customFrames?: StripTemplateDef[]
): StripTemplateDef {
  return (
    STRIP_LAYOUTS.find((l) => l.id === layout) ??
    customFrames?.find((l) => l.id === layout) ??
    STRIP_LAYOUTS[0]
  );
}

export function getBackdropDef(
  backdropId: BackdropPreset,
  customBackdrops?: BackdropPresetDef[]
): BackdropPresetDef {
  return (
    BACKDROP_PRESETS.find((b) => b.id === backdropId) ??
    customBackdrops?.find((b) => b.id === backdropId) ??
    BACKDROP_PRESETS[0]
  );
}

export function getShotsCount(
  layout: StripLayout,
  customFrames?: StripTemplateDef[]
): number {
  return getTemplateDef(layout, customFrames).shots;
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
