"use client";

import React from "react";
import { useAdminCatalog } from "@/lib/adminStore";
import {
  BACKDROP_PRESETS,
  DEFAULT_TUNING,
  FILTER_PRESETS,
  STRIP_LAYOUTS,
} from "@/lib/boothPresets";
import type { BoothConfig, CompositionTuning, PeerRole } from "@/types/booth";

interface TemplatePickerProps {
  config: BoothConfig;
  role: PeerRole;
  solo?: boolean;
  disabled?: boolean;
  onChange: (next: BoothConfig) => void;
}

export function TemplatePicker({
  config,
  role,
  solo = false,
  disabled = false,
  onChange,
}: TemplatePickerProps) {
  const update = <K extends keyof BoothConfig>(
    key: K,
    value: BoothConfig[K]
  ) => {
    if (disabled) return;
    onChange({ ...config, [key]: value });
  };

  const { catalog } = useAdminCatalog();
  const allTemplates = [...STRIP_LAYOUTS, ...catalog.frames];
  const allBackdrops = [...BACKDROP_PRESETS, ...catalog.backgrounds];

  const isDualColumn = config.layout === "ldr-air";
  const tuning = { ...DEFAULT_TUNING, ...(config.tuning ?? {}) };

  const updateTuning = <K extends keyof CompositionTuning>(
    key: K,
    value: CompositionTuning[K]
  ) => {
    if (disabled) return;
    onChange({
      ...config,
      tuning: { ...tuning, [key]: value },
    });
  };

  return (
    <div className="editorial-panel rounded-2xl p-5 sm:p-6 space-y-6">
      {/* Template */}
      <section className="space-y-3">
        <div className="flex items-center justify-between border-b border-[#e6e1d9] pb-2">
          <span className="font-mono-strip text-[11px] uppercase tracking-[0.16em] text-[#171513]">
            01 · Template
          </span>
          <span className="font-mono-strip text-[10px] text-[#6e6860]">
            {allTemplates.length} PILIHAN
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {allTemplates.map((layout) => {
            const active = config.layout === layout.id;
            return (
              <button
                key={layout.id}
                type="button"
                disabled={disabled}
                onClick={() => update("layout", layout.id)}
                className={`group flex flex-col items-center gap-2 rounded-xl border p-2 text-center transition cursor-pointer ${
                  active
                    ? "border-[#171513] bg-[#f7f5f2]"
                    : "border-[#e6e1d9] bg-white hover:border-[#b9b2a8]"
                } disabled:opacity-50`}
              >
                <div className="flex h-28 w-full items-center justify-center overflow-hidden rounded-lg bg-[#f7f5f2] p-1.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={layout.overlaySrc}
                    alt={layout.label}
                    className="h-full w-auto object-contain transition-transform duration-200 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="w-full px-1">
                  <div className="text-xs font-semibold text-[#171513] truncate">
                    {layout.label}
                  </div>
                  <div className="font-mono-strip text-[10px] text-[#6e6860]">
                    {layout.shots} FOTO
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Mode Foto */}
      <section className="space-y-3">
        <div className="flex items-center justify-between border-b border-[#e6e1d9] pb-2">
          <span className="font-mono-strip text-[11px] uppercase tracking-[0.16em] text-[#171513]">
            02 · Mode
          </span>
          {isDualColumn && (
            <span className="text-[11px] text-[#6e6860]">
              Otomatis 2 kolom
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 rounded-xl bg-[#f1eee9] p-1 gap-1">
          <button
            type="button"
            disabled={disabled || isDualColumn}
            onClick={() => update("mode", "split")}
            className={`rounded-lg px-3 py-2 text-xs font-medium transition cursor-pointer ${
              config.mode === "split" || isDualColumn
                ? "bg-[#171513] text-white"
                : "text-[#6e6860] hover:text-[#171513]"
            } disabled:opacity-70`}
          >
            {solo ? "Normal (Asli)" : "Split Kiri-Kanan"}
          </button>

          <button
            type="button"
            disabled={disabled || isDualColumn}
            onClick={() => update("mode", "single")}
            className={`rounded-lg px-3 py-2 text-xs font-medium transition cursor-pointer ${
              config.mode === "single" && !isDualColumn
                ? "bg-[#171513] text-white"
                : "text-[#6e6860] hover:text-[#171513]"
            } disabled:opacity-70`}
          >
            {solo ? "Hapus Latar AI" : "Satu Frame AI"}
          </button>
        </div>
      </section>

      {/* Latar Belakang (khusus mode Satu Frame) */}
      {!isDualColumn && config.mode === "single" && (
        <section className="space-y-4">
          <div className="space-y-3">
            <div className="border-b border-[#e6e1d9] pb-2">
              <span className="font-mono-strip text-[11px] uppercase tracking-[0.16em] text-[#171513]">
                Latar Foto
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {allBackdrops.map((bg) => {
                const active = config.backdrop === bg.id;
                return (
                  <button
                    key={bg.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => update("backdrop", bg.id)}
                    className={`flex flex-col items-center gap-1.5 rounded-lg border p-1 transition cursor-pointer ${
                      active ? "border-[#171513]" : "border-[#e6e1d9]"
                    } disabled:opacity-50`}
                  >
                    {bg.id === "none" ? (
                      <span
                        className="h-7 w-full rounded border border-[#d8d2c8]"
                        style={{
                          backgroundImage:
                            "repeating-conic-gradient(#e5e2dc 0% 25%, #ffffff 0% 50%)",
                          backgroundSize: "10px 10px",
                        }}
                      />
                    ) : bg.imageSrc ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={bg.imageSrc}
                        alt={bg.label}
                        className="h-7 w-full rounded object-cover"
                      />
                    ) : (
                      <span
                        className="h-7 w-full rounded"
                        style={{
                          background: `linear-gradient(135deg, ${bg.colors[0]}, ${
                            bg.colors[1]
                          }${bg.colors[2] ? `, ${bg.colors[2]}` : ""})`,
                        }}
                      />
                    )}
                    <span className="text-[10px] text-[#171513] truncate w-full text-center">
                      {bg.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Slider penyetelan potongan & posisi saat testing */}
          <div className="rounded-xl bg-[#f7f5f2] border border-[#e6e1d9] p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono-strip text-[10px] uppercase tracking-[0.14em] text-[#171513]">
                Penyetelan Potongan & Posisi
              </span>
              <button
                type="button"
                disabled={disabled}
                onClick={() =>
                  onChange({ ...config, tuning: DEFAULT_TUNING })
                }
                className="text-[10px] font-medium text-[#6e6860] hover:text-[#171513] underline cursor-pointer"
              >
                Reset
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-x-4 gap-y-2.5">
              <label className="space-y-1">
                <div className="flex justify-between text-[11px] text-[#6e6860]">
                  <span>Feather tepi</span>
                  <span className="font-mono-strip text-[#171513]">
                    {tuning.featherPx.toFixed(1)} px
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={6}
                  step={0.5}
                  disabled={disabled}
                  value={tuning.featherPx}
                  onChange={(e) =>
                    updateTuning("featherPx", parseFloat(e.target.value))
                  }
                  className="w-full accent-[#171513]"
                />
              </label>

              <label className="space-y-1">
                <div className="flex justify-between text-[11px] text-[#6e6860]">
                  <span>Kikis tepi (erode)</span>
                  <span className="font-mono-strip text-[#171513]">
                    {tuning.erodePx.toFixed(1)} px
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={4}
                  step={0.5}
                  disabled={disabled}
                  value={tuning.erodePx}
                  onChange={(e) =>
                    updateTuning("erodePx", parseFloat(e.target.value))
                  }
                  className="w-full accent-[#171513]"
                />
              </label>

              <label className="space-y-1">
                <div className="flex justify-between text-[11px] text-[#6e6860]">
                  <span>Skala wajah</span>
                  <span className="font-mono-strip text-[#171513]">
                    {Math.round(tuning.scale * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.75}
                  max={1.35}
                  step={0.05}
                  disabled={disabled}
                  value={tuning.scale}
                  onChange={(e) =>
                    updateTuning("scale", parseFloat(e.target.value))
                  }
                  className="w-full accent-[#171513]"
                />
              </label>

              <label className="space-y-1">
                <div className="flex justify-between text-[11px] text-[#6e6860]">
                  <span>Jarak kiri–kanan</span>
                  <span className="font-mono-strip text-[#171513]">
                    {Math.round(tuning.horizontalOffset * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={-0.1}
                  max={0.12}
                  step={0.01}
                  disabled={disabled}
                  value={tuning.horizontalOffset}
                  onChange={(e) =>
                    updateTuning("horizontalOffset", parseFloat(e.target.value))
                  }
                  className="w-full accent-[#171513]"
                />
              </label>

              <label className="space-y-1">
                <div className="flex justify-between text-[11px] text-[#6e6860]">
                  <span>Posisi garis mata</span>
                  <span className="font-mono-strip text-[#171513]">
                    {tuning.eyeLineOffset >= 0 ? "+" : ""}
                    {Math.round(tuning.eyeLineOffset * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={-0.1}
                  max={0.12}
                  step={0.01}
                  disabled={disabled}
                  value={tuning.eyeLineOffset}
                  onChange={(e) =>
                    updateTuning("eyeLineOffset", parseFloat(e.target.value))
                  }
                  className="w-full accent-[#171513]"
                />
              </label>

              <label className="space-y-1">
                <div className="flex justify-between text-[11px] text-[#6e6860]">
                  <span>Anti-halo tepi (defringe)</span>
                  <span className="font-mono-strip text-[#171513]">
                    {Math.round(tuning.defringe * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  disabled={disabled}
                  value={tuning.defringe}
                  onChange={(e) =>
                    updateTuning("defringe", parseFloat(e.target.value))
                  }
                  className="w-full accent-[#171513]"
                />
              </label>

              <label className="space-y-1">
                <div className="flex justify-between text-[11px] text-[#6e6860]">
                  <span>Harmonisasi cahaya</span>
                  <span className="font-mono-strip text-[#171513]">
                    {Math.round(tuning.harmonize * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  disabled={disabled}
                  value={tuning.harmonize}
                  onChange={(e) =>
                    updateTuning("harmonize", parseFloat(e.target.value))
                  }
                  className="w-full accent-[#171513]"
                />
              </label>

              <label className="space-y-1">
                <div className="flex justify-between text-[11px] text-[#6e6860]">
                  <span>Light wrap tepi</span>
                  <span className="font-mono-strip text-[#171513]">
                    {Math.round(tuning.lightWrap * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  disabled={disabled}
                  value={tuning.lightWrap}
                  onChange={(e) =>
                    updateTuning("lightWrap", parseFloat(e.target.value))
                  }
                  className="w-full accent-[#171513]"
                />
              </label>

              <label className="space-y-1">
                <div className="flex justify-between text-[11px] text-[#6e6860]">
                  <span>Kontras gabungan</span>
                  <span className="font-mono-strip text-[#171513]">
                    {Math.round(tuning.contrast * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.8}
                  max={1.3}
                  step={0.02}
                  disabled={disabled}
                  value={tuning.contrast}
                  onChange={(e) =>
                    updateTuning("contrast", parseFloat(e.target.value))
                  }
                  className="w-full accent-[#171513]"
                />
              </label>

              <label className="space-y-1">
                <div className="flex justify-between text-[11px] text-[#6e6860]">
                  <span>Kehangatan warna</span>
                  <span className="font-mono-strip text-[#171513]">
                    {tuning.warmth >= 0 ? "+" : ""}
                    {Math.round(tuning.warmth * 100)}
                  </span>
                </div>
                <input
                  type="range"
                  min={-0.25}
                  max={0.25}
                  step={0.01}
                  disabled={disabled}
                  value={tuning.warmth}
                  onChange={(e) =>
                    updateTuning("warmth", parseFloat(e.target.value))
                  }
                  className="w-full accent-[#171513]"
                />
              </label>
            </div>

            {/* Pilihan urutan layer saat bahu bersentuhan */}
            {!solo && (
              <div className="pt-1 flex items-center justify-between gap-2">
                <span className="text-[11px] text-[#6e6860]">
                  Layer depan
                </span>
                <div className="inline-flex rounded-lg bg-white border border-[#e6e1d9] p-0.5 gap-0.5">
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => updateTuning("frontLayer", "left")}
                    className={`rounded-md px-2.5 py-1 text-[10px] font-semibold transition cursor-pointer ${
                      tuning.frontLayer === "left"
                        ? "bg-[#171513] text-white"
                        : "text-[#6e6860] hover:text-[#171513]"
                    }`}
                  >
                    Kiri di depan
                  </button>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => updateTuning("frontLayer", "right")}
                    className={`rounded-md px-2.5 py-1 text-[10px] font-semibold transition cursor-pointer ${
                      tuning.frontLayer === "right"
                        ? "bg-[#171513] text-white"
                        : "text-[#6e6860] hover:text-[#171513]"
                    }`}
                  >
                    Kanan di depan
                  </button>
                </div>
              </div>
            )}

            {/* Rekomendasi praktis agar hasil hapus background terlihat realistis */}
            <div className="rounded-lg bg-white/85 border border-[#e6e1d9] p-2.5 space-y-1.5 text-[11px] text-[#6e6860] leading-relaxed">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[#171513]">
                  Rekomendasi Kontras, Posisi &amp; Cahaya
                </span>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() =>
                    onChange({
                      ...config,
                      filter: "warm",
                      backdrop:
                        config.backdrop === "none" ? "curtain" : config.backdrop,
                      tuning: {
                        ...DEFAULT_TUNING,
                        featherPx: 1.5,
                        erodePx: 1,
                        defringe: 0.92,
                        harmonize: 0.72,
                        lightWrap: 0.4,
                        contrast: 1.05,
                        warmth: 0.04,
                      },
                    })
                  }
                  className="shrink-0 rounded-full bg-[#171513] text-white px-2.5 py-0.5 text-[10px] font-semibold hover:bg-[#322e2b] transition cursor-pointer"
                >
                  Pakai Setelan Rapi
                </button>
              </div>
              <ul className="list-disc pl-4 space-y-0.5">
                <li>
                  <strong className="text-[#171513]">Kontras latar:</strong>{" "}
                  hindari baju hitam di <em>Tirai Hitam</em> atau hijab putih di{" "}
                  <em>Tanpa BG</em>. <strong>Tirai Merah</strong> paling aman
                  untuk baju gelap &amp; terang sekaligus.
                </li>
                <li>
                  <strong className="text-[#171513]">Posisi:</strong> samakan
                  jarak HP (±50 cm) dengan mata sejajar garis panduan. Geser{" "}
                  <em>Jarak kiri–kanan</em> ke <strong>+2% s/d +5%</strong> bila
                  bahu terlalu menumpuk.
                </li>
                <li>
                  <strong className="text-[#171513]">Pencahayaan:</strong>{" "}
                  pakai cahaya depan merata (bukan lampu belakang). Bila wajah
                  kiri &amp; kanan timpang, naikkan slider{" "}
                  <em>Harmonisasi cahaya</em> ke <strong>70–85%</strong> dan{" "}
                  <em>Light wrap</em> ke <strong>35–50%</strong>.
                </li>
              </ul>
            </div>
          </div>
        </section>
      )}

      {/* Filter Warna */}
      <section className="space-y-3">
        <div className="border-b border-[#e6e1d9] pb-2">
          <span className="font-mono-strip text-[11px] uppercase tracking-[0.16em] text-[#171513]">
            03 · Filter
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {FILTER_PRESETS.map((f) => {
            const active = config.filter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                disabled={disabled}
                onClick={() => update("filter", f.id)}
                className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition cursor-pointer ${
                  active
                    ? "border-[#171513] bg-[#171513] text-white"
                    : "border-[#e6e1d9] bg-white text-[#6e6860] hover:border-[#b9b2a8] hover:text-[#171513]"
                } disabled:opacity-50`}
              >
                {f.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Nama & Kota */}
      <section className="space-y-3">
        <div className="flex items-center justify-between border-b border-[#e6e1d9] pb-2">
          <span className="font-mono-strip text-[11px] uppercase tracking-[0.16em] text-[#171513]">
            04 · Nama & Kota
          </span>
          <span className="text-[11px] text-[#6e6860]">
            Tercetak di strip
          </span>
        </div>

        <div className={`grid gap-4 ${solo ? "grid-cols-1" : "sm:grid-cols-2"}`}>
          <div className="space-y-2">
            <div className="font-mono-strip text-[10px] uppercase tracking-[0.14em] text-[#6e6860]">
              {solo ? "Kamu" : `Kiri ${role === "host" ? "· Kamu" : "· Host"}`}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                maxLength={18}
                disabled={disabled}
                value={config.hostName}
                onChange={(e) => update("hostName", e.target.value)}
                placeholder="Nama"
                className="w-full border-b border-[#d8d2c8] bg-transparent py-1.5 text-sm text-[#171513] focus:outline-none focus:border-[#171513]"
              />
              <input
                type="text"
                maxLength={18}
                disabled={disabled}
                value={config.hostCity}
                onChange={(e) => update("hostCity", e.target.value)}
                placeholder="Kota"
                className="w-full border-b border-[#d8d2c8] bg-transparent py-1.5 text-sm text-[#171513] focus:outline-none focus:border-[#171513]"
              />
            </div>
          </div>

          {!solo && (
            <div className="space-y-2">
              <div className="font-mono-strip text-[10px] uppercase tracking-[0.14em] text-[#6e6860]">
                Kanan {role === "guest" ? "· Kamu" : "· Pasangan"}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  maxLength={18}
                  disabled={disabled}
                  value={config.guestName}
                  onChange={(e) => update("guestName", e.target.value)}
                  placeholder="Nama"
                  className="w-full border-b border-[#d8d2c8] bg-transparent py-1.5 text-sm text-[#171513] focus:outline-none focus:border-[#171513]"
                />
                <input
                  type="text"
                  maxLength={18}
                  disabled={disabled}
                  value={config.guestCity}
                  onChange={(e) => update("guestCity", e.target.value)}
                  placeholder="Kota"
                  className="w-full border-b border-[#d8d2c8] bg-transparent py-1.5 text-sm text-[#171513] focus:outline-none focus:border-[#171513]"
                />
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
