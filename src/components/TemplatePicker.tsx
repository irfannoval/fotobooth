"use client";

import React from "react";
import {
  BACKDROP_PRESETS,
  FILTER_PRESETS,
  STRIP_LAYOUTS,
} from "@/lib/boothPresets";
import type { BoothConfig, PeerRole } from "@/types/booth";

interface TemplatePickerProps {
  config: BoothConfig;
  role: PeerRole;
  disabled?: boolean;
  onChange: (next: BoothConfig) => void;
}

export function TemplatePicker({
  config,
  role,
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

  const isDualColumn = config.layout === "ldr-air";

  return (
    <div className="editorial-panel rounded-2xl p-5 sm:p-6 space-y-6">
      {/* Template */}
      <section className="space-y-3">
        <div className="flex items-center justify-between border-b border-[#e6e1d9] pb-2">
          <span className="font-mono-strip text-[11px] uppercase tracking-[0.16em] text-[#171513]">
            01 · Template
          </span>
          <span className="font-mono-strip text-[10px] text-[#6e6860]">
            {STRIP_LAYOUTS.length} PILIHAN
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {STRIP_LAYOUTS.map((layout) => {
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
            Split Kiri-Kanan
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
            Satu Frame AI
          </button>
        </div>
      </section>

      {/* Latar Belakang (khusus mode Satu Frame) */}
      {!isDualColumn && config.mode === "single" && (
        <section className="space-y-3">
          <div className="border-b border-[#e6e1d9] pb-2">
            <span className="font-mono-strip text-[11px] uppercase tracking-[0.16em] text-[#171513]">
              Latar
            </span>
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {BACKDROP_PRESETS.map((bg) => {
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
                  <span
                    className="h-6 w-full rounded"
                    style={{
                      background: `linear-gradient(135deg, ${bg.colors[0]}, ${
                        bg.colors[1]
                      }${bg.colors[2] ? `, ${bg.colors[2]}` : ""})`,
                    }}
                  />
                  <span className="text-[10px] text-[#171513] truncate w-full text-center">
                    {bg.label}
                  </span>
                </button>
              );
            })}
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

        <div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <div className="font-mono-strip text-[10px] uppercase tracking-[0.14em] text-[#6e6860]">
              Kiri {role === "host" ? "· Kamu" : "· Host"}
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
        </div>
      </section>
    </div>
  );
}
