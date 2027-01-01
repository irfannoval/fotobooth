"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { StripCanvas } from "@/components/StripCanvas";
import { TemplatePicker } from "@/components/TemplatePicker";
import { DEFAULT_TUNING } from "@/lib/boothPresets";
import { getSamplePhotos } from "@/lib/samplePhotos";
import type { BoothConfig } from "@/types/booth";

const PREVIEW_INITIAL_CONFIG: BoothConfig = {
  layout: "spiderman",
  mode: "single",
  backdrop: "curtain",
  frameColor: "#FAF6F0",
  filter: "warm",
  hostName: "Aku",
  hostCity: "Jakarta",
  guestName: "Kamu",
  guestCity: "Bandung",
  showDate: true,
  tuning: DEFAULT_TUNING,
};

export default function PreviewPage() {
  const [config, setConfig] = useState<BoothConfig>(PREVIEW_INITIAL_CONFIG);

  const { hostPhotos, guestPhotos } = useMemo(
    () =>
      getSamplePhotos(
        config.mode === "single" && config.layout !== "ldr-air"
      ),
    [config.mode, config.layout]
  );

  return (
    <main className="min-h-dvh bg-[#f5efe6]">
      <div className="bg-gradient-to-b from-[#3d0608] to-[#560b0e] text-white">
        <header className="mx-auto max-w-6xl px-5 sm:px-8 py-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 hover:bg-white/25 text-white transition"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div>
              <h1 className="font-cond text-2xl font-bold uppercase tracking-wide">
                Preview Template
              </h1>
              <p className="text-xs text-white/75">
                Pilih template, latar, filter, serta nama &amp; kota untuk melihat hasil akhir.
              </p>
            </div>
          </div>

          <span className="rounded-full bg-[#c9a15d] px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider text-white">
            5 Template
          </span>
        </header>
      </div>

      <div className="mx-auto max-w-6xl px-5 sm:px-8 py-7">
        <div className="grid lg:grid-cols-12 gap-7 items-start">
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
