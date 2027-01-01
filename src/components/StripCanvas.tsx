"use client";

import React, { useEffect, useState } from "react";
import { Download, Loader2, RotateCcw, Share2 } from "lucide-react";
import { composeStrip } from "@/lib/stripComposer";
import type { BoothConfig } from "@/types/booth";

interface StripCanvasProps {
  hostPhotos: string[];
  guestPhotos: string[];
  config: BoothConfig;
  solo?: boolean;
  onRetake: () => void;
}

export function StripCanvas({
  hostPhotos,
  guestPhotos,
  config,
  solo = false,
  onRetake,
}: StripCanvasProps) {
  const [stripUrl, setStripUrl] = useState<string | null>(null);
  const [rendering, setRendering] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setRendering(true);
    setError(null);

    composeStrip(hostPhotos, guestPhotos, config, { solo })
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
  }, [hostPhotos, guestPhotos, config, solo]);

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
      {/* Gallery mat frame */}
      <div className="relative w-full max-w-[380px] bg-white p-3 border border-[#e6e1d9] shadow-[0_24px_56px_-28px_rgba(23,21,19,0.28)]">
        {rendering && !stripUrl ? (
          <div className="flex aspect-[3/5] w-full flex-col items-center justify-center gap-3 text-[#6e6860]">
            <Loader2 className="h-6 w-6 animate-spin text-[#171513]" />
            <p className="font-mono-strip text-xs uppercase tracking-wider">
              Menyusun strip...
            </p>
          </div>
        ) : error ? (
          <div className="flex aspect-[3/4] w-full items-center justify-center p-6 text-center text-sm text-[#b84a32]">
            {error}
          </div>
        ) : (
          stripUrl && (
            <div className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={stripUrl}
                alt="Hasil strip Fotobooth LDR"
                className="w-full h-auto block"
              />
              {rendering && (
                <div className="absolute inset-0 flex items-center justify-center bg-white/55 backdrop-blur-[1px]">
                  <Loader2 className="h-6 w-6 animate-spin text-[#171513]" />
                </div>
              )}
            </div>
          )
        )}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2 w-full max-w-[380px]">
        <button
          type="button"
          onClick={handleDownload}
          disabled={!stripUrl}
          className="btn-ink flex-1 min-w-[140px] inline-flex items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-medium disabled:opacity-45 cursor-pointer"
        >
          <Download className="w-4 h-4" />
          Download
        </button>
        <button
          type="button"
          onClick={handleShare}
          disabled={!stripUrl}
          className="inline-flex items-center justify-center gap-2 rounded-full border border-[#e6e1d9] bg-white hover:border-[#171513] px-4 py-3 text-sm font-medium text-[#171513] transition disabled:opacity-45 cursor-pointer"
        >
          <Share2 className="w-4 h-4" />
          Bagikan
        </button>
        <button
          type="button"
          onClick={onRetake}
          className="inline-flex items-center justify-center gap-2 rounded-full border border-[#e6e1d9] bg-white hover:border-[#171513] px-4 py-3 text-sm font-medium text-[#171513] transition cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          Ulang
        </button>
      </div>
    </div>
  );
}
