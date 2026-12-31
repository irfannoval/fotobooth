"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Sparkles } from "lucide-react";
import { StripCanvas } from "@/components/StripCanvas";
import { TemplatePicker } from "@/components/TemplatePicker";
import { getSamplePhotos } from "@/lib/samplePhotos";
import type { BoothConfig } from "@/types/booth";

const PREVIEW_INITIAL_CONFIG: BoothConfig = {
  layout: "strip-3",
  mode: "split",
  backdrop: "sunset",
  frameColor: "#FAF6F0",
  filter: "warm",
  hostName: "Raka",
  hostCity: "Jakarta",
  guestName: "Nisa",
  guestCity: "Bandung",
  showDate: true,
};

export default function PreviewPage() {
  const [config, setConfig] = useState<BoothConfig>(PREVIEW_INITIAL_CONFIG);

  const { hostPhotos, guestPhotos } = useMemo(
    () => getSamplePhotos(config.mode === "single"),
    [config.mode]
  );

  return (
    <main className="min-h-dvh px-4 py-6 sm:py-9">
      <div className="mx-auto max-w-5xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[#e6dbd0] bg-[#fffdf9] text-[#2b2118] hover:bg-[#f2ebe1] transition"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div>
              <h1 className="font-display text-xl sm:text-2xl font-semibold text-[#2b2118]">
                Preview Hasil Strip
              </h1>
              <p className="text-xs text-[#766658]">
                Contoh render asli dari Canvas — coba ganti layout, mode, warna
                frame, filter, dan teksnya.
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f9e8e3] px-3 py-1 text-xs font-semibold text-[#c55840]">
            <Sparkles className="w-3.5 h-3.5" />
            Data Contoh
          </span>
        </header>

        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5">
            <StripCanvas
              hostPhotos={hostPhotos}
              guestPhotos={guestPhotos}
              config={config}
              onRetake={() => setConfig(PREVIEW_INITIAL_CONFIG)}
            />
          </div>

          <div className="lg:col-span-7 space-y-3">
            <TemplatePicker
              config={config}
              role="host"
              onChange={setConfig}
            />
          </div>
        </div>
      </div>
    </main>
  );
}
