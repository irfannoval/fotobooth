export type StripLayout =
  | "ldr-air"
  | "theater-show"
  | "spiderman"
  | "airmail"
  | "polaroid-film";
export type FrameMode = "split" | "single";
export type BackdropPreset =
  | "cream"
  | "sunset"
  | "midnight"
  | "meadow"
  | "blush"
  | "studio";
export type FilterPreset = "normal" | "warm" | "bw" | "vintage" | "soft";
export type RoomPhase =
  | "lobby"
  | "camera"
  | "countdown"
  | "processing"
  | "result";
export type PeerRole = "host" | "guest";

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
}

export type PeerMessage =
  | { type: "HELLO"; name: string; city: string; role: PeerRole }
  | { type: "ROOM_FULL" }
  | { type: "CONFIG"; config: BoothConfig }
  | { type: "READY"; ready: boolean }
  | { type: "PING"; t0: number }
  | { type: "PONG"; t0: number; t1: number }
  | {
      type: "START_SESSION";
      startAt: number;
      totalShots: number;
      intervalMs: number;
      countdownSec: number;
    }
  | { type: "PHOTO"; index: number; dataUrl: string }
  | { type: "RETAKE" }
  | { type: "CANCEL_SESSION" };
