"use client";

import React from "react";
import { Layers, Palette, Sparkles, Type, Users } from "lucide-react";
import {
  BACKDROP_PRESETS,
  FILTER_PRESETS,
  FRAME_COLOR_PRESETS,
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

  return (
    <div className="rounded-[22px] border border-[#e6dbd0] bg-[#fffdf9] p-4 sm:p-5 space-y-5 shadow-[0_8px_28px_-18px_rgba(43,33,24,0.18)]">
      {/* Strip Layout */}
      <section className="space-y-2.5">
        <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#766658]">
          <Layers className="w-3.5 h-3.5 text-[#d96b52]" />
          Layout Strip
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {STRIP_LAYOUTS.map((layout) => {
            const active = config.layout === layout.id;
            return (
              <button
                key={layout.id}
                type="button"
                disabled={disabled}
                onClick={() => update("layout", layout.id)}
                className={`rounded-xl border px-3 py-2.5 text-left transition ${
                  active
                    ? "border-[#d96b52] bg-[#f9e8e3] text-[#2b2118]"
                    : "border-[#e6dbd0] bg-[#faf6f0] text-[#766658] hover:border-[#d4c3b4]"
                } disabled:opacity-50`}
              >
                <div className="text-sm font-semibold text-[#2b2118]">
                  {layout.label}
                </div>
                <div className="text-[11px] opacity-80">{layout.desc}</div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Frame Mode */}
      <section className="space-y-2.5">
        <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#766658]">
          <Users className="w-3.5 h-3.5 text-[#d96b52]" />
          Mode Foto
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={disabled}
            onClick={() => update("mode", "split")}
            className={`rounded-xl border px-3.5 py-2.5 text-left transition ${
              config.mode === "split"
                ? "border-[#d96b52] bg-[#f9e8e3]"
                : "border-[#e6dbd0] bg-[#faf6f0] hover:border-[#d4c3b4]"
            } disabled:opacity-50`}
          >
            <div className="text-sm font-semibold text-[#2b2118]">
              Split Kiri-Kanan
            </div>
            <div className="text-[11px] text-[#766658]">
              Cepat & selalu rapi
            </div>
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={() => update("mode", "single")}
            className={`rounded-xl border px-3.5 py-2.5 text-left transition ${
              config.mode === "single"
                ? "border-[#d96b52] bg-[#f9e8e3]"
                : "border-[#e6dbd0] bg-[#faf6f0] hover:border-[#d4c3b4]"
            } disabled:opacity-50`}
          >
            <div className="text-sm font-semibold text-[#2b2118]">
              Satu Frame
            </div>
            <div className="text-[11px] text-[#766658]">
              Hapus background AI
            </div>
          </button>
        </div>
      </section>

      {/* Backdrop (paling terasa di mode Satu Frame) */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#766658]">
            <Sparkles className="w-3.5 h-3.5 text-[#d96b52]" />
            Latar Belakang
          </div>
          {config.mode === "split" && (
            <span className="text-[11px] text-[#766658]">
              Dipakai saat mode Satu Frame
            </span>
          )}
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
                className={`group flex flex-col items-center gap-1.5 rounded-xl border p-1.5 transition ${
                  active
                    ? "border-[#d96b52] bg-[#f9e8e3]"
                    : "border-[#e6dbd0] bg-[#faf6f0] hover:border-[#d4c3b4]"
                } disabled:opacity-50`}
              >
                <span
                  className="h-7 w-full rounded-lg border border-black/10"
                  style={{
                    background: `linear-gradient(135deg, ${bg.colors[0]}, ${
                      bg.colors[1]
                    }${bg.colors[2] ? `, ${bg.colors[2]}` : ""})`,
                  }}
                />
                <span className="text-[10px] font-medium text-[#2b2118] truncate w-full text-center">
                  {bg.label}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Warna Frame & Filter */}
      <div className="grid sm:grid-cols-2 gap-4">
        <section className="space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#766658]">
            <Palette className="w-3.5 h-3.5 text-[#d96b52]" />
            Warna Frame
          </div>
          <div className="flex flex-wrap gap-2">
            {FRAME_COLOR_PRESETS.map((color) => {
              const active = config.frameColor === color.hex;
              return (
                <button
                  key={color.hex}
                  type="button"
                  disabled={disabled}
                  title={color.label}
                  onClick={() => update("frameColor", color.hex)}
                  className={`flex h-9 w-9 items-center justify-center rounded-full border-2 transition ${
                    active
                      ? "border-[#d96b52] scale-110"
                      : "border-[#d6cabd] hover:scale-105"
                  } disabled:opacity-50`}
                  style={{ backgroundColor: color.hex }}
                >
                  {active && (
                    <span
                      className={`h-2 w-2 rounded-full ${
                        color.isDark ? "bg-[#faf6f0]" : "bg-[#2b2118]"
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </section>

        <section className="space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#766658]">
            <Sparkles className="w-3.5 h-3.5 text-[#d96b52]" />
            Filter Warna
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
                  className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                    active
                      ? "border-[#2b2118] bg-[#2b2118] text-[#faf6f0]"
                      : "border-[#e6dbd0] bg-[#faf6f0] text-[#2b2118] hover:border-[#c9b9aa]"
                  } disabled:opacity-50`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Nama & Kota */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#766658]">
            <Type className="w-3.5 h-3.5 text-[#d96b52]" />
            Nama & Kota di Strip
          </div>
          <label className="inline-flex items-center gap-1.5 text-xs text-[#766658] cursor-pointer">
            <input
              type="checkbox"
              checked={config.showDate}
              disabled={disabled}
              onChange={(e) => update("showDate", e.target.checked)}
              className="rounded accent-[#d96b52]"
            />
            Tanggal
          </label>
        </div>
        <div className="grid sm:grid-cols-2 gap-2.5">
          <div className="space-y-1.5 rounded-xl bg-[#faf6f0] p-2.5 border border-[#e6dbd0]">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[#766658]">
              Kiri {role === "host" ? "(Kamu)" : "(Pembuat room)"}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                maxLength={18}
                disabled={disabled}
                value={config.hostName}
                onChange={(e) => update("hostName", e.target.value)}
                placeholder="Nama"
                className="w-full rounded-lg border border-[#e6dbd0] bg-white px-2.5 py-1.5 text-xs text-[#2b2118] focus:outline-none focus:border-[#d96b52]"
              />
              <input
                type="text"
                maxLength={18}
                disabled={disabled}
                value={config.hostCity}
                onChange={(e) => update("hostCity", e.target.value)}
                placeholder="Kota"
                className="w-full rounded-lg border border-[#e6dbd0] bg-white px-2.5 py-1.5 text-xs text-[#2b2118] focus:outline-none focus:border-[#d96b52]"
              />
            </div>
          </div>

          <div className="space-y-1.5 rounded-xl bg-[#faf6f0] p-2.5 border border-[#e6dbd0]">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[#766658]">
              Kanan {role === "guest" ? "(Kamu)" : "(Pasangan)"}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                maxLength={18}
                disabled={disabled}
                value={config.guestName}
                onChange={(e) => update("guestName", e.target.value)}
                placeholder="Nama"
                className="w-full rounded-lg border border-[#e6dbd0] bg-white px-2.5 py-1.5 text-xs text-[#2b2118] focus:outline-none focus:border-[#d96b52]"
              />
              <input
                type="text"
                maxLength={18}
                disabled={disabled}
                value={config.guestCity}
                onChange={(e) => update("guestCity", e.target.value)}
                placeholder="Kota"
                className="w-full rounded-lg border border-[#e6dbd0] bg-white px-2.5 py-1.5 text-xs text-[#2b2118] focus:outline-none focus:border-[#d96b52]"
              />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
