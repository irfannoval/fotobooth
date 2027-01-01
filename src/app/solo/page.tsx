"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Camera,
  CameraOff,
  Eye,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  SwitchCamera,
  User,
} from "lucide-react";
import { Countdown } from "@/components/Countdown";
import { StripCanvas } from "@/components/StripCanvas";
import { TemplatePicker } from "@/components/TemplatePicker";
import { useCamera } from "@/hooks/useCamera";
import {
  DEFAULT_BOOTH_CONFIG,
  POSE_PROMPTS,
  getFilterCss,
  getShotsCount,
} from "@/lib/boothPresets";
import { preloadFaceDetector } from "@/lib/faceAlign";
import { preloadSegmenter } from "@/lib/segmentation";
import type { BoothConfig } from "@/types/booth";

function findNextEmpty(photos: (string | undefined)[], total: number): number {
  for (let i = 0; i < total; i++) {
    if (!photos[i]) return i;
  }
  return -1;
}

export default function SoloPage() {
  const [config, setConfig] = useState<BoothConfig>({
    ...DEFAULT_BOOTH_CONFIG,
    mode: "split",
    hostName: "Aku",
    hostCity: "Jakarta",
  });
  const [phase, setPhase] = useState<"camera" | "countdown" | "result">(
    "camera"
  );
  const [photos, setPhotos] = useState<(string | undefined)[]>([]);
  const [activeShotIndex, setActiveShotIndex] = useState(0);
  const [countdownActive, setCountdownActive] = useState(false);
  const [countdownValue, setCountdownValue] = useState(3);
  const [flash, setFlash] = useState(false);
  const [showEditor, setShowEditor] = useState(true);
  const [modelsLoaded, setModelsLoaded] = useState(false);

  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const photosRef = useRef<(string | undefined)[]>([]);
  const layoutRef = useRef(config.layout);

  const totalShots = useMemo(
    () => getShotsCount(config.layout),
    [config.layout]
  );

  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);

  useEffect(() => {
    layoutRef.current = config.layout;
  }, [config.layout]);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((t) => clearTimeout(t));
    timersRef.current = [];
  }, []);

  const camera = useCamera();

  useEffect(() => {
    camera.startCamera("user");
    return () => clearTimers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Preload model AI lebih awal bila user memilih mode Hapus Latar AI
  useEffect(() => {
    if (config.mode === "single" && !modelsLoaded) {
      Promise.all([preloadSegmenter(), preloadFaceDetector()]).then(([ok]) => {
        if (ok) setModelsLoaded(true);
      });
    }
  }, [config.mode, modelsLoaded]);

  const handleConfigChange = (next: BoothConfig) => {
    const prevShots = getShotsCount(config.layout);
    const nextShots = getShotsCount(next.layout);
    setConfig(next);
    if (nextShots !== prevShots && activeShotIndex >= nextShots) {
      setActiveShotIndex(0);
    }
  };

  // Hitung mundur 3-2-1 hanya saat user menekan tombol Ambil Foto
  const handleTriggerShot = (targetIndex: number = activeShotIndex) => {
    if (camera.status !== "ready" || phase === "countdown") return;

    const safeIdx = Math.max(0, Math.min(totalShots - 1, targetIndex));
    clearTimers();
    setActiveShotIndex(safeIdx);
    setPhase("countdown");
    setCountdownActive(true);
    setCountdownValue(3);

    const countdownSec = 3;
    for (let step = 0; step < countdownSec; step++) {
      const remaining = countdownSec - step;
      timersRef.current.push(
        setTimeout(() => {
          setCountdownValue(remaining);
        }, step * 1000)
      );
    }

    timersRef.current.push(
      setTimeout(() => {
        setCountdownValue(0);
        setFlash(true);
        setTimeout(() => setFlash(false), 360);
        setCountdownActive(false);

        const raw = camera.captureFrame(0.88);
        if (raw) {
          const updated = [...photosRef.current];
          updated[safeIdx] = raw;
          photosRef.current = updated;
          setPhotos(updated);

          const nextIdx = findNextEmpty(
            updated,
            getShotsCount(layoutRef.current)
          );
          if (nextIdx !== -1) {
            setActiveShotIndex(nextIdx);
          }
        }
        setPhase("camera");
      }, countdownSec * 1000)
    );
  };

  const handleRetakeShot = (idx: number) => {
    clearTimers();
    setCountdownActive(false);
    setPhotos((prev) => {
      const next = [...prev];
      next[idx] = undefined;
      photosRef.current = next;
      return next;
    });
    setActiveShotIndex(idx);
    setPhase("camera");
  };

  const handleRetakeAll = () => {
    clearTimers();
    setCountdownActive(false);
    photosRef.current = [];
    setPhotos([]);
    setActiveShotIndex(0);
    setPhase("camera");
  };

  const filledCount = Array.from({ length: totalShots }).filter((_, i) =>
    Boolean(photos[i])
  ).length;
  const allShotsDone = filledCount >= totalShots;
  const currentPose = POSE_PROMPTS[activeShotIndex % POSE_PROMPTS.length];
  const filterCss = getFilterCss(config.filter);
  const isBusy = phase === "countdown";

  return (
    <main className="min-h-dvh bg-[#f5efe6]">
      {/* Header burgundy seragam */}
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
              <div className="flex items-center gap-2">
                <h1 className="font-cond text-xl font-bold uppercase tracking-wide">
                  Mode Solo
                </h1>
                <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 font-mono-strip text-[10px] uppercase tracking-wider">
                  <User className="w-3 h-3" />1 HP
                </span>
              </div>
              <p className="text-[11px] text-white/75">
                Foto sendiri langsung dari satu perangkat — tanpa perlu link room.
              </p>
            </div>
          </div>

          <Link
            href="/preview"
            className="rounded-full bg-white hover:bg-[#f5efe6] px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#1f1c1a] transition"
          >
            Preview
          </Link>
        </header>
      </div>

      <div className="mx-auto max-w-6xl px-4 sm:px-6 py-6 space-y-6">
        {phase === "result" ? (
          <div className="grid lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 space-y-5">
              <StripCanvas
                hostPhotos={photos.map((p) => p ?? "")}
                guestPhotos={[]}
                config={config}
                solo
                onRetake={handleRetakeAll}
              />

              {/* Ulang satu pose langsung dari hasil */}
              <div className="editorial-panel rounded-xl p-4 space-y-2.5">
                <div className="font-mono-strip text-[10px] uppercase tracking-[0.14em] text-[#6b6158]">
                  Mau ulang salah satu pose?
                </div>
                <div className="flex flex-wrap gap-2">
                  {Array.from({ length: totalShots }).map((_, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => handleRetakeShot(i)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#e2d8ca] bg-[#f5efe6] hover:border-[#1f1c1a] hover:bg-white px-3 py-1.5 text-xs font-medium text-[#1f1c1a] transition cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Ulang #{i + 1}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 space-y-3">
              <h2 className="font-cond text-3xl font-bold uppercase text-[#1f1c1a]">
                Sesuaikan Strip
              </h2>
              <TemplatePicker
                config={config}
                role="host"
                solo
                onChange={handleConfigChange}
              />
            </div>
          </div>
        ) : (
          <div className="grid lg:grid-cols-12 gap-7 items-start">
            <div className="lg:col-span-7 space-y-4">
              {/* Single Camera Preview */}
              <div className="relative overflow-hidden rounded-2xl bg-white p-2 border border-[#e2d8ca] shadow-[0_18px_46px_-26px_rgba(31,28,26,0.25)]">
                <div className="relative aspect-[4/3] sm:aspect-[16/11] w-full overflow-hidden rounded-xl bg-[#1f1c1a]">
                  <video
                    ref={camera.videoRef}
                    autoPlay
                    playsInline
                    muted
                    style={{
                      filter: filterCss,
                      transform:
                        camera.facingMode === "user" ? "scaleX(-1)" : "none",
                    }}
                    className="w-full h-full object-cover"
                  />

                  {/* Panduan oval kepala & garis mata */}
                  {camera.status === "ready" && (
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                      <svg
                        viewBox="0 0 100 100"
                        preserveAspectRatio="xMidYMid slice"
                        className="h-full w-full opacity-50"
                      >
                        <ellipse
                          cx="50"
                          cy="44"
                          rx="16"
                          ry="24"
                          fill="none"
                          stroke="white"
                          strokeWidth="0.65"
                          strokeDasharray="2.2 2"
                        />
                        <line
                          x1="15"
                          y1="40"
                          x2="85"
                          y2="40"
                          stroke="rgba(255,255,255,0.85)"
                          strokeWidth="0.5"
                          strokeDasharray="1.8 1.8"
                        />
                        <text
                          x="50"
                          y="37"
                          textAnchor="middle"
                          fill="white"
                          fontSize="3.2"
                          fontWeight="600"
                          letterSpacing="0.4"
                        >
                          GARIS MATA
                        </text>
                      </svg>
                    </div>
                  )}

                  {camera.status !== "ready" && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-4 text-center bg-[#1f1c1a]/95 text-white">
                      <CameraOff className="w-8 h-8 text-[#c9a15d]" />
                      <p className="text-sm max-w-xs leading-relaxed">
                        {camera.status === "requesting"
                          ? "Menyiapkan kamera..."
                          : camera.error || "Kamera belum aktif."}
                      </p>
                      {camera.status === "error" && (
                        <button
                          type="button"
                          onClick={() => camera.startCamera()}
                          className="inline-flex items-center gap-1.5 rounded-full bg-white text-[#1f1c1a] px-4 py-2 text-xs font-bold uppercase tracking-wider cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          Coba Lagi
                        </button>
                      )}
                    </div>
                  )}

                  {/* Flip Camera button */}
                  {camera.status === "ready" && (
                    <button
                      type="button"
                      onClick={() => camera.flipCamera()}
                      title="Balik kamera"
                      className="absolute top-3 right-3 flex h-9 w-9 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-sm hover:bg-black/70 transition cursor-pointer"
                    >
                      <SwitchCamera className="w-4 h-4" />
                    </button>
                  )}

                  <Countdown
                    active={countdownActive}
                    count={countdownValue}
                    shotIndex={activeShotIndex}
                    totalShots={totalShots}
                    posePrompt={currentPose}
                    flash={flash}
                  />
                </div>
              </div>

              {/* Action bar */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                {allShotsDone ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setPhase("result")}
                      disabled={isBusy}
                      className="btn-ink flex-1 inline-flex items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-bold uppercase tracking-wider disabled:opacity-45 cursor-pointer"
                    >
                      <Eye className="w-4 h-4" />
                      Lihat Hasil Strip
                    </button>
                    <button
                      type="button"
                      onClick={handleRetakeAll}
                      disabled={isBusy}
                      className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#e2d8ca] bg-white hover:border-[#1f1c1a] px-5 py-3.5 text-sm font-medium text-[#1f1c1a] transition cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                      Ulang Semua
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleTriggerShot(activeShotIndex)}
                    disabled={camera.status !== "ready" || isBusy}
                    className="btn-ink flex-1 inline-flex items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-bold uppercase tracking-wider disabled:opacity-45 cursor-pointer"
                  >
                    <Camera className="w-4 h-4" />
                    Ambil Foto {activeShotIndex + 1}/{totalShots} (3-2-1)
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setShowEditor((s) => !s)}
                  className="lg:hidden inline-flex items-center justify-center gap-1.5 rounded-full border border-[#e2d8ca] bg-white px-4 py-3 text-sm font-medium text-[#1f1c1a]"
                >
                  <SlidersHorizontal className="w-4 h-4" />
                  {showEditor ? "Tutup Template" : "Template"}
                </button>
              </div>

              {/* Progres Foto & Retake per slot */}
              <div className="editorial-panel rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono-strip text-[10px] uppercase tracking-[0.16em] text-[#1f1c1a]">
                    Progres Foto · {filledCount}/{totalShots}
                  </span>
                  {filledCount > 0 && (
                    <button
                      type="button"
                      onClick={handleRetakeAll}
                      disabled={isBusy}
                      className="text-[11px] font-medium text-[#6b6158] hover:text-[#7d1518] transition cursor-pointer"
                    >
                      Reset semua
                    </button>
                  )}
                </div>

                <div
                  className={`grid gap-2.5 ${
                    totalShots === 4
                      ? "grid-cols-2 sm:grid-cols-4"
                      : "grid-cols-3"
                  }`}
                >
                  {Array.from({ length: totalShots }).map((_, i) => {
                    const img = photos[i];
                    const isActive = i === activeShotIndex && !allShotsDone;

                    return (
                      <div
                        key={i}
                        onClick={() => {
                          if (!isBusy) setActiveShotIndex(i);
                        }}
                        className={`rounded-xl border p-1.5 transition cursor-pointer ${
                          isActive
                            ? "border-[#1f1c1a] bg-[#f5efe6]"
                            : "border-[#e2d8ca] bg-white hover:border-[#b5a998]"
                        }`}
                      >
                        <div className="aspect-[4/3] overflow-hidden rounded-lg bg-[#ede6db] flex items-center justify-center">
                          {img ? (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              src={img}
                              alt={`Foto ${i + 1}`}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span className="text-[10px] text-[#9b9084]">
                              #{i + 1}
                            </span>
                          )}
                        </div>

                        <div className="mt-1.5 flex items-center justify-between px-0.5">
                          <span className="font-mono-strip text-[10px] text-[#6b6158]">
                            #{i + 1}
                          </span>
                          {img ? (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleRetakeShot(i);
                              }}
                              className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#7d1518] hover:underline disabled:opacity-40 cursor-pointer"
                            >
                              <RotateCcw className="w-2.5 h-2.5" />
                              Ulang
                            </button>
                          ) : (
                            <span className="text-[10px] text-[#9b9084]">
                              {isActive ? "Berikutnya" : "Kosong"}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div
              className={`lg:col-span-5 ${
                showEditor ? "block" : "hidden lg:block"
              }`}
            >
              <TemplatePicker
                config={config}
                role="host"
                solo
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
