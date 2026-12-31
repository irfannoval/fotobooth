"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { StripCanvas } from "@/components/StripCanvas";
import { TemplatePicker } from "@/components/TemplatePicker";
import { getSamplePhotos } from "@/lib/samplePhotos";
import type { BoothConfig } from "@/types/booth";

const PREVIEW_INITIAL_CONFIG: BoothConfig = {
  layout: "ldr-air",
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
    () => getSamplePhotos(config.mode === "single" && config.layout !== "ldr-air"),
    [config.mode, config.layout]
  );

  return (
    <main className="min-h-dvh px-4 py-6 sm:py-9">
      <div className="mx-auto max-w-5xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-[#e6e1d9]">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[#e6e1d9] bg-white hover:border-[#171513] text-[#171513] transition"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div>
              <h1 className="font-display text-2xl font-medium tracking-tight text-[#171513]">
                Preview Template
              </h1>
              <p className="text-xs text-[#6e6860]">
                Pilih template, filter, serta nama & kota untuk melihat hasil akhir.
              </p>
            </div>
          </div>

          <span className="font-mono-strip text-[11px] uppercase tracking-[0.14em] text-[#6e6860]">
            5 Template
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
