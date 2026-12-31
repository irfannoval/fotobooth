"use client";

import React from "react";
import { Layers, Sparkles, Type, Users } from "lucide-react";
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
    <div className="soft-card rounded-[28px] p-5 sm:p-6 space-y-6">
      {/* Pilihan Template */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-bold text-[#2d211c]">
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#ffece7] text-[#f06449]">
              <Layers className="w-3.5 h-3.5" />
            </span>
            Pilih Template
          </div>
          <span className="text-[11px] font-medium text-[#8a756b]">
            {STRIP_LAYOUTS.length} pilihan
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {STRIP_LAYOUTS.map((layout) => {
            const active = config.layout === layout.id;
            return (
              <button
                key={layout.id}
                type="button"
                disabled={disabled}
                onClick={() => update("layout", layout.id)}
                className={`group flex flex-col items-center gap-2 rounded-2xl p-2.5 text-center transition-all duration-200 cursor-pointer ${
                  active
                    ? "bg-[#ffece7] ring-2 ring-[#f06449] shadow-[0_10px_24px_-12px_rgba(240,100,73,0.45)] -translate-y-0.5"
                    : "bg-white/75 hover:bg-white hover:-translate-y-0.5 shadow-sm"
                } disabled:opacity-50`}
              >
                <div className="relative flex h-28 w-full items-center justify-center overflow-hidden rounded-xl bg-gradient-to-b from-[#fffaf6] to-[#f4ece6] p-1.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={layout.overlaySrc}
                    alt={layout.label}
                    className="h-full w-auto object-contain transition-transform duration-200 group-hover:scale-105 drop-shadow-sm"
                  />
                </div>
                <div className="space-y-0.5">
                  <div className="text-xs font-bold text-[#2d211c]">
                    {layout.label}
                  </div>
                  <div className="text-[10px] text-[#8a756b]">
                    {layout.shots} foto
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Frame Mode */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold text-[#2d211c]">
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#e6f7ef] text-[#2f9e72]">
              <Users className="w-3.5 h-3.5" />
            </span>
            Mode Foto
          </div>
          {isDualColumn && (
            <span className="rounded-full bg-[#eaf2fa] px-2.5 py-0.5 text-[10px] font-semibold text-[#1e4c8a]">
              Otomatis kiri & kanan
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={disabled || isDualColumn}
            onClick={() => update("mode", "split")}
            className={`rounded-2xl px-4 py-3 text-left transition-all cursor-pointer ${
              config.mode === "split" || isDualColumn
                ? "bg-[#2d211c] text-white shadow-md"
                : "bg-white/75 text-[#2d211c] hover:bg-white shadow-sm"
            } disabled:opacity-65`}
          >
            <div className="text-xs font-bold">Split Kiri-Kanan</div>
            <div
              className={`text-[11px] ${
                config.mode === "split" || isDualColumn
                  ? "text-white/75"
                  : "text-[#8a756b]"
              }`}
            >
              Cepat & rapi
            </div>
          </button>

          <button
            type="button"
            disabled={disabled || isDualColumn}
            onClick={() => update("mode", "single")}
            className={`rounded-2xl px-4 py-3 text-left transition-all cursor-pointer ${
              config.mode === "single" && !isDualColumn
                ? "bg-[#2d211c] text-white shadow-md"
                : "bg-white/75 text-[#2d211c] hover:bg-white shadow-sm"
            } disabled:opacity-65`}
          >
            <div className="text-xs font-bold">Satu Frame AI</div>
            <div
              className={`text-[11px] ${
                config.mode === "single" && !isDualColumn
                  ? "text-white/75"
                  : "text-[#8a756b]"
              }`}
            >
              Hapus background
            </div>
          </button>
        </div>
      </section>

      {/* Backdrop (mode Satu Frame) */}
      {!isDualColumn && config.mode === "single" && (
        <section className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-[#2d211c]">
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#fff2cc] text-[#c4820e]">
              <Sparkles className="w-3.5 h-3.5" />
            </span>
            Latar Belakang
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
                  className={`flex flex-col items-center gap-1.5 rounded-2xl p-1.5 transition cursor-pointer ${
                    active
                      ? "bg-[#ffece7] ring-2 ring-[#f06449]"
                      : "bg-white/75 hover:bg-white"
                  } disabled:opacity-50`}
                >
                  <span
                    className="h-7 w-full rounded-xl"
                    style={{
                      background: `linear-gradient(135deg, ${bg.colors[0]}, ${
                        bg.colors[1]
                      }${bg.colors[2] ? `, ${bg.colors[2]}` : ""})`,
                    }}
                  />
                  <span className="text-[10px] font-semibold text-[#2d211c] truncate w-full text-center">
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
        <div className="flex items-center gap-2 text-sm font-bold text-[#2d211c]">
          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#eef2ff] text-[#5c6bc0]">
            <Sparkles className="w-3.5 h-3.5" />
          </span>
          Filter Warna
        </div>
        <div className="flex flex-wrap gap-2">
          {FILTER_PRESETS.map((f) => {
            const active = config.filter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                disabled={disabled}
                onClick={() => update("filter", f.id)}
                className={`rounded-full px-4 py-2 text-xs font-semibold transition-all cursor-pointer ${
                  active
                    ? "bg-[#f06449] text-white shadow-[0_8px_18px_-6px_rgba(240,100,73,0.55)]"
                    : "bg-white/80 text-[#5c4b43] hover:bg-white shadow-sm"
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
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold text-[#2d211c]">
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#ffe7f0] text-[#d64e7e]">
              <Type className="w-3.5 h-3.5" />
            </span>
            Nama & Kota
          </div>
          <span className="text-[11px] text-[#8a756b]">
            Otomatis tercetak di tiket
          </span>
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <div className="space-y-2 rounded-2xl bg-white/70 p-3 shadow-sm">
            <div className="text-[11px] font-bold text-[#8a756b]">
              Kiri {role === "host" ? "· Kamu" : "· Pembuat room"}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                maxLength={18}
                disabled={disabled}
                value={config.hostName}
                onChange={(e) => update("hostName", e.target.value)}
                placeholder="Nama"
                className="w-full rounded-xl bg-[#fff8f3] px-3 py-2 text-xs font-medium text-[#2d211c] focus:outline-none focus:ring-2 focus:ring-[#f06449]/40"
              />
              <input
                type="text"
                maxLength={18}
                disabled={disabled}
                value={config.hostCity}
                onChange={(e) => update("hostCity", e.target.value)}
                placeholder="Kota"
                className="w-full rounded-xl bg-[#fff8f3] px-3 py-2 text-xs font-medium text-[#2d211c] focus:outline-none focus:ring-2 focus:ring-[#f06449]/40"
              />
            </div>
          </div>

          <div className="space-y-2 rounded-2xl bg-white/70 p-3 shadow-sm">
            <div className="text-[11px] font-bold text-[#8a756b]">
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
                className="w-full rounded-xl bg-[#fff8f3] px-3 py-2 text-xs font-medium text-[#2d211c] focus:outline-none focus:ring-2 focus:ring-[#f06449]/40"
              />
              <input
                type="text"
                maxLength={18}
                disabled={disabled}
                value={config.guestCity}
                onChange={(e) => update("guestCity", e.target.value)}
                placeholder="Kota"
                className="w-full rounded-xl bg-[#fff8f3] px-3 py-2 text-xs font-medium text-[#2d211c] focus:outline-none focus:ring-2 focus:ring-[#f06449]/40"
              />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
