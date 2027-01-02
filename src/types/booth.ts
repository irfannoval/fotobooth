export type StripLayout =
  | "ldr-air"
  | "theater-show"
  | "spiderman"
  | "airmail"
  | "polaroid-film"
  | (string & {});
export type FrameMode = "split" | "single";
export type BackdropPreset =
  | "none"
  | "curtain"
  | "stars"
  | "checker"
  | "curtain-dark"
  | (string & {});
export type FilterPreset = "normal" | "warm" | "bw" | "vintage" | "soft";
export type RoomPhase =
  | "lobby"
  | "camera"
  | "countdown"
  | "processing"
  | "result";
export type PeerRole = "host" | "guest";

export interface CompositionTuning {
  featherPx: number;
  erodePx: number;
  scale: number;
  horizontalOffset: number;
  eyeLineOffset: number;
  /** Kuat penghilang pinggiran terang/halo putih (0..1) */
  defringe: number;
  /** Kuat penyamaan kecerahan & warna wajah kedua orang terhadap latar (0..1) */
  harmonize: number;
  /** Kuat bias cahaya latar di tepi bahu/rambut (0..1) */
  lightWrap: number;
  /** Penyesuaian kontras hasil akhir gabungan (0.8..1.3) */
  contrast: number;
  /** Penyesuaian kehangatan/white balance gabungan (-0.25..0.25) */
  warmth: number;
  /** Siapa yang berada di layer depan saat bahu sedikit bersentuhan */
  frontLayer: "left" | "right";
}

export interface LightAdjust {
  brightness: number;
  contrast: number;
}

export interface BoothConfig {
  layout: StripLayout;
  mode: FrameMode;
  backdrop: BackdropPreset;
  frameColor: string;
  filter: FilterPreset;
  hostName: string;
  hostCity: string;
  guestName: string;
  guestCity: string;
  showDate: boolean;
  tuning: CompositionTuning;
}

export type PeerMessage =
  | { type: "HELLO"; name: string; city: string; role: PeerRole }
  | { type: "ROOM_FULL" }
  | { type: "CONFIG"; config: BoothConfig }
  | { type: "READY"; ready: boolean }
  | { type: "LIGHT_ADJUST"; light: LightAdjust }
  | { type: "PING"; t0: number }
  | { type: "PONG"; t0: number; t1: number }
  | {
      type: "START_SESSION";
      startAt: number;
      totalShots: number;
      intervalMs: number;
      countdownSec: number;
    }
  | {
      type: "REQUEST_SHOT";
      shotIndex: number;
    }
  | {
      type: "START_SHOT";
      startAt: number;
      shotIndex: number;
      totalShots: number;
      countdownSec: number;
    }
  | { type: "PHOTO"; index: number; dataUrl: string }
  | { type: "RETAKE_SHOT"; shotIndex: number }
  | { type: "OPEN_RESULT" }
  | { type: "RETAKE" }
  | { type: "CANCEL_SESSION" };
