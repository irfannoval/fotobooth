"use client";

import React, {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Copy,
  Loader2,
  SlidersHorizontal,
  Sparkles,
  Users,
} from "lucide-react";
import { CameraView } from "@/components/CameraView";
import { Countdown } from "@/components/Countdown";
import { StripCanvas } from "@/components/StripCanvas";
import { TemplatePicker } from "@/components/TemplatePicker";
import { useCamera } from "@/hooks/useCamera";
import { usePeerRoom } from "@/hooks/usePeerRoom";
import {
  DEFAULT_BOOTH_CONFIG,
  POSE_PROMPTS,
  getShotsCount,
} from "@/lib/boothPresets";
import {
  preloadSegmenter,
  removeBackgroundFromDataUrl,
} from "@/lib/segmentation";
import type { BoothConfig, PeerMessage, PeerRole, RoomPhase } from "@/types/booth";

function RoomContent() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const roomId = useMemo(
    () => (Array.isArray(params?.id) ? params.id[0] : params?.id) ?? "",
    [params]
  );
  const role: PeerRole = searchParams.get("host") === "1" ? "host" : "guest";

  const [config, setConfig] = useState<BoothConfig>(DEFAULT_BOOTH_CONFIG);
  const [phase, setPhase] = useState<RoomPhase>("camera");
  const [myReady, setMyReady] = useState(false);
  const [partnerReady, setPartnerReady] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showEditor, setShowEditor] = useState(true);

  // Countdown & capture state
  const [countdownActive, setCountdownActive] = useState(false);
  const [countdownValue, setCountdownValue] = useState(3);
  const [currentShotIndex, setCurrentShotIndex] = useState(0);
  const [totalShots, setTotalShots] = useState(3);
  const [flash, setFlash] = useState(false);
  const [processingMessage, setProcessingMessage] = useState<string>("");

  // Collected photos
  const [myPhotos, setMyPhotos] = useState<string[]>([]);
  const [partnerPhotos, setPartnerPhotos] = useState<string[]>([]);
  const [segmenterReady, setSegmenterReady] = useState(false);

  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const configRef = useRef(config);
  const sendMessageRef = useRef<(msg: PeerMessage) => boolean>(() => false);
  const sessionStartedRef = useRef(false);

  useEffect(() => {
    configRef.current = config;
  }, [config]);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((t) => clearTimeout(t));
    timersRef.current = [];
  }, []);

  const camera = useCamera();

  // Mulai kamera otomatis saat masuk room
  useEffect(() => {
    camera.startCamera("user");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Muat model MediaPipe lebih awal jika user memilih mode satu frame
  useEffect(() => {
    if (config.mode === "single" && !segmenterReady) {
      preloadSegmenter().then((ok) => {
        if (ok) setSegmenterReady(true);
      });
    }
  }, [config.mode, segmenterReady]);

  // Eksekusi jadwal jepretan tersinkron
  const runCaptureSession = useCallback(
    (
      startAt: number,
      shots: number,
      intervalMs: number,
      countdownSec: number
    ) => {
      clearTimers();
      sessionStartedRef.current = true;
      setMyPhotos([]);
      setPartnerPhotos([]);
      setTotalShots(shots);
      setCurrentShotIndex(0);
      setPhase("countdown");
      setCountdownActive(true);
      setCountdownValue(countdownSec);

      const now = Date.now();
      const baseDelay = Math.max(0, startAt - now);

      for (let shotIdx = 0; shotIdx < shots; shotIdx++) {
        const shotStartDelay = baseDelay + shotIdx * intervalMs;

        // Tick countdown 3, 2, 1
        for (let step = 0; step < countdownSec; step++) {
          const tickDelay = shotStartDelay + step * 1000;
          const remaining = countdownSec - step;
          timersRef.current.push(
            setTimeout(() => {
              setCurrentShotIndex(shotIdx);
              setCountdownActive(true);
              setCountdownValue(remaining);
            }, tickDelay)
          );
        }

        // Waktu jepretan
        const captureDelay = shotStartDelay + countdownSec * 1000;
        timersRef.current.push(
          setTimeout(async () => {
            setCountdownValue(0);
            setFlash(true);
            setTimeout(() => setFlash(false), 380);

            const raw = camera.captureFrame(0.86);
            if (!raw) return;

            let finalPhoto = raw;
            if (configRef.current.mode === "single") {
              const processed = await removeBackgroundFromDataUrl(raw);
              finalPhoto = processed.dataUrl;
            }

            setMyPhotos((prev) => {
              const next = [...prev];
              next[shotIdx] = finalPhoto;
              return next;
            });

            sendMessageRef.current({
              type: "PHOTO",
              index: shotIdx,
              dataUrl: finalPhoto,
            });

            if (shotIdx === shots - 1) {
              setCountdownActive(false);
              setPhase("processing");
              setProcessingMessage(
                configRef.current.mode === "single"
                  ? "Menghapus background & menyatukan foto..."
                  : "Menunggu foto pasangan & menyusun strip..."
              );
            }
          }, captureDelay)
        );
      }
    },
    [camera, clearTimers]
  );

  const handlePeerMessage = useCallback(
    (msg: PeerMessage) => {
      switch (msg.type) {
        case "CONFIG":
          setConfig(msg.config);
          break;
        case "READY":
          setPartnerReady(msg.ready);
          break;
        case "START_SESSION":
          runCaptureSession(
            msg.startAt,
            msg.totalShots,
            msg.intervalMs,
            msg.countdownSec
          );
          break;
        case "PHOTO":
          setPartnerPhotos((prev) => {
            const next = [...prev];
            next[msg.index] = msg.dataUrl;
            return next;
          });
          break;
        case "RETAKE":
          clearTimers();
          sessionStartedRef.current = false;
          setMyPhotos([]);
          setPartnerPhotos([]);
          setMyReady(false);
          setPartnerReady(false);
          setCountdownActive(false);
          setPhase("camera");
          break;
        case "CANCEL_SESSION":
          clearTimers();
          sessionStartedRef.current = false;
          setCountdownActive(false);
          setMyReady(false);
          setPartnerReady(false);
          setPhase("camera");
          break;
        default:
          break;
      }
    },
    [clearTimers, runCaptureSession]
  );

  const peer = usePeerRoom({
    roomId,
    role,
    localStream: camera.stream,
    enabled: Boolean(roomId),
    onMessage: handlePeerMessage,
  });

  useEffect(() => {
    sendMessageRef.current = peer.sendMessage;
  }, [peer.sendMessage]);

  // Saat baru tersambung, host mengirim config awal agar kedua layar sinkron
  useEffect(() => {
    if (peer.state === "connected" && role === "host") {
      peer.sendMessage({ type: "CONFIG", config: configRef.current });
    }
  }, [peer.state, role, peer.sendMessage]);

  // Pemicu otomatis hitung mundur setelah KEDUA pengguna menekan Siap
  useEffect(() => {
    if (
      role === "host" &&
      peer.state === "connected" &&
      myReady &&
      partnerReady &&
      phase === "camera" &&
      !sessionStartedRef.current
    ) {
      const shots = getShotsCount(config.layout);
      const countdownSec = 3;
      const intervalMs = 4200; // 3s hitung mundur + 1.2s jeda ganti pose
      // Kompensasi delay jaringan satu arah + buffer kecil
      const startAt = Date.now() + 900 + Math.min(peer.latencyMs, 600);

      peer.sendMessage({
        type: "START_SESSION",
        startAt,
        totalShots: shots,
        intervalMs,
        countdownSec,
      });

      runCaptureSession(startAt, shots, intervalMs, countdownSec);
    }
  }, [
    role,
    peer.state,
    myReady,
    partnerReady,
    phase,
    config.layout,
    peer.latencyMs,
    peer.sendMessage,
    runCaptureSession,
  ]);

  // Pindah otomatis ke layar hasil begitu semua foto dari kedua pihak lengkap
  useEffect(() => {
    if (phase !== "processing") return;
    const myDone = myPhotos.filter(Boolean).length >= totalShots;
    const partnerDone = partnerPhotos.filter(Boolean).length >= totalShots;
    if (myDone && partnerDone) {
      setPhase("result");
      setProcessingMessage("");
      sessionStartedRef.current = false;
    }
  }, [phase, myPhotos, partnerPhotos, totalShots]);

  // Bersihkan timer saat unmount
  useEffect(() => {
    return () => {
      clearTimers();
    };
  }, [clearTimers]);

  const handleConfigChange = (next: BoothConfig) => {
    setConfig(next);
    if (peer.state === "connected") {
      peer.sendMessage({ type: "CONFIG", config: next });
    }
  };

  const handleToggleReady = () => {
    const next = !myReady;
    setMyReady(next);
    peer.sendMessage({ type: "READY", ready: next });
  };

  const handleRetake = () => {
    clearTimers();
    sessionStartedRef.current = false;
    setMyPhotos([]);
    setPartnerPhotos([]);
    setMyReady(false);
    setPartnerReady(false);
    setCountdownActive(false);
    setPhase("camera");
    peer.sendMessage({ type: "RETAKE" });
  };

  const handleCopyLink = async () => {
    const inviteUrl = `${window.location.origin}/room/${roomId}`;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Salin link undangan ini:", inviteUrl);
    }
  };

  const hostPhotos = role === "host" ? myPhotos : partnerPhotos;
  const guestPhotos = role === "host" ? partnerPhotos : myPhotos;
  const currentPose = POSE_PROMPTS[currentShotIndex % POSE_PROMPTS.length];

  // Jika room sudah penuh (maksimal 2 orang)
  if (peer.state === "room-full") {
    return (
      <main className="min-h-dvh flex items-center justify-center p-6">
        <div className="max-w-sm w-full rounded-[24px] border border-[#e6dbd0] bg-[#fffdf9] p-6 text-center space-y-4 shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#f9e8e3] text-[#c55840]">
            <Users className="w-6 h-6" />
          </div>
          <h1 className="font-display text-2xl font-semibold text-[#2b2118]">
            Room Sudah Penuh
          </h1>
          <p className="text-sm text-[#766658] leading-relaxed">
            Satu room Fotobooth LDR hanya bisa diisi 2 orang. Buat room baru
            untuk berfoto bersama pasanganmu.
          </p>
          <Link
            href="/"
            className="inline-flex items-center justify-center rounded-full bg-[#d96b52] hover:bg-[#c55840] px-6 py-2.5 text-sm font-semibold text-white transition"
          >
            Kembali ke Beranda
          </Link>
        </div>
      </main>
    );
  }

  const connectionBadge = () => {
    if (peer.state === "connected") {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e4efe9] px-3 py-1 text-xs font-medium text-[#3f6a56]">
          <span className="h-2 w-2 rounded-full bg-[#4d7c66]" />
          Tersambung
        </span>
      );
    }
    if (peer.state === "waiting") {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f9e8e3] px-3 py-1 text-xs font-medium text-[#c55840]">
          <span className="h-2 w-2 rounded-full bg-[#d96b52] animate-pulse" />
          Menunggu Pasangan
        </span>
      );
    }
    if (peer.state === "disconnected") {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1 text-xs font-medium text-red-700">
          Terputus
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f2ebe1] px-3 py-1 text-xs font-medium text-[#766658]">
        <Loader2 className="w-3 h-3 animate-spin" />
        Menghubungkan
      </span>
    );
  };

  return (
    <main className="min-h-dvh px-4 py-5 sm:py-7">
      <div className="mx-auto max-w-5xl space-y-5">
        {/* Room Header */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[#e6dbd0] bg-[#fffdf9] text-[#2b2118] hover:bg-[#f2ebe1] transition"
              title="Kembali"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-display text-lg font-semibold text-[#2b2118]">
                  Room{" "}
                  <span className="font-mono-strip text-sm text-[#d96b52]">
                    {roomId}
                  </span>
                </h1>
                {connectionBadge()}
              </div>
              <p className="text-[11px] text-[#766658]">
                {role === "host"
                  ? "Kamu pembuat room (posisi kiri)"
                  : "Kamu pasangan (posisi kanan)"}
                {peer.hasTurn ? " · TURN aktif" : ""}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#e6dbd0] bg-[#fffdf9] hover:bg-[#f2ebe1] px-3.5 py-2 text-xs font-semibold text-[#2b2118] transition"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#4d7c66]" />
                  Tersalin!
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-[#d96b52]" />
                  Salin Link
                </>
              )}
            </button>
          </div>
        </header>

        {/* Peer error alert */}
        {peer.error && (
          <div className="flex items-start gap-2.5 rounded-2xl border border-[#f2c6b8] bg-[#fff5f2] px-4 py-3 text-xs sm:text-sm text-[#a6442e]">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{peer.error}</span>
          </div>
        )}

        {/* Main Content */}
        {phase === "result" ? (
          <div className="grid lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5">
              <StripCanvas
                hostPhotos={hostPhotos}
                guestPhotos={guestPhotos}
                config={config}
                onRetake={handleRetake}
              />
            </div>
            <div className="lg:col-span-7 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#2b2118]">
                <Sparkles className="w-4 h-4 text-[#d96b52]" />
                Sesuaikan Hasil Strip
              </div>
              <p className="text-xs text-[#766658]">
                Kamu tetap bisa ganti warna frame, filter, latar, nama, atau
                kota setelah foto selesai. Perubahan otomatis tersinkron ke
                pasangan.
              </p>
              <TemplatePicker
                config={config}
                role={role}
                onChange={handleConfigChange}
              />
            </div>
          </div>
        ) : (
          <div className="grid lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 space-y-4">
              <CameraView
                role={role}
                localVideoRef={camera.videoRef}
                remoteStream={peer.remoteStream}
                cameraStatus={camera.status}
                cameraError={camera.error}
                facingMode={camera.facingMode}
                peerState={peer.state}
                latencyMs={peer.latencyMs}
                config={config}
                myReady={myReady}
                partnerReady={partnerReady}
                onRetryCamera={() => camera.startCamera()}
                onFlipCamera={() => camera.flipCamera()}
              >
                <Countdown
                  active={countdownActive}
                  count={countdownValue}
                  shotIndex={currentShotIndex}
                  totalShots={totalShots}
                  posePrompt={currentPose}
                  flash={flash}
                />

                {phase === "processing" && (
                  <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-black/55 backdrop-blur-sm text-white p-4 text-center">
                    <Loader2 className="w-8 h-8 animate-spin text-[#f2a07b]" />
                    <p className="text-sm font-medium">{processingMessage}</p>
                  </div>
                )}
              </CameraView>

              {/* Action bar: tombol Siap */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <button
                  type="button"
                  onClick={handleToggleReady}
                  disabled={
                    peer.state !== "connected" ||
                    camera.status !== "ready" ||
                    phase === "countdown" ||
                    phase === "processing"
                  }
                  className={`flex-1 inline-flex items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm sm:text-base font-semibold transition shadow-sm disabled:opacity-50 ${
                    myReady
                      ? "bg-[#4d7c66] hover:bg-[#3f6a56] text-white"
                      : "bg-[#d96b52] hover:bg-[#c55840] text-white"
                  }`}
                >
                  {myReady ? (
                    <>
                      <Check className="w-4 h-4" />
                      {partnerReady
                        ? "Mulai..."
                        : "Kamu Siap · Menunggu pasangan"}
                    </>
                  ) : (
                    "Siap Foto!"
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setShowEditor((s) => !s)}
                  className="lg:hidden inline-flex items-center justify-center gap-1.5 rounded-full border border-[#e6dbd0] bg-[#fffdf9] px-4 py-3 text-sm font-medium text-[#2b2118]"
                >
                  <SlidersHorizontal className="w-4 h-4 text-[#d96b52]" />
                  {showEditor ? "Tutup Template" : "Atur Template"}
                </button>
              </div>

              {peer.state === "waiting" && (
                <div className="rounded-2xl border border-[#e6dbd0] bg-[#fffdf9] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-xs sm:text-sm text-[#766658]">
                    Bagikan link room ini ke pasanganmu agar kalian bisa mulai
                    foto bareng.
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="shrink-0 inline-flex items-center justify-center gap-1.5 rounded-full bg-[#2b2118] hover:bg-[#403226] px-4 py-2 text-xs font-semibold text-[#faf6f0] transition"
                  >
                    {copied ? "Link Tersalin" : "Salin Link Undangan"}
                  </button>
                </div>
              )}
            </div>

            <div
              className={`lg:col-span-5 ${
                showEditor ? "block" : "hidden lg:block"
              }`}
            >
              <TemplatePicker
                config={config}
                role={role}
                disabled={phase === "countdown" || phase === "processing"}
                onChange={handleConfigChange}
              />
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

export default function RoomPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh flex items-center justify-center text-[#766658] gap-2">
          <Loader2 className="w-5 h-5 animate-spin text-[#d96b52]" />
          <span className="text-sm">Membuka room...</span>
        </div>
      }
    >
      <RoomContent />
    </Suspense>
  );
}
