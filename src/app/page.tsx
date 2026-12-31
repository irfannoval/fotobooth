"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Camera,
  Heart,
  Lock,
  Sparkles,
  Ticket,
  Users,
} from "lucide-react";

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
    <main className="min-h-dvh flex flex-col justify-between px-5 py-6 sm:py-10 overflow-x-clip">
      <div className="mx-auto w-full max-w-6xl">
        {/* Header ringan & santai */}
        <header className="flex items-center justify-between mb-10 sm:mb-14">
          <Link href="/" className="group flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-[#f47358] to-[#e44e34] text-white shadow-[0_8px_20px_-6px_rgba(232,85,58,0.55)] group-hover:rotate-[-6deg] transition-transform">
              <Camera className="w-5 h-5" />
            </span>
            <div className="leading-tight">
              <span className="font-display text-xl font-semibold tracking-tight text-[#2d211c] block">
                Fotobooth LDR
              </span>
              <span className="text-[10px] font-medium tracking-wider uppercase text-[#8a756b]">
                virtual photo strip
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <Link
              href="/preview"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-white/80 hover:bg-white px-4 py-2 text-xs font-semibold text-[#2d211c] shadow-sm transition"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#f06449]" />
              Coba Template
            </Link>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e6f7ef] px-3.5 py-2 text-xs font-semibold text-[#237a57]">
              <Lock className="w-3.5 h-3.5" />
              Privat · Tanpa Login
            </span>
          </div>
        </header>

        {/* Hero */}
        <div className="grid lg:grid-cols-12 gap-12 lg:gap-8 items-center">
          {/* Left copy */}
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/90 px-4 py-1.5 text-xs font-semibold text-[#e0573d] shadow-[0_6px_18px_-8px_rgba(232,85,58,0.35)]">
              <Heart className="w-3.5 h-3.5 fill-[#f06449] text-[#f06449]" />
              Beda kota, tetap satu strip foto
            </div>

            <h1 className="font-display text-[44px] sm:text-6xl font-semibold leading-[1.04] tracking-tight text-[#2d211c]">
              Jepret bareng,{" "}
              <span className="relative inline-block italic text-[#e8553a]">
                rasanya dekat.
                <svg
                  className="absolute -bottom-2 left-0 w-full h-3 text-[#ffd466]"
                  viewBox="0 0 220 12"
                  fill="none"
                  preserveAspectRatio="none"
                >
                  <path
                    d="M2 9.5C58 2.5 162 2.5 218 8.5"
                    stroke="currentColor"
                    strokeWidth="5"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
            </h1>

            <p className="text-base sm:text-lg text-[#78665e] leading-relaxed max-w-lg">
              Buka satu room, kirim linknya ke dia, lalu pose bareng langsung
              dari kamera HP. Pilih template gemas — hasilnya langsung jadi dan
              tidak disimpan di server!
            </p>

            {/* Primary CTA */}
            <div className="flex flex-col sm:flex-row gap-3 pt-1">
              <button
                type="button"
                onClick={handleCreateRoom}
                disabled={creating}
                className="pill-btn-primary inline-flex items-center justify-center gap-2.5 rounded-full px-8 py-4 text-base font-bold disabled:opacity-60 cursor-pointer"
              >
                <Camera className="w-5 h-5" />
                {creating ? "Menyiapkan room..." : "Buat Room Sekarang"}
                <ArrowRight className="w-4 h-4" />
              </button>

              <Link
                href="/preview"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-white/85 hover:bg-white px-6 py-4 text-sm sm:text-base font-semibold text-[#2d211c] shadow-[0_8px_24px_-12px_rgba(45,33,28,0.22)] hover:-translate-y-0.5 transition"
              >
                <Ticket className="w-4 h-4 text-[#f06449]" />
                Lihat 5 Template
              </Link>
            </div>

            {/* Join box */}
            <form
              onSubmit={handleJoinRoom}
              className="soft-card flex items-center gap-2 rounded-full p-1.5 pl-4 max-w-md"
            >
              <input
                type="text"
                value={joinInput}
                onChange={(e) => setJoinInput(e.target.value)}
                placeholder="Punya link / kode room dari dia?"
                className="flex-1 min-w-0 bg-transparent py-2 text-sm text-[#2d211c] placeholder:text-[#a18f86] focus:outline-none"
              />
              <button
                type="submit"
                disabled={!joinInput.trim()}
                className="shrink-0 rounded-full bg-[#2d211c] hover:bg-[#43332c] px-5 py-2.5 text-xs font-bold text-white transition disabled:opacity-35 cursor-pointer"
              >
                Gabung
              </button>
            </form>

            {/* Playful badges */}
            <div className="flex flex-wrap gap-2.5 pt-2">
              <span className="inline-flex items-center gap-1.5 rounded-2xl bg-white/75 px-3.5 py-2 text-xs font-medium text-[#5c4b43] shadow-sm">
                <Users className="w-3.5 h-3.5 text-[#f06449]" />
                Khusus 2 orang
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-2xl bg-white/75 px-3.5 py-2 text-xs font-medium text-[#5c4b43] shadow-sm">
                <Sparkles className="w-3.5 h-3.5 text-[#d98a16]" />
                5 Template custom
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-2xl bg-white/75 px-3.5 py-2 text-xs font-medium text-[#5c4b43] shadow-sm">
                <Lock className="w-3.5 h-3.5 text-[#2f9e72]" />
                Foto langsung di HP
              </span>
            </div>
          </div>

          {/* Right visual showcase: REAL fanned templates! */}
          <div className="lg:col-span-6 relative flex items-center justify-center min-h-[380px] sm:min-h-[460px]">
            {/* Ambient halo */}
            <div className="absolute inset-0 m-auto h-[320px] w-[320px] rounded-full bg-gradient-to-tr from-[#ffd6c4]/60 via-[#fff1c9]/50 to-[#d4e6ff]/60 blur-3xl pointer-events-none" />

            {/* Left strip: Theater Show */}
            <Link
              href="/preview"
              className="animate-float-left relative z-10 -mr-10 sm:-mr-12 mt-10 w-[135px] sm:w-[165px] rounded-[20px] bg-white p-2 shadow-[0_22px_50px_-18px_rgba(45,33,28,0.34)] transition-transform duration-300 hover:scale-105 hover:z-30"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/templates/theater-show.png"
                alt="Template Theater Show"
                className="w-full h-auto rounded-[12px] bg-[#fff5ec]"
              />
            </Link>

            {/* Center strip: LDR Air */}
            <Link
              href="/preview"
              className="animate-float-center relative z-20 w-[185px] sm:w-[225px] rounded-[24px] bg-white p-2.5 shadow-[0_28px_64px_-20px_rgba(45,33,28,0.38)] transition-transform duration-300 hover:scale-105 hover:z-30"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/templates/ldr-air.png"
                alt="Template LDR Air"
                className="w-full h-auto rounded-[16px] bg-[#eaf2fa]"
              />
              <span className="absolute -top-3 -right-3 rounded-full bg-[#ffe28a] px-3 py-1 text-[11px] font-bold text-[#2d211c] shadow-md rotate-6">
                Favorit!
              </span>
            </Link>

            {/* Right strip: Spider-Man */}
            <Link
              href="/preview"
              className="animate-float-right relative z-10 -ml-10 sm:-ml-12 mt-12 w-[135px] sm:w-[165px] rounded-[20px] bg-white p-2 shadow-[0_22px_50px_-18px_rgba(45,33,28,0.34)] transition-transform duration-300 hover:scale-105 hover:z-30"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/templates/spiderman.png"
                alt="Template Spider-Man"
                className="w-full h-auto rounded-[12px] bg-[#fff]"
              />
            </Link>

            {/* Floating mini caption */}
            <div className="absolute -bottom-2 sm:bottom-2 z-30 inline-flex items-center gap-1.5 rounded-full bg-[#2d211c] px-4 py-1.5 text-[11px] font-semibold text-white shadow-lg">
              <span>+ Air Mail & Polaroid Film</span>
            </div>
          </div>
        </div>
      </div>

      <footer className="mx-auto w-full max-w-6xl pt-14 text-center text-xs text-[#8a756b]">
        Dibuat buat momen kecil yang tetap dekat — semua foto diproses langsung
        di perangkat kalian.
      </footer>
    </main>
  );
}
