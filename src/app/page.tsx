"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, ArrowUpRight, Camera } from "lucide-react";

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
    <main className="min-h-dvh flex flex-col justify-between px-6 sm:px-10 py-8 sm:py-10">
      <div className="mx-auto w-full max-w-6xl">
        {/* Clean editorial top bar */}
        <header className="flex items-center justify-between pb-6 border-b border-[#e6e1d9]">
          <Link href="/" className="flex items-center gap-2.5">
            <Camera className="w-4 h-4 text-[#171513]" />
            <span className="font-mono-strip text-xs font-bold uppercase tracking-[0.18em] text-[#171513]">
              Fotobooth LDR
            </span>
          </Link>

          <nav className="flex items-center gap-6">
            <Link
              href="/preview"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#6e6860] hover:text-[#171513] transition"
            >
              Template
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
            <span className="hidden sm:inline font-mono-strip text-[11px] text-[#6e6860]">
              NO LOGIN · P2P
            </span>
          </nav>
        </header>

        {/* Hero gallery spread */}
        <section className="grid lg:grid-cols-12 gap-14 lg:gap-12 items-center py-12 sm:py-20">
          {/* Left column */}
          <div className="lg:col-span-6 space-y-8">
            <div className="space-y-5">
              <p className="font-mono-strip text-[11px] uppercase tracking-[0.2em] text-[#6e6860]">
                01 / Studio jarak jauh
              </p>

              <h1 className="font-display text-5xl sm:text-[64px] font-medium leading-[1.03] tracking-[-0.025em] text-[#171513]">
                Dua kota,
                <br />
                <span className="italic text-[#b84a32]">satu strip.</span>
              </h1>

              <p className="text-[15px] sm:text-base text-[#6e6860] leading-relaxed max-w-md">
                Ruang foto privat untuk dua orang. Buka kamera bersamaan dari
                HP, pilih template, dan simpan hasil yang sama — tanpa akun,
                tanpa penyimpanan server.
              </p>
            </div>

            {/* Actions */}
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={handleCreateRoom}
                disabled={creating}
                className="btn-ink inline-flex items-center justify-center gap-2.5 rounded-full px-7 py-3.5 text-sm font-medium disabled:opacity-60 cursor-pointer"
              >
                {creating ? "Menyiapkan room..." : "Buat Room"}
                <ArrowRight className="w-4 h-4" />
              </button>

              <Link
                href="/preview"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-[#171513] border-b border-[#171513]/30 hover:border-[#171513] transition"
              >
                Lihat 5 template
                <ArrowUpRight className="w-4 h-4" />
              </Link>
            </div>

            {/* Minimal join form */}
            <form
              onSubmit={handleJoinRoom}
              className="pt-2 max-w-sm"
            >
              <label className="block font-mono-strip text-[10px] uppercase tracking-[0.16em] text-[#6e6860] mb-2">
                Gabung via kode / link
              </label>
              <div className="flex items-center gap-2 border-b border-[#171513]/25 focus-within:border-[#171513] transition pb-1.5">
                <input
                  type="text"
                  value={joinInput}
                  onChange={(e) => setJoinInput(e.target.value)}
                  placeholder="Tempel link room pasangan..."
                  className="flex-1 min-w-0 bg-transparent text-sm text-[#171513] placeholder:text-[#a49e96] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!joinInput.trim()}
                  className="text-xs font-semibold text-[#171513] hover:text-[#b84a32] transition disabled:opacity-30 cursor-pointer"
                >
                  Masuk
                </button>
              </div>
            </form>
          </div>

          {/* Right column: curated static gallery of real strips */}
          <div className="lg:col-span-6 flex items-center justify-center">
            <div className="relative flex items-end justify-center w-full max-w-[460px] py-4">
              {/* Left strip */}
              <Link
                href="/preview"
                className="relative z-10 -mr-10 w-[130px] sm:w-[155px] bg-white p-1.5 shadow-[0_20px_44px_-22px_rgba(23,21,19,0.28)] -rotate-6 hover:-rotate-3 hover:-translate-y-1.5 transition-transform duration-300"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/templates/theater-show.png"
                  alt="Theater Show"
                  className="w-full h-auto bg-[#f7f5f2]"
                />
              </Link>

              {/* Center hero strip */}
              <Link
                href="/preview"
                className="relative z-20 w-[180px] sm:w-[215px] bg-white p-2 shadow-[0_28px_60px_-24px_rgba(23,21,19,0.34)] hover:-translate-y-2 transition-transform duration-300"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/templates/ldr-air.png"
                  alt="LDR Air"
                  className="w-full h-auto bg-[#f7f5f2]"
                />
              </Link>

              {/* Right strip */}
              <Link
                href="/preview"
                className="relative z-10 -ml-10 w-[130px] sm:w-[155px] bg-white p-1.5 shadow-[0_20px_44px_-22px_rgba(23,21,19,0.28)] rotate-6 hover:rotate-3 hover:-translate-y-1.5 transition-transform duration-300"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/templates/airmail.png"
                  alt="Air Mail"
                  className="w-full h-auto bg-[#f7f5f2]"
                />
              </Link>
            </div>
          </div>
        </section>

        {/* Quiet 3-column index */}
        <section className="grid sm:grid-cols-3 gap-6 pt-8 border-t border-[#e6e1d9]">
          {[
            {
              no: "01",
              title: "Dua orang saja",
              desc: "Link privat hanya terbuka untuk pembuat room dan pasangannya.",
            },
            {
              no: "02",
              title: "Jepret tersinkron",
              desc: "Hitung mundur berjalan bareng dengan penyesuaian delay jaringan.",
            },
            {
              no: "03",
              title: "Langsung di perangkat",
              desc: "Pengolahan gambar dan hapus latar berjalan di browser masing-masing.",
            },
          ].map((item) => (
            <div key={item.no} className="space-y-1.5">
              <span className="font-mono-strip text-[11px] text-[#b84a32]">
                {item.no}
              </span>
              <h2 className="text-sm font-semibold text-[#171513]">
                {item.title}
              </h2>
              <p className="text-xs text-[#6e6860] leading-relaxed">
                {item.desc}
              </p>
            </div>
          ))}
        </section>
      </div>

      <footer className="mx-auto w-full max-w-6xl pt-12 flex items-center justify-between text-[11px] font-mono-strip text-[#8a837a]">
        <span>FOTOBOOTH LDR</span>
        <span>PRIVAT · TANPA SERVER GALERI</span>
      </footer>
    </main>
  );
}
