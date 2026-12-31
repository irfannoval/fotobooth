"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Sparkles } from "lucide-react";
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
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white/85 hover:bg-white text-[#2d211c] shadow-sm transition"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#2d211c]">
                Studio Preview
              </h1>
              <p className="text-xs text-[#78665e]">
                Cobain semua 5 template, filter, dan nama/kota kalian langsung di sini.
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3.5 py-1.5 text-xs font-bold text-[#e0573d] shadow-sm">
            <Sparkles className="w-3.5 h-3.5" />
            5 Template Siap Pakai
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
