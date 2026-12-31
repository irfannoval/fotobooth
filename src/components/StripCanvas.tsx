"use client";

import React, { useEffect, useState } from "react";
import { Download, Loader2, RotateCcw, Share2 } from "lucide-react";
import { composeStrip } from "@/lib/stripComposer";
import type { BoothConfig } from "@/types/booth";

interface StripCanvasProps {
  hostPhotos: string[];
  guestPhotos: string[];
  config: BoothConfig;
  onRetake: () => void;
}

export function StripCanvas({
  hostPhotos,
  guestPhotos,
  config,
  onRetake,
}: StripCanvasProps) {
  const [stripUrl, setStripUrl] = useState<string | null>(null);
  const [rendering, setRendering] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setRendering(true);
    setError(null);

    composeStrip(hostPhotos, guestPhotos, config)
      .then((url) => {
        if (!cancelled) {
          setStripUrl(url);
          setRendering(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError("Gagal menyusun strip foto. Coba ulangi foto.");
          setRendering(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [hostPhotos, guestPhotos, config]);

  const handleDownload = () => {
    if (!stripUrl) return;
    const slug = `${config.hostName || "aku"}-${config.guestName || "kamu"}`
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-");
    const link = document.createElement("a");
    link.href = stripUrl;
    link.download = `fotobooth-ldr-${config.layout}-${slug}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const handleShare = async () => {
    if (!stripUrl || !navigator.share) {
      handleDownload();
      return;
    }
    try {
      const res = await fetch(stripUrl);
      const blob = await res.blob();
      const file = new File([blob], "fotobooth-ldr.png", { type: "image/png" });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: "Fotobooth LDR",
          text: `${config.hostName} & ${config.guestName}`,
        });
      } else {
        handleDownload();
      }
    } catch {
      // Pengguna membatalkan share sheet
    }
  };

  return (
    <div className="flex flex-col items-center gap-5">
      <div className="relative w-full max-w-[390px] rounded-[28px] bg-white p-3.5 shadow-[0_26px_60px_-20px_rgba(45,33,28,0.28)] transition-transform duration-300 hover:rotate-[0.6deg]">
        {rendering && !stripUrl ? (
          <div className="flex aspect-[3/5] w-full flex-col items-center justify-center gap-3 text-[#78665e]">
            <Loader2 className="h-8 w-8 animate-spin text-[#f06449]" />
            <p className="text-sm font-semibold">Meracik strip kalian...</p>
          </div>
        ) : error ? (
          <div className="flex aspect-[3/4] w-full items-center justify-center p-6 text-center text-sm text-[#c55840]">
            {error}
          </div>
        ) : (
          stripUrl && (
            <div className="relative overflow-hidden rounded-[18px]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={stripUrl}
                alt="Hasil strip Fotobooth LDR"
                className="w-full h-auto block"
              />
              {rendering && (
                <div className="absolute inset-0 flex items-center justify-center bg-white/45 backdrop-blur-[2px]">
                  <Loader2 className="h-7 w-7 animate-spin text-[#f06449]" />
                </div>
              )}
            </div>
          )
        )}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2.5 w-full max-w-[390px]">
        <button
          type="button"
          onClick={handleDownload}
          disabled={!stripUrl}
          className="pill-btn-primary flex-1 min-w-[145px] inline-flex items-center justify-center gap-2 rounded-full px-5 py-3.5 text-sm font-bold disabled:opacity-50 cursor-pointer"
        >
          <Download className="w-4 h-4" />
          Download
        </button>
        <button
          type="button"
          onClick={handleShare}
          disabled={!stripUrl}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-white/90 hover:bg-white px-4 py-3.5 text-sm font-semibold text-[#2d211c] shadow-sm transition disabled:opacity-50 cursor-pointer"
        >
          <Share2 className="w-4 h-4 text-[#f06449]" />
          Bagikan
        </button>
        <button
          type="button"
          onClick={onRetake}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-white/90 hover:bg-white px-4 py-3.5 text-sm font-semibold text-[#2d211c] shadow-sm transition cursor-pointer"
        >
          <RotateCcw className="w-4 h-4 text-[#78665e]" />
          Ulang
        </button>
      </div>
    </div>
  );
}
