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
  Camera,
  Check,
  Copy,
  Eye,
  Loader2,
  RotateCcw,
  SlidersHorizontal,
  Sun,
  Users,
} from "lucide-react";
import { CameraView } from "@/components/CameraView";
import { Countdown } from "@/components/Countdown";
import { StripCanvas } from "@/components/StripCanvas";
import { TemplatePicker } from "@/components/TemplatePicker";
import { DEFAULT_LIGHT_ADJUST, useCamera } from "@/hooks/useCamera";
import { usePeerRoom } from "@/hooks/usePeerRoom";
import {
  DEFAULT_BOOTH_CONFIG,
  POSE_PROMPTS,
  getShotsCount,
} from "@/lib/boothPresets";
import {
  preloadFaceDetector,
} from "@/lib/faceAlign";
import {
  preloadSegmenter,
} from "@/lib/segmentation";
import type {
  BoothConfig,
  LightAdjust,
  PeerMessage,
  PeerRole,
  RoomPhase,
} from "@/types/booth";

function findNextEmptySlot(
  myPhotos: (string | undefined)[],
  partnerPhotos: (string | undefined)[],
  total: number
): number {
  for (let i = 0; i < total; i++) {
    if (!myPhotos[i] || !partnerPhotos[i]) return i;
  }
  return -1;
}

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

  // Countdown & single-shot capture state
  const [countdownActive, setCountdownActive] = useState(false);
  const [countdownValue, setCountdownValue] = useState(3);
  const [activeShotIndex, setActiveShotIndex] = useState(0);
  const [flash, setFlash] = useState(false);
  const [processingShot, setProcessingShot] = useState(false);
  const [processingMessage, setProcessingMessage] = useState("");

  // Collected photos (sparse array indexed by shot slot)
  const [myPhotos, setMyPhotos] = useState<(string | undefined)[]>([]);
  const [partnerPhotos, setPartnerPhotos] = useState<(string | undefined)[]>([]);
  const [segmenterReady, setSegmenterReady] = useState(false);

  // Penyesuaian cahaya per pengguna (kecerahan & kontras 60–160%)
  const [myLight, setMyLight] = useState<LightAdjust>(DEFAULT_LIGHT_ADJUST);
  const [partnerLight, setPartnerLight] =
    useState<LightAdjust>(DEFAULT_LIGHT_ADJUST);

  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const configRef = useRef(config);
  const myLightRef = useRef<LightAdjust>(myLight);
  const sendMessageRef = useRef<(msg: PeerMessage) => boolean>(() => false);
  const latencyRef = useRef(80);
  const myPhotosRef = useRef<(string | undefined)[]>([]);
  const partnerPhotosRef = useRef<(string | undefined)[]>([]);

  const totalShots = useMemo(
    () => getShotsCount(config.layout),
    [config.layout]
  );

  useEffect(() => {
    configRef.current = config;
  }, [config]);

  useEffect(() => {
    myLightRef.current = myLight;
  }, [myLight]);

  useEffect(() => {
    myPhotosRef.current = myPhotos;
  }, [myPhotos]);

  useEffect(() => {
    partnerPhotosRef.current = partnerPhotos;
  }, [partnerPhotos]);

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

  // Muat model MediaPipe (segmenter multiclass + face detector) lebih awal jika user memilih mode satu frame
  useEffect(() => {
    if (config.mode === "single" && !segmenterReady) {
      Promise.all([preloadSegmenter(), preloadFaceDetector()]).then(([ok]) => {
        if (ok) setSegmenterReady(true);
      });
    }
  }, [config.mode, segmenterReady]);

  // Eksekusi hitung mundur 3-2-1 untuk SATU foto tertentu
  const runSingleShot = useCallback(
    (startAt: number, shotIdx: number, countdownSec: number) => {
      clearTimers();
      setActiveShotIndex(shotIdx);
      setPhase("countdown");
      setCountdownActive(true);
      setCountdownValue(countdownSec);
      setProcessingShot(false);

      const now = Date.now();
      const baseDelay = Math.max(0, startAt - now);

      // Tick countdown 3, 2, 1
      for (let step = 0; step < countdownSec; step++) {
        const tickDelay = baseDelay + step * 1000;
        const remaining = countdownSec - step;
        timersRef.current.push(
          setTimeout(() => {
            setCountdownActive(true);
            setCountdownValue(remaining);
          }, tickDelay)
        );
      }

      // Waktu jepretan
      const captureDelay = baseDelay + countdownSec * 1000;
      timersRef.current.push(
        setTimeout(async () => {
          setCountdownValue(0);
          setFlash(true);
          setTimeout(() => setFlash(false), 360);
          setCountdownActive(false);

          const raw = camera.captureFrame(0.86, myLightRef.current);
          if (!raw) {
            setPhase("camera");
            return;
          }

          // Kirim foto mentah agar penyusunan strip dapat melakukan
          // segmentasi multiclass, deteksi mata, color match, dan slider feather/erode live di browser.
          const updatedMy = [...myPhotosRef.current];
          updatedMy[shotIdx] = raw;
          myPhotosRef.current = updatedMy;
          setMyPhotos(updatedMy);

          sendMessageRef.current({
            type: "PHOTO",
            index: shotIdx,
            dataUrl: raw,
          });

          // Kembali ke kamera agar user bisa cek hasil & pencet tombol sendiri untuk foto berikutnya / retake
          setPhase("camera");

          const shots = getShotsCount(configRef.current.layout);
          const nextIdx = findNextEmptySlot(
            updatedMy,
            partnerPhotosRef.current,
            shots
          );
          if (nextIdx !== -1) {
            setActiveShotIndex(nextIdx);
          }
        }, captureDelay)
      );
    },
    [camera, clearTimers]
  );

  // Host menembak perintah START_SHOT sinkron dengan kompensasi delay
  const fireShotAsHost = useCallback(
    (shotIdx: number) => {
      const shots = getShotsCount(configRef.current.layout);
      const countdownSec = 3;
      const startAt = Date.now() + 450 + Math.min(latencyRef.current, 450);

      sendMessageRef.current({
        type: "START_SHOT",
        startAt,
        shotIndex: shotIdx,
        totalShots: shots,
        countdownSec,
      });

      runSingleShot(startAt, shotIdx, countdownSec);
    },
    [runSingleShot]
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
        case "LIGHT_ADJUST":
          setPartnerLight(msg.light);
          break;
        case "REQUEST_SHOT":
          // Jika host menerima permintaan jepret dari pasangan, langsung kirim aba-aba sinkron
          if (role === "host") {
            fireShotAsHost(msg.shotIndex);
          }
          break;
        case "START_SHOT":
          runSingleShot(msg.startAt, msg.shotIndex, msg.countdownSec);
          break;
        case "PHOTO":
          setPartnerPhotos((prev) => {
            const next = [...prev];
            next[msg.index] = msg.dataUrl;
            partnerPhotosRef.current = next;
            return next;
          });
          break;
        case "RETAKE_SHOT":
          clearTimers();
          setCountdownActive(false);
          setProcessingShot(false);
          setMyPhotos((prev) => {
            const next = [...prev];
            next[msg.shotIndex] = undefined;
            myPhotosRef.current = next;
            return next;
          });
          setPartnerPhotos((prev) => {
            const next = [...prev];
            next[msg.shotIndex] = undefined;
            partnerPhotosRef.current = next;
            return next;
          });
          setActiveShotIndex(msg.shotIndex);
          setPhase("camera");
          break;
        case "OPEN_RESULT":
          setCountdownActive(false);
          setProcessingShot(false);
          setPhase("result");
          break;
        case "RETAKE":
          clearTimers();
          myPhotosRef.current = [];
          partnerPhotosRef.current = [];
          setMyPhotos([]);
          setPartnerPhotos([]);
          setActiveShotIndex(0);
          setMyReady(false);
          setPartnerReady(false);
          setCountdownActive(false);
          setProcessingShot(false);
          setPhase("camera");
          break;
        case "CANCEL_SESSION":
          clearTimers();
          setCountdownActive(false);
          setProcessingShot(false);
          setPhase("camera");
          break;
        default:
          break;
      }
    },
    [clearTimers, fireShotAsHost, role, runSingleShot]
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

  useEffect(() => {
    latencyRef.current = peer.latencyMs;
  }, [peer.latencyMs]);

  // Saat baru tersambung, host mengirim config awal & masing-masing mengirim setelan cahaya agar preview sama
  useEffect(() => {
    if (peer.state === "connected") {
      if (role === "host") {
        peer.sendMessage({ type: "CONFIG", config: configRef.current });
      }
      peer.sendMessage({ type: "LIGHT_ADJUST", light: myLightRef.current });
    }
  }, [peer.state, role, peer.sendMessage]);

  const handleLightChange = (next: LightAdjust) => {
    setMyLight(next);
    if (peer.state === "connected") {
      peer.sendMessage({ type: "LIGHT_ADJUST", light: next });
    }
  };

  // Bersihkan timer saat unmount
  useEffect(() => {
    return () => {
      clearTimers();
    };
  }, [clearTimers]);

  const handleConfigChange = (next: BoothConfig) => {
    const prevShots = getShotsCount(config.layout);
    const nextShots = getShotsCount(next.layout);
    setConfig(next);
    if (nextShots !== prevShots && activeShotIndex >= nextShots) {
      setActiveShotIndex(0);
    }
    if (peer.state === "connected") {
      peer.sendMessage({ type: "CONFIG", config: next });
    }
  };

  const handleToggleReady = () => {
    const next = !myReady;
    setMyReady(next);
    peer.sendMessage({ type: "READY", ready: next });
  };

  // Tombol manual: baru hitung 3-2-1 saat user benar-benar menekan tombol
  const handleTriggerShot = (targetIndex: number = activeShotIndex) => {
    if (
      peer.state !== "connected" ||
      camera.status !== "ready" ||
      phase === "countdown" ||
      processingShot
    ) {
      return;
    }

    const safeIndex = Math.max(0, Math.min(totalShots - 1, targetIndex));
    setActiveShotIndex(safeIndex);

    if (role === "host") {
      fireShotAsHost(safeIndex);
    } else {
      peer.sendMessage({ type: "REQUEST_SHOT", shotIndex: safeIndex });
    }
  };

  // Ulang satu foto tertentu (bisa dari kamera maupun dari halaman hasil)
  const handleRetakeShot = (shotIdx: number) => {
    clearTimers();
    setCountdownActive(false);
    setProcessingShot(false);

    setMyPhotos((prev) => {
      const next = [...prev];
      next[shotIdx] = undefined;
      myPhotosRef.current = next;
      return next;
    });
    setPartnerPhotos((prev) => {
      const next = [...prev];
      next[shotIdx] = undefined;
      partnerPhotosRef.current = next;
      return next;
    });

    setActiveShotIndex(shotIdx);
    setPhase("camera");
    peer.sendMessage({ type: "RETAKE_SHOT", shotIndex: shotIdx });
  };

  // Ulang seluruh foto dari awal
  const handleRetakeAll = () => {
    clearTimers();
    myPhotosRef.current = [];
    partnerPhotosRef.current = [];
    setMyPhotos([]);
    setPartnerPhotos([]);
    setActiveShotIndex(0);
    setMyReady(false);
    setPartnerReady(false);
    setCountdownActive(false);
    setProcessingShot(false);
    setPhase("camera");
    peer.sendMessage({ type: "RETAKE" });
  };

  const handleOpenResult = () => {
    setPhase("result");
    peer.sendMessage({ type: "OPEN_RESULT" });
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
  const currentPose = POSE_PROMPTS[activeShotIndex % POSE_PROMPTS.length];

  const bothReady = myReady && partnerReady;
  const filledCount = Array.from({ length: totalShots }).filter(
    (_, i) => Boolean(myPhotos[i]) && Boolean(partnerPhotos[i])
  ).length;
  const allShotsDone = filledCount >= totalShots;
  const myOnlyWaiting =
    Boolean(myPhotos[activeShotIndex]) && !partnerPhotos[activeShotIndex];
  const isBusy = phase === "countdown" || processingShot;

  // Jika room sudah penuh (maksimal 2 orang)
  if (peer.state === "room-full") {
    return (
      <main className="min-h-dvh flex items-center justify-center p-6">
        <div className="editorial-panel max-w-sm w-full rounded-2xl p-6 text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#f7f5f2] text-[#b84a32]">
            <Users className="w-6 h-6" />
          </div>
          <h1 className="font-display text-2xl font-medium text-[#171513]">
            Room Sudah Penuh
          </h1>
          <p className="text-sm text-[#6e6860] leading-relaxed">
            Satu room Fotobooth LDR hanya bisa diisi 2 orang. Buat room baru
            untuk berfoto bersama pasanganmu.
          </p>
          <Link
            href="/"
            className="btn-ink inline-flex items-center justify-center rounded-full px-6 py-2.5 text-sm font-medium"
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
        <span className="inline-flex items-center gap-1.5 font-mono-strip text-[10px] uppercase tracking-[0.12em] text-[#2f6f52] bg-[#e9f4ee] px-2.5 py-1 rounded-full">
          <span className="h-1.5 w-1.5 rounded-full bg-[#2f6f52]" />
          Tersambung
        </span>
      );
    }
    if (peer.state === "waiting") {
      return (
        <span className="inline-flex items-center gap-1.5 font-mono-strip text-[10px] uppercase tracking-[0.12em] text-[#b84a32] bg-[#f8ece8] px-2.5 py-1 rounded-full">
          <span className="h-1.5 w-1.5 rounded-full bg-[#b84a32] animate-pulse" />
          Menunggu
        </span>
      );
    }
    if (peer.state === "disconnected") {
      return (
        <span className="inline-flex items-center gap-1.5 font-mono-strip text-[10px] uppercase tracking-[0.12em] text-red-700 bg-red-50 px-2.5 py-1 rounded-full">
          Terputus
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 font-mono-strip text-[10px] uppercase tracking-[0.12em] text-[#6e6860] bg-[#f1eee9] px-2.5 py-1 rounded-full">
        <Loader2 className="w-3 h-3 animate-spin" />
        Connecting
      </span>
    );
  };

  return (
    <main className="min-h-dvh bg-[#f5efe6]">
      {/* Burgundy top bar matching home theme */}
      <div className="bg-gradient-to-b from-[#3d0608] to-[#560b0e] text-white">
        <header className="mx-auto max-w-6xl px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 hover:bg-white/25 text-white transition"
              title="Kembali"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="font-cond text-xl font-bold uppercase tracking-wide">
                  Room {roomId}
                </h1>
                {connectionBadge()}
              </div>
              <p className="text-[11px] text-white/75">
                {role === "host"
                  ? "Kamu pembuat room (posisi kiri)"
                  : "Kamu pasangan (posisi kanan)"}
                {peer.hasTurn ? " · TURN aktif" : ""}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCopyLink}
            className="inline-flex items-center gap-1.5 rounded-full bg-white hover:bg-[#f5efe6] px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#1f1c1a] transition cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#2f6f52]" />
                Tersalin
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                Salin Link
              </>
            )}
          </button>
        </header>
      </div>

      <div className="mx-auto max-w-6xl px-4 sm:px-6 py-6 space-y-6">

        {/* Peer error alert */}
        {peer.error && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e8c5b9] bg-[#fcf3ef] px-4 py-3 text-xs sm:text-sm text-[#9c3c27]">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{peer.error}</span>
            </div>
            <button
              type="button"
              onClick={peer.reconnect}
              className="shrink-0 inline-flex items-center gap-1.5 rounded-full bg-[#9c3c27] hover:bg-[#7f2f1e] px-3.5 py-1.5 text-xs font-semibold text-white transition cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Sambung Ulang
            </button>
          </div>
        )}

        {/* Main Content */}
        {phase === "result" ? (
          <div className="grid lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 space-y-5">
              <StripCanvas
                hostPhotos={hostPhotos.map((p) => p ?? "")}
                guestPhotos={guestPhotos.map((p) => p ?? "")}
                config={config}
                onRetake={handleRetakeAll}
              />

              {/* Ulang satu foto saja langsung dari halaman hasil */}
              <div className="editorial-panel rounded-xl p-4 space-y-2.5">
                <div className="font-mono-strip text-[10px] uppercase tracking-[0.14em] text-[#6e6860]">
                  Kurang cocok di salah satu pose?
                </div>
                <div className="flex flex-wrap gap-2">
                  {Array.from({ length: totalShots }).map((_, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => handleRetakeShot(i)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#e6e1d9] bg-[#f7f5f2] hover:border-[#171513] hover:bg-white px-3 py-1.5 text-xs font-medium text-[#171513] transition cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Ulang #{i + 1}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 space-y-3">
              <div className="space-y-1">
                <h2 className="font-display text-2xl font-medium text-[#171513]">
                  Sesuaikan Strip
                </h2>
                <p className="text-xs text-[#6e6860]">
                  Ganti template, filter, latar, atau nama & kota. Perubahan
                  langsung tersinkron ke pasangan.
                </p>
              </div>
              <TemplatePicker
                config={config}
                role={role}
                onChange={handleConfigChange}
              />
            </div>
          </div>
        ) : (
          <div className="grid lg:grid-cols-12 gap-7 items-start">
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
                myLight={myLight}
                partnerLight={partnerLight}
                micEnabled={camera.micEnabled}
                micError={camera.micError}
                onToggleMic={() => {
                  camera.toggleMic();
                }}
                myReady={myReady}
                partnerReady={partnerReady}
                onRetryCamera={() => camera.startCamera()}
                onFlipCamera={() => camera.flipCamera()}
              >
                <Countdown
                  active={countdownActive}
                  count={countdownValue}
                  shotIndex={activeShotIndex}
                  totalShots={totalShots}
                  posePrompt={currentPose}
                  flash={flash}
                />

                {processingShot && (
                  <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-black/55 backdrop-blur-sm text-white p-4 text-center">
                    <Loader2 className="w-7 h-7 animate-spin" />
                    <p className="text-sm font-medium">{processingMessage}</p>
                  </div>
                )}
              </CameraView>

              {/* Action bar: Step 1 (Siap) -> Step 2 (Manual Ambil Foto 3-2-1) -> Step 3 (Lihat Hasil) */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                {!bothReady ? (
                  <button
                    type="button"
                    onClick={handleToggleReady}
                    disabled={
                      peer.state !== "connected" ||
                      camera.status !== "ready" ||
                      isBusy
                    }
                    className={`flex-1 inline-flex items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-medium transition disabled:opacity-45 cursor-pointer ${
                      myReady
                        ? "bg-[#2f6f52] hover:bg-[#275c44] text-white"
                        : "btn-ink"
                    }`}
                  >
                    {myReady ? (
                      <>
                        <Check className="w-4 h-4" />
                        Kamu siap · menunggu pasangan
                      </>
                    ) : (
                      "Siap"
                    )}
                  </button>
                ) : allShotsDone ? (
                  <>
                    <button
                      type="button"
                      onClick={handleOpenResult}
                      disabled={isBusy}
                      className="btn-ink flex-1 inline-flex items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-medium disabled:opacity-45 cursor-pointer"
                    >
                      <Eye className="w-4 h-4" />
                      Lihat Hasil Strip
                    </button>
                    <button
                      type="button"
                      onClick={handleRetakeAll}
                      disabled={isBusy}
                      className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#e6e1d9] bg-white hover:border-[#171513] px-5 py-3.5 text-sm font-medium text-[#171513] transition cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                      Ulang Semua
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleTriggerShot(activeShotIndex)}
                    disabled={
                      peer.state !== "connected" ||
                      camera.status !== "ready" ||
                      isBusy ||
                      myOnlyWaiting
                    }
                    className="btn-ink flex-1 inline-flex items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-medium disabled:opacity-45 cursor-pointer"
                  >
                    {myOnlyWaiting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Menunggu foto pasangan...
                      </>
                    ) : (
                      <>
                        <Camera className="w-4 h-4" />
                        Ambil Foto {activeShotIndex + 1}/{totalShots} (3-2-1)
                      </>
                    )}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setShowEditor((s) => !s)}
                  className="lg:hidden inline-flex items-center justify-center gap-1.5 rounded-full border border-[#e6e1d9] bg-white px-4 py-3 text-sm font-medium text-[#171513]"
                >
                  <SlidersHorizontal className="w-4 h-4" />
                  {showEditor ? "Tutup Template" : "Template"}
                </button>
              </div>

              {/* Penyesuaian cahaya per pengguna (kecerahan & kontras 60-160%) */}
              <div className="editorial-panel rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 font-mono-strip text-[10px] uppercase tracking-[0.16em] text-[#171513]">
                    <Sun className="w-3.5 h-3.5 text-[#7d1518]" />
                    Penyesuaian Cahaya (Kamu)
                  </div>
                  <button
                    type="button"
                    disabled={
                      myLight.brightness === 100 && myLight.contrast === 100
                    }
                    onClick={() => handleLightChange(DEFAULT_LIGHT_ADJUST)}
                    className="text-[11px] font-medium text-[#6e6860] hover:text-[#171513] underline disabled:opacity-40 cursor-pointer"
                  >
                    Reset
                  </button>
                </div>

                <div className="grid sm:grid-cols-2 gap-x-5 gap-y-2.5">
                  <label className="space-y-1">
                    <div className="flex justify-between text-[11px] text-[#6e6860]">
                      <span>Kecerahan</span>
                      <span className="font-mono-strip text-[#171513]">
                        {myLight.brightness}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={60}
                      max={160}
                      step={1}
                      value={myLight.brightness}
                      onChange={(e) =>
                        handleLightChange({
                          ...myLight,
                          brightness: Number(e.target.value),
                        })
                      }
                      className="w-full accent-[#1f1c1a]"
                    />
                  </label>

                  <label className="space-y-1">
                    <div className="flex justify-between text-[11px] text-[#6e6860]">
                      <span>Kontras</span>
                      <span className="font-mono-strip text-[#171513]">
                        {myLight.contrast}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={60}
                      max={160}
                      step={1}
                      value={myLight.contrast}
                      onChange={(e) =>
                        handleLightChange({
                          ...myLight,
                          contrast: Number(e.target.value),
                        })
                      }
                      className="w-full accent-[#1f1c1a]"
                    />
                  </label>
                </div>
              </div>

              {/* Petunjuk singkat saat sudah siap */}
              {bothReady && !allShotsDone && (
                <p className="text-xs text-[#6e6860] text-center sm:text-left">
                  Atur pose dulu bersama pasangan. Hitung mundur 3-2-1 hanya
                  mulai setelah salah satu menekan{" "}
                  <span className="font-semibold text-[#171513]">
                    Ambil Foto {activeShotIndex + 1}/{totalShots}
                  </span>
                  .
                </p>
              )}

              {/* Slot strip preview & retake per foto */}
              {(bothReady || filledCount > 0 || myPhotos.some(Boolean)) && (
                <div className="editorial-panel rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono-strip text-[10px] uppercase tracking-[0.16em] text-[#171513]">
                      Progres Foto · {filledCount}/{totalShots}
                    </span>
                    {filledCount > 0 && (
                      <button
                        type="button"
                        onClick={handleRetakeAll}
                        disabled={isBusy}
                        className="text-[11px] font-medium text-[#6e6860] hover:text-[#b84a32] transition cursor-pointer"
                      >
                        Reset semua
                      </button>
                    )}
                  </div>

                  <div
                    className={`grid gap-2.5 ${
                      totalShots === 4 ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-3"
                    }`}
                  >
                    {Array.from({ length: totalShots }).map((_, i) => {
                      const hImg = hostPhotos[i];
                      const gImg = guestPhotos[i];
                      const isActive = i === activeShotIndex && !allShotsDone;
                      const hasAny = Boolean(hImg || gImg);

                      return (
                        <div
                          key={i}
                          onClick={() => {
                            if (!isBusy) setActiveShotIndex(i);
                          }}
                          className={`rounded-xl border p-1.5 transition cursor-pointer ${
                            isActive
                              ? "border-[#171513] bg-[#f7f5f2]"
                              : "border-[#e6e1d9] bg-white hover:border-[#b9b2a8]"
                          }`}
                        >
                          <div className="grid grid-cols-2 gap-0.5 aspect-[4/3] overflow-hidden rounded-lg bg-[#f1eee9]">
                            {hImg ? (
                              /* eslint-disable-next-line @next/next/no-img-element */
                              <img
                                src={hImg}
                                alt={`Foto ${i + 1} kiri`}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="flex items-center justify-center text-[10px] text-[#a49e96]">
                                L
                              </div>
                            )}
                            {gImg ? (
                              /* eslint-disable-next-line @next/next/no-img-element */
                              <img
                                src={gImg}
                                alt={`Foto ${i + 1} kanan`}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="flex items-center justify-center text-[10px] text-[#a49e96]">
                                R
                              </div>
                            )}
                          </div>

                          <div className="mt-1.5 flex items-center justify-between px-0.5">
                            <span className="font-mono-strip text-[10px] text-[#6e6860]">
                              #{i + 1}
                            </span>
                            {hasAny ? (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleRetakeShot(i);
                                }}
                                className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#b84a32] hover:underline disabled:opacity-40 cursor-pointer"
                              >
                                <RotateCcw className="w-2.5 h-2.5" />
                                Ulang
                              </button>
                            ) : (
                              <span className="text-[10px] text-[#a49e96]">
                                {isActive ? "Berikutnya" : "Kosong"}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {peer.state === "waiting" && (
                <div className="editorial-panel rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-xs sm:text-sm text-[#6e6860]">
                    Bagikan link room ini ke pasanganmu agar kalian bisa mulai
                    foto bareng.
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="btn-ink shrink-0 inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium cursor-pointer"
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
                disabled={isBusy}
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
        <div className="min-h-dvh flex items-center justify-center text-[#6e6860] gap-2">
          <Loader2 className="w-5 h-5 animate-spin text-[#171513]" />
          <span className="text-sm">Membuka room...</span>
        </div>
      }
    >
      <RoomContent />
    </Suspense>
  );
}
