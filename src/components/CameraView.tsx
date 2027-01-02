"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  CameraOff,
  Mic,
  MicOff,
  RefreshCw,
  SwitchCamera,
  Volume2,
  Wifi,
} from "lucide-react";
import { BACKDROP_PRESETS, getFilterCss } from "@/lib/boothPresets";
import type { BoothConfig, LightAdjust, PeerRole } from "@/types/booth";
import type { CameraStatus } from "@/hooks/useCamera";
import { DEFAULT_LIGHT_ADJUST } from "@/hooks/useCamera";
import type { PeerConnectionState } from "@/hooks/usePeerRoom";

interface CameraViewProps {
  role: PeerRole;
  localVideoRef: React.RefObject<HTMLVideoElement | null>;
  remoteStream: MediaStream | null;
  cameraStatus: CameraStatus;
  cameraError: string | null;
  facingMode: "user" | "environment";
  peerState: PeerConnectionState;
  latencyMs: number;
  config: BoothConfig;
  myLight?: LightAdjust;
  partnerLight?: LightAdjust;
  micEnabled?: boolean;
  micError?: string | null;
  onToggleMic?: () => void;
  myReady: boolean;
  partnerReady: boolean;
  onRetryCamera: () => void;
  onFlipCamera: () => void;
  children?: React.ReactNode;
}

function combineVideoFilter(baseCss: string, light: LightAdjust): string {
  const lightCss = `brightness(${light.brightness}%) contrast(${light.contrast}%)`;
  if (!baseCss || baseCss === "none") return lightCss;
  return `${baseCss} ${lightCss}`;
}

export function CameraView({
  role,
  localVideoRef,
  remoteStream,
  cameraStatus,
  cameraError,
  facingMode,
  peerState,
  latencyMs,
  config,
  myLight = DEFAULT_LIGHT_ADJUST,
  partnerLight = DEFAULT_LIGHT_ADJUST,
  micEnabled = false,
  micError = null,
  onToggleMic,
  myReady,
  partnerReady,
  onRetryCamera,
  onFlipCamera,
  children,
}: CameraViewProps) {
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const [audioBlocked, setAudioBlocked] = useState(false);

  useEffect(() => {
    const el = remoteVideoRef.current;
    if (!el) return;

    if (!remoteStream) {
      el.srcObject = null;
      setAudioBlocked(false);
      return;
    }

    el.srcObject = remoteStream;
    const hasAudio = remoteStream.getAudioTracks().length > 0;

    // Coba putar dengan suara; jika autoplay diblokir browser (Safari iOS / Chrome Android),
    // putar tanpa suara dan tampilkan tombol "Ketuk untuk dengar".
    el.muted = false;
    el.play()
      .then(() => {
        setAudioBlocked(false);
      })
      .catch(() => {
        el.muted = true;
        el.play().catch(() => undefined);
        if (hasAudio) {
          setAudioBlocked(true);
        }
      });
  }, [remoteStream]);

  const handleEnableRemoteAudio = () => {
    const el = remoteVideoRef.current;
    if (!el) return;
    el.muted = false;
    el.play()
      .then(() => setAudioBlocked(false))
      .catch(() => undefined);
  };

  const baseFilterCss = getFilterCss(config.filter);
  const localFilterCss = combineVideoFilter(baseFilterCss, myLight);
  const remoteFilterCss = combineVideoFilter(baseFilterCss, partnerLight);

  const backdrop =
    BACKDROP_PRESETS.find((b) => b.id === config.backdrop) ??
    BACKDROP_PRESETS[0];

  const leftLabel = `${config.hostName || "Pembuat room"}${
    config.hostCity ? ` · ${config.hostCity}` : ""
  }`;
  const rightLabel = `${config.guestName || "Pasangan"}${
    config.guestCity ? ` · ${config.guestCity}` : ""
  }`;

  const localIsLeft = role === "host";

  const renderLocalPanel = () => (
    <div className="relative w-full h-full overflow-hidden bg-[#1e1813]">
      <video
        ref={localVideoRef}
        autoPlay
        playsInline
        muted
        style={{
          filter: localFilterCss,
          transform: facingMode === "user" ? "scaleX(-1)" : "none",
        }}
        className="w-full h-full object-cover"
      />

      {cameraStatus !== "ready" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-4 text-center bg-[#231b15]/95 text-[#faf6f0]">
          <CameraOff className="w-8 h-8 text-[#d96b52]" />
          <p className="text-xs sm:text-sm leading-relaxed max-w-[220px]">
            {cameraStatus === "requesting"
              ? "Menyiapkan kamera..."
              : cameraError || "Kamera belum aktif."}
          </p>
          {cameraStatus === "error" && (
            <button
              type="button"
              onClick={onRetryCamera}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#d96b52] hover:bg-[#c55840] px-3.5 py-1.5 text-xs font-medium text-white transition"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Coba Lagi
            </button>
          )}
        </div>
      )}

      {/* Panduan oval kepala & garis mata untuk memudahkan penyamaan ukuran */}
      {cameraStatus === "ready" && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="xMidYMid slice"
            className="h-full w-full opacity-55"
          >
            <ellipse
              cx="50"
              cy="44"
              rx="18"
              ry="24"
              fill="none"
              stroke="white"
              strokeWidth="0.7"
              strokeDasharray="2.2 2"
            />
            <line
              x1="12"
              y1="40"
              x2="88"
              y2="40"
              stroke="rgba(255,255,255,0.85)"
              strokeWidth="0.55"
              strokeDasharray="1.8 1.8"
            />
            <text
              x="50"
              y="37"
              textAnchor="middle"
              fill="white"
              fontSize="3.4"
              fontWeight="600"
              letterSpacing="0.4"
            >
              GARIS MATA
            </text>
          </svg>
        </div>
      )}

      {/* Label nama + status siap */}
      <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2 pointer-events-none">
        <span className="truncate rounded-full bg-black/55 backdrop-blur-sm px-2.5 py-1 text-[11px] font-medium text-white">
          {localIsLeft ? leftLabel : rightLabel} (Kamu)
        </span>
        {myReady && (
          <span className="shrink-0 rounded-full bg-[#4d7c66] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-white">
            Siap
          </span>
        )}
      </div>

      {/* Tombol mikrofon & ganti kamera */}
      {cameraStatus === "ready" && (
        <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
          {onToggleMic && (
            <button
              type="button"
              onClick={onToggleMic}
              title={micEnabled ? "Matikan mikrofon" : "Nyalakan mikrofon"}
              aria-label={
                micEnabled ? "Matikan mikrofon" : "Nyalakan mikrofon"
              }
              className={`flex h-8 w-8 items-center justify-center rounded-full backdrop-blur-sm transition cursor-pointer ${
                micEnabled
                  ? "bg-[#2f6f52] text-white hover:bg-[#275c44]"
                  : "bg-black/45 text-white hover:bg-black/65"
              }`}
            >
              {micEnabled ? (
                <Mic className="w-4 h-4" />
              ) : (
                <MicOff className="w-4 h-4" />
              )}
            </button>
          )}
          <button
            type="button"
            onClick={onFlipCamera}
            title="Balik kamera"
            aria-label="Balik kamera"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-sm hover:bg-black/65 transition cursor-pointer"
          >
            <SwitchCamera className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );

  const renderRemotePanel = () => (
    <div className="relative w-full h-full overflow-hidden bg-[#2b221b]">
      <video
        ref={remoteVideoRef}
        autoPlay
        playsInline
        style={{ filter: remoteFilterCss }}
        className="w-full h-full object-cover"
      />

      {!remoteStream && (
        <div
          className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-4 text-center"
          style={{
            background: `linear-gradient(135deg, ${backdrop.colors[0]}33, ${backdrop.colors[1]}33)`,
          }}
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-[#faf6f0]/80">
            <Wifi className="w-5 h-5" />
          </div>
          <p className="text-xs text-[#faf6f0]/85 max-w-[200px] leading-relaxed">
            {peerState === "connected"
              ? "Menunggu kamera pasangan..."
              : peerState === "waiting"
              ? "Menunggu pasangan masuk room"
              : peerState === "disconnected"
              ? "Koneksi pasangan terputus"
              : "Menghubungkan ke pasangan..."}
          </p>
        </div>
      )}

      {/* Tombol "Ketuk untuk dengar" bila autoplay audio diblokir */}
      {remoteStream && audioBlocked && (
        <button
          type="button"
          onClick={handleEnableRemoteAudio}
          className="absolute top-2.5 right-2.5 z-10 inline-flex items-center gap-1.5 rounded-full bg-black/70 hover:bg-black/85 px-3 py-1.5 text-[11px] font-semibold text-white backdrop-blur-sm shadow-md transition cursor-pointer"
        >
          <Volume2 className="w-3.5 h-3.5" />
          Ketuk untuk dengar
        </button>
      )}

      <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2 pointer-events-none">
        <span className="truncate rounded-full bg-black/55 backdrop-blur-sm px-2.5 py-1 text-[11px] font-medium text-white">
          {localIsLeft ? rightLabel : leftLabel}
        </span>
        {partnerReady && (
          <span className="shrink-0 rounded-full bg-[#4d7c66] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-white">
            Siap
          </span>
        )}
      </div>

      {peerState === "connected" && (
        <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 rounded-full bg-black/45 px-2 py-0.5 text-[10px] font-mono-strip text-white/90 backdrop-blur-sm">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
          {latencyMs}ms
        </span>
      )}
    </div>
  );

  return (
    <div className="space-y-3">
      <div className="relative overflow-hidden rounded-2xl bg-white p-2 border border-[#e6e1d9] shadow-[0_18px_46px_-26px_rgba(23,21,19,0.22)]">
        <div className="relative grid grid-cols-2 aspect-[4/3] sm:aspect-[16/10] gap-1.5 overflow-hidden rounded-xl">
          {/* Pembuat room selalu di kiri, pasangan di kanan */}
          <div className="relative h-full w-full overflow-hidden rounded-l-lg">
            {localIsLeft ? renderLocalPanel() : renderRemotePanel()}
          </div>
          <div className="relative h-full w-full overflow-hidden rounded-r-lg">
            {localIsLeft ? renderRemotePanel() : renderLocalPanel()}
          </div>

          {/* Overlay Countdown & Flash */}
          {children}
        </div>
      </div>

      {micError && (
        <div className="rounded-xl border border-[#e8d5b9] bg-[#fdf9f2] px-3.5 py-2 text-xs text-[#7c5c26]">
          {micError}
        </div>
      )}

      {config.mode === "single" && config.layout !== "ldr-air" && (
        <div className="editorial-panel rounded-xl px-4 py-3 text-xs text-[#6e6860] leading-relaxed">
          <span className="font-semibold text-[#171513]">
            Mode Satu Frame AI aktif:
          </span>{" "}
          background dihapus otomatis lalu digabung ke latar{" "}
          <span className="font-medium text-[#171513]">{backdrop.label}</span>.
          Pastikan cahaya cukup terang dan bahu terlihat jelas.
        </div>
      )}
    </div>
  );
}
