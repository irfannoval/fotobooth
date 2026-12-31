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
    link.download = `fotobooth-ldr-${slug}.png`;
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
    <div className="flex flex-col items-center gap-4">
      <div className="relative w-full max-w-[380px] rounded-[24px] border border-[#e6dbd0] bg-[#fffdf9] p-3 shadow-[0_18px_46px_-18px_rgba(43,33,24,0.28)]">
        {rendering && !stripUrl ? (
          <div className="flex aspect-[3/5] w-full flex-col items-center justify-center gap-3 text-[#766658]">
            <Loader2 className="h-7 w-7 animate-spin text-[#d96b52]" />
            <p className="text-sm font-medium">Menyusun strip foto...</p>
          </div>
        ) : error ? (
          <div className="flex aspect-[3/4] w-full items-center justify-center p-6 text-center text-sm text-[#c55840]">
            {error}
          </div>
        ) : (
          stripUrl && (
            <div className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={stripUrl}
                alt="Hasil strip Fotobooth LDR"
                className="w-full h-auto rounded-[16px] block"
              />
              {rendering && (
                <div className="absolute inset-0 flex items-center justify-center rounded-[16px] bg-white/45 backdrop-blur-[1px]">
                  <Loader2 className="h-6 w-6 animate-spin text-[#d96b52]" />
                </div>
              )}
            </div>
          )
        )}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2.5 w-full max-w-[380px]">
        <button
          type="button"
          onClick={handleDownload}
          disabled={!stripUrl}
          className="flex-1 min-w-[140px] inline-flex items-center justify-center gap-2 rounded-full bg-[#d96b52] hover:bg-[#c55840] px-5 py-3 text-sm font-semibold text-white shadow-sm transition disabled:opacity-50"
        >
          <Download className="w-4 h-4" />
          Download
        </button>
        <button
          type="button"
          onClick={handleShare}
          disabled={!stripUrl}
          className="inline-flex items-center justify-center gap-2 rounded-full border border-[#e6dbd0] bg-[#fffdf9] hover:bg-[#f2ebe1] px-4 py-3 text-sm font-medium text-[#2b2118] transition disabled:opacity-50"
        >
          <Share2 className="w-4 h-4" />
          Bagikan
        </button>
        <button
          type="button"
          onClick={onRetake}
          className="inline-flex items-center justify-center gap-2 rounded-full border border-[#e6dbd0] bg-[#fffdf9] hover:bg-[#f2ebe1] px-4 py-3 text-sm font-medium text-[#2b2118] transition"
        >
          <RotateCcw className="w-4 h-4" />
          Ulang Foto
        </button>
      </div>
    </div>
  );
}
