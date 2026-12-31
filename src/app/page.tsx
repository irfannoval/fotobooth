"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Camera, Heart, Lock, Sparkles, Users } from "lucide-react";

function generateRoomId(): string {
  const chars = "abcdefghjkmnpqrstuvwxyz23456789";
  let id = "";
  for (let i = 0; i < 8; i++) {
    id += chars[Math.floor(Math.random() * chars.length)];
  }
  return id;
}

function extractRoomId(raw: string): string {
  const trimmed = raw.trim();
  const match = trimmed.match(/\/room\/([a-zA-Z0-9_-]+)/);
  if (match) return match[1].toLowerCase();
  return trimmed.toLowerCase().replace(/[^a-z0-9_-]/g, "");
}

export default function HomePage() {
  const router = useRouter();
  const [joinInput, setJoinInput] = useState("");
  const [creating, setCreating] = useState(false);

  const handleCreateRoom = () => {
    setCreating(true);
    const id = generateRoomId();
    router.push(`/room/${id}?host=1`);
  };

  const handleJoinRoom = (e: React.FormEvent) => {
    e.preventDefault();
    const id = extractRoomId(joinInput);
    if (!id) return;
    router.push(`/room/${id}`);
  };

  return (
    <main className="min-h-dvh flex flex-col justify-between px-5 py-8 sm:py-12">
      <div className="mx-auto w-full max-w-5xl">
        {/* Top bar */}
        <header className="flex items-center justify-between mb-12 sm:mb-16">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#d96b52] text-white shadow-sm">
              <Camera className="w-4 h-4" />
            </span>
            <span className="font-display text-lg font-semibold tracking-tight text-[#2b2118]">
              Fotobooth LDR
            </span>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e6dbd0] bg-[#fffdf9] px-3 py-1 text-xs font-medium text-[#766658]">
            <Lock className="w-3 h-3 text-[#4d7c66]" />
            Privat · Tanpa Akun
          </span>
        </header>

        {/* Hero */}
        <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#f9e8e3] px-3.5 py-1.5 text-xs font-semibold text-[#c55840]">
              <Heart className="w-3.5 h-3.5 fill-current" />
              Untuk dua orang yang berjauhan
            </div>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-[56px] font-semibold leading-[1.08] tracking-tight text-[#2b2118]">
              Foto bareng,{" "}
              <span className="italic text-[#d96b52]">walau beda kota.</span>
            </h1>

            <p className="text-base sm:text-lg text-[#766658] leading-relaxed max-w-xl">
              Buka satu room, kirim link ke pasanganmu, dan jepret bersamaan
              dari HP masing-masing. Hasilnya langsung jadi satu strip foto yang
              sama — tanpa login, tanpa simpan foto di server.
            </p>

            {/* Primary CTA */}
            <div className="flex flex-col sm:flex-row gap-3 pt-1">
              <button
                type="button"
                onClick={handleCreateRoom}
                disabled={creating}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-[#d96b52] hover:bg-[#c55840] px-7 py-3.5 text-sm sm:text-base font-semibold text-white shadow-[0_10px_24px_-8px_rgba(217,107,82,0.55)] transition disabled:opacity-60"
              >
                <Camera className="w-4 h-4" />
                {creating ? "Membuat Room..." : "Buat Room"}
                <ArrowRight className="w-4 h-4" />
              </button>
              <a
                href="/preview"
                className="inline-flex items-center justify-center gap-2 rounded-full border border-[#e6dbd0] bg-[#fffdf9] hover:bg-[#f2ebe1] px-6 py-3.5 text-sm sm:text-base font-medium text-[#2b2118] transition"
              >
                <Sparkles className="w-4 h-4 text-[#d96b52]" />
                Lihat Contoh Strip
              </a>
            </div>

            {/* Join existing room */}
            <form
              onSubmit={handleJoinRoom}
              className="flex flex-col sm:flex-row gap-2 max-w-md pt-2"
            >
              <input
                type="text"
                value={joinInput}
                onChange={(e) => setJoinInput(e.target.value)}
                placeholder="Atau tempel link / kode room pasangan..."
                className="flex-1 rounded-full border border-[#e6dbd0] bg-[#fffdf9] px-4 py-2.5 text-sm text-[#2b2118] placeholder:text-[#a29385] focus:outline-none focus:border-[#d96b52]"
              />
              <button
                type="submit"
                disabled={!joinInput.trim()}
                className="rounded-full border border-[#e6dbd0] bg-[#fffdf9] hover:bg-[#f2ebe1] px-5 py-2.5 text-sm font-medium text-[#2b2118] transition disabled:opacity-45"
              >
                Gabung
              </button>
            </form>

            {/* Mini highlights */}
            <div className="grid grid-cols-3 gap-3 pt-4 border-t border-[#e6dbd0] max-w-lg">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#2b2118]">
                  <Users className="w-3.5 h-3.5 text-[#d96b52]" />
                  Maks. 2 Orang
                </div>
                <p className="mt-0.5 text-[11px] text-[#766658]">
                  Khusus kamu & dia
                </p>
              </div>
              <div>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#2b2118]">
                  <Sparkles className="w-3.5 h-3.5 text-[#d96b52]" />
                  Mode AI / Split
                </div>
                <p className="mt-0.5 text-[11px] text-[#766658]">
                  Hapus latar di HP
                </p>
              </div>
              <div>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#2b2118]">
                  <Lock className="w-3.5 h-3.5 text-[#4d7c66]" />
                  P2P Privat
                </div>
                <p className="mt-0.5 text-[11px] text-[#766658]">
                  Tanpa server galeri
                </p>
              </div>
            </div>
          </div>

          {/* Decorative photostrip mockup */}
          <div className="lg:col-span-5 flex justify-center">
            <div className="relative w-full max-w-[300px] rotate-2 rounded-[26px] border border-[#e6dbd0] bg-[#fffdf9] p-3.5 shadow-[0_24px_60px_-20px_rgba(43,33,24,0.28)]">
              <div className="space-y-2.5">
                {[
                  { from: "#F7D9C4", to: "#E4A893", label: "Pose 1" },
                  { from: "#D7E4DB", to: "#A5C4B0", label: "Pose 2" },
                  { from: "#F4E4D4", to: "#D9C2AD", label: "Pose 3" },
                ].map((frame) => (
                  <div
                    key={frame.label}
                    className="grid grid-cols-2 gap-1 overflow-hidden rounded-[14px] h-[112px] p-0.5"
                    style={{
                      background: `linear-gradient(135deg, ${frame.from}, ${frame.to})`,
                    }}
                  >
                    <div className="flex items-center justify-center rounded-l-[12px] bg-white/25 backdrop-blur-[1px]">
                      <span className="h-10 w-10 rounded-full bg-white/55 border border-white/70" />
                    </div>
                    <div className="flex items-center justify-center rounded-r-[12px] bg-black/10 backdrop-blur-[1px]">
                      <span className="h-10 w-10 rounded-full bg-white/55 border border-white/70" />
                    </div>
                  </div>
                ))}
              </div>
              <div className="pt-4 pb-1 text-center space-y-1">
                <div className="mx-auto h-1 w-8 rounded-full bg-[#d96b52]" />
                <p className="font-display text-lg font-semibold text-[#2b2118] pt-1">
                  Raka & Nisa
                </p>
                <p className="text-[10px] tracking-widest uppercase text-[#766658]">
                  Jakarta · Bandung
                </p>
                <p className="font-mono-strip text-[9px] text-[#a29385]">
                  31 DESEMBER 2026
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <footer className="mx-auto w-full max-w-5xl pt-12 text-center text-xs text-[#766658]">
        Dibuat untuk momen kecil yang tetap dekat. Foto diproses langsung di
        browser masing-masing perangkat.
      </footer>
    </main>
  );
}
