"use client";

import React, { useEffect, useRef } from "react";
import { CameraOff, RefreshCw, SwitchCamera, Wifi } from "lucide-react";
import { BACKDROP_PRESETS, getFilterCss } from "@/lib/boothPresets";
import type { BoothConfig, PeerRole } from "@/types/booth";
import type { CameraStatus } from "@/hooks/useCamera";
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
  myReady: boolean;
  partnerReady: boolean;
  onRetryCamera: () => void;
  onFlipCamera: () => void;
  children?: React.ReactNode;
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
  myReady,
  partnerReady,
  onRetryCamera,
  onFlipCamera,
  children,
}: CameraViewProps) {
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const el = remoteVideoRef.current;
    if (!el) return;
    if (remoteStream) {
      el.srcObject = remoteStream;
      el.play().catch(() => undefined);
    } else {
      el.srcObject = null;
    }
  }, [remoteStream]);

  const filterCss = getFilterCss(config.filter);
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
          filter: filterCss,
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

      {/* Tombol ganti kamera depan/belakang */}
      {cameraStatus === "ready" && (
        <button
          type="button"
          onClick={onFlipCamera}
          title="Balik kamera"
          className="absolute top-2.5 right-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-sm hover:bg-black/65 transition"
        >
          <SwitchCamera className="w-4 h-4" />
        </button>
      )}
    </div>
  );

  const renderRemotePanel = () => (
    <div className="relative w-full h-full overflow-hidden bg-[#2b221b]">
      <video
        ref={remoteVideoRef}
        autoPlay
        playsInline
        style={{ filter: filterCss }}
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
    <div className="space-y-2.5">
      <div
        className="relative overflow-hidden rounded-[22px] p-2 shadow-[0_14px_38px_-14px_rgba(43,33,24,0.22)] border border-[#e6dbd0] transition-colors duration-300"
        style={{ backgroundColor: config.frameColor }}
      >
        <div className="relative grid grid-cols-2 aspect-[4/3] sm:aspect-[16/10] gap-1.5 overflow-hidden rounded-[16px]">
          {/* Pembuat room selalu di kiri, pasangan di kanan */}
          <div className="relative h-full w-full overflow-hidden rounded-l-[14px]">
            {localIsLeft ? renderLocalPanel() : renderRemotePanel()}
          </div>
          <div className="relative h-full w-full overflow-hidden rounded-r-[14px]">
            {localIsLeft ? renderRemotePanel() : renderLocalPanel()}
          </div>

          {/* Overlay Countdown & Flash */}
          {children}
        </div>
      </div>

      {config.mode === "single" && (
        <div className="rounded-xl border border-[#e6dbd0] bg-[#fffdf9] px-3.5 py-2.5 text-xs text-[#766658] leading-relaxed">
          <span className="font-semibold text-[#2b2118]">
            Mode Satu Frame aktif:
          </span>{" "}
          background akan dihapus otomatis setelah jepretan lalu digabung ke
          latar <span className="font-medium">{backdrop.label}</span>. Pastikan
          cahaya terang dan posisi bahu terlihat jelas.
        </div>
      )}
    </div>
  );
}
