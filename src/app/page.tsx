"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Camera,
  Lock,
  Sparkles,
  Timer,
  Users,
} from "lucide-react";
import { useAdminCatalog } from "@/lib/adminStore";
import { STRIP_LAYOUTS } from "@/lib/boothPresets";

type TemplateFilter = "all" | "3" | "4" | "single";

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
  const [filter, setFilter] = useState<TemplateFilter>("all");
  const { catalog } = useAdminCatalog();
  const allTemplates = useMemo(
    () => [...STRIP_LAYOUTS, ...catalog.frames],
    [catalog.frames]
  );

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

  const filteredTemplates = useMemo(() => {
    if (filter === "3") return allTemplates.filter((t) => t.shots === 3);
    if (filter === "4") return allTemplates.filter((t) => t.shots === 4);
    if (filter === "single")
      return allTemplates.filter((t) => t.slotMode === "stacked");
    return allTemplates;
  }, [filter, allTemplates]);

  return (
    <div className="min-h-dvh flex flex-col bg-[#f5efe6] text-[#1f1c1a] overflow-x-clip">
      {/* ===== 1. BURGUNDY HERO SECTION ===== */}
      <section className="relative bg-gradient-to-b from-[#3d0608] via-[#560b0e] to-[#4a080b] text-white pt-5 pb-24 sm:pb-28">
        {/* Background giant subtle watermark */}
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute inset-x-0 bottom-14 flex justify-center overflow-hidden opacity-[0.06]"
        >
          <span className="font-cond text-[110px] sm:text-[180px] lg:text-[230px] font-bold uppercase leading-none tracking-tight whitespace-nowrap">
            FOTOBOOTH
          </span>
        </div>

        <div className="relative z-10 mx-auto max-w-6xl px-5 sm:px-8">
          {/* Top Navigation Bar */}
          <header className="flex items-center justify-between gap-4 pb-8 sm:pb-10">
            <Link href="/" className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#8b1b1f] text-white">
                <Camera className="w-4 h-4" />
              </span>
              <span className="font-cond text-xl font-bold uppercase tracking-wide">
                Fotobooth LDR
              </span>
            </Link>

            <nav className="hidden md:flex items-center gap-7 text-xs font-medium text-white/80">
              <a href="#templates" className="hover:text-white transition">
                Template
              </a>
              <Link href="/solo" className="hover:text-white transition">
                Mode Solo
              </Link>
              <a href="#fitur" className="hover:text-white transition">
                Fitur
              </a>
              <Link href="/preview" className="hover:text-white transition">
                Preview
              </Link>
            </nav>

            <button
              type="button"
              onClick={handleCreateRoom}
              disabled={creating}
              className="rounded-full bg-white hover:bg-[#f5efe6] px-5 py-2 text-xs font-bold uppercase tracking-wider text-[#1f1c1a] transition cursor-pointer disabled:opacity-60"
            >
              {creating ? "Menyiapkan..." : "Buat Room"}
            </button>
          </header>

          {/* Giant Display Title + Centerpiece Strip */}
          <div className="relative flex flex-col items-center pt-2 sm:pt-4">
            <h1 className="font-cond text-[64px] sm:text-[118px] lg:text-[152px] font-bold uppercase leading-[0.88] tracking-tight text-center select-none">
              Snap &amp; Keep
            </h1>

            {/* Overlapping Hero Strip Showcase with Pointer Callouts */}
            <div className="relative -mt-6 sm:-mt-12 lg:-mt-16 flex items-center justify-center w-full max-w-4xl">
              {/* Left callout pointer (desktop) */}
              <div className="hidden md:flex items-center gap-2 absolute left-4 lg:left-10 top-1/3 z-20">
                <span className="text-xs font-medium text-white/85 whitespace-nowrap">
                  Hapus latar AI rapi
                </span>
                <span className="h-px w-14 lg:w-20 bg-white/55" />
                <span className="h-2.5 w-2.5 rounded-full border-2 border-white bg-[#7d1518]" />
              </div>

              {/* Centerpiece real photostrip pair */}
              <div className="relative z-10 flex items-end justify-center">
                <Link
                  href="/preview"
                  className="-mr-8 sm:-mr-10 w-[108px] sm:w-[138px] lg:w-[152px] rounded-xl bg-white p-1.5 shadow-[0_24px_50px_-14px_rgba(0,0,0,0.55)] -rotate-6 hover:-translate-y-1.5 transition-transform duration-300"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/templates/theater-show.png"
                    alt="Theater Show Template"
                    className="w-full h-auto rounded-lg bg-[#fff5ec]"
                  />
                </Link>

                <Link
                  href="/preview"
                  className="relative z-20 w-[142px] sm:w-[180px] lg:w-[198px] rounded-2xl bg-white p-2 shadow-[0_32px_70px_-16px_rgba(0,0,0,0.65)] hover:-translate-y-2 transition-transform duration-300"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/templates/spiderman.png"
                    alt="Spider-Man Template"
                    className="w-full h-auto rounded-xl bg-white"
                  />
                </Link>

                <Link
                  href="/preview"
                  className="-ml-8 sm:-ml-10 w-[108px] sm:w-[138px] lg:w-[152px] rounded-xl bg-white p-1.5 shadow-[0_24px_50px_-14px_rgba(0,0,0,0.55)] rotate-6 hover:-translate-y-1.5 transition-transform duration-300"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/templates/airmail.png"
                    alt="Air Mail Template"
                    className="w-full h-auto rounded-lg bg-[#f7f5f2]"
                  />
                </Link>
              </div>

              {/* Right callout pointer (desktop) */}
              <div className="hidden md:flex items-center gap-2 absolute right-4 lg:right-10 bottom-1/3 z-20">
                <span className="h-2.5 w-2.5 rounded-full border-2 border-white bg-[#7d1518]" />
                <span className="h-px w-14 lg:w-20 bg-white/55" />
                <span className="text-xs font-medium text-white/85 whitespace-nowrap">
                  Skala wajah otomatis
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===== 2. CURVED CREAM NOTCH + FLOATING ACTION CARDS ===== */}
      <section className="relative z-20 -mt-16 sm:-mt-20 mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-stretch">
          {/* Left mini white card */}
          <div className="md:col-span-3 flex">
            <Link
              href="/preview"
              className="group w-full rounded-2xl bg-white p-3.5 shadow-[0_18px_40px_-20px_rgba(31,28,26,0.28)] flex flex-col justify-between gap-3 hover:-translate-y-0.5 transition"
            >
              <div className="h-24 w-full overflow-hidden rounded-xl bg-[#f5efe6] flex items-center justify-center p-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/templates/ldr-air.png"
                  alt="LDR Air"
                  className="h-full w-auto object-contain group-hover:scale-105 transition-transform"
                />
              </div>
              <div className="text-center border-t border-[#e8dcc8] pt-2">
                <span className="font-cond text-sm font-bold uppercase tracking-wide text-[#1f1c1a]">
                  Coba Preview Template
                </span>
              </div>
            </Link>
          </div>

          {/* Center curved notch CTA */}
          <div className="md:col-span-6 rounded-[28px] bg-[#f5efe6] px-6 py-7 flex flex-col items-center justify-center text-center space-y-4">
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={handleCreateRoom}
                disabled={creating}
                className="btn-ink rounded-full px-7 py-3.5 text-xs font-bold uppercase tracking-[0.12em] shadow-md cursor-pointer disabled:opacity-60"
              >
                {creating ? "Menyiapkan..." : "Berdua (2 HP)"}
              </button>
              <Link
                href="/solo"
                className="rounded-full border-2 border-[#1f1c1a] bg-transparent hover:bg-[#1f1c1a] hover:text-white px-6 py-3 text-xs font-bold uppercase tracking-[0.12em] text-[#1f1c1a] transition"
              >
                Mode Solo (1 HP)
              </Link>
            </div>
            <p className="font-sans text-lg sm:text-xl font-bold leading-snug text-[#1f1c1a] max-w-sm">
              Foto bareng beda kota atau sendiri langsung dari satu HP.
            </p>
          </div>

          {/* Right dark stat card */}
          <div className="md:col-span-3 flex">
            <div className="w-full rounded-2xl bg-[#1f1c1a] text-white p-5 shadow-[0_18px_40px_-20px_rgba(31,28,26,0.45)] flex flex-col items-center justify-center text-center gap-2">
              <div className="font-cond text-4xl font-bold leading-none">
                5+
              </div>
              <p className="text-xs text-white/75">
                Template &amp; latar siap pakai
              </p>
              <div className="flex -space-x-2 pt-1.5">
                {[
                  "/backgrounds/curtain.jpg",
                  "/backgrounds/stars.jpg",
                  "/backgrounds/checker.jpg",
                  "/backgrounds/curtain-dark.jpg",
                ].map((src) => (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    key={src}
                    src={src}
                    alt="Background"
                    className="h-8 w-8 rounded-full object-cover border-2 border-[#1f1c1a]"
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===== 3. THE LINEUP (TEMPLATE GALLERY) ===== */}
      <section
        id="templates"
        className="mx-auto w-full max-w-6xl px-5 sm:px-8 py-16 sm:py-20 space-y-8"
      >
        <div className="text-center space-y-4">
          <h2 className="font-cond text-4xl sm:text-5xl font-bold uppercase tracking-tight text-[#1f1c1a]">
            Pilihan Template
          </h2>

          {/* Filter pills */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            {[
              { id: "all", label: "Semua" },
              { id: "3", label: "3 Foto" },
              { id: "4", label: "4 Foto" },
              { id: "single", label: "Satu Frame AI" },
            ].map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id as TemplateFilter)}
                  className={`rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-wider transition cursor-pointer ${
                    active
                      ? "bg-[#1f1c1a] text-white"
                      : "bg-transparent border border-[#1f1c1a]/25 text-[#1f1c1a] hover:border-[#1f1c1a]"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredTemplates.map((tpl) => (
            <div
              key={tpl.id}
              className="group rounded-2xl bg-white p-3.5 shadow-[0_14px_34px_-22px_rgba(31,28,26,0.22)] border border-[#e8dcc8]/70 flex flex-col justify-between gap-3 hover:-translate-y-1 transition-all duration-200"
            >
              <div className="relative flex h-56 w-full items-center justify-center overflow-hidden rounded-xl bg-[#f5efe6] p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={tpl.overlaySrc}
                  alt={tpl.label}
                  className="h-full w-auto object-contain drop-shadow-md group-hover:scale-105 transition-transform duration-200"
                />
                <Link
                  href="/preview"
                  className="absolute bottom-2.5 right-2.5 rounded-full bg-[#c9a15d] hover:bg-[#b8904d] px-3.5 py-1 text-[11px] font-bold text-white shadow-sm transition"
                >
                  + Preview
                </Link>
              </div>

              <div className="px-1 pb-1 space-y-1">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-base font-bold text-[#1f1c1a]">
                    {tpl.label}
                  </h3>
                  <span className="font-mono-strip text-xs font-bold text-[#7d1518]">
                    {tpl.shots} FOTO
                  </span>
                </div>
                <p className="text-xs text-[#6b6158] leading-relaxed">
                  {tpl.slotMode === "dual-column"
                    ? "Format boarding pass 2 kolom, kiri untuk kamu dan kanan untuk pasangan."
                    : "Mendukung mode split kiri-kanan maupun satu frame AI dengan latar foto asli."}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ===== 4. FEATURE BANNER (ZERO SHORTCUTS STYLE) ===== */}
      <section
        id="fitur"
        className="mx-auto w-full max-w-6xl px-5 sm:px-8 pb-10"
      >
        <div className="rounded-[28px] bg-[#7b1618] text-white p-5 sm:p-8 grid lg:grid-cols-12 gap-8 items-center shadow-[0_24px_54px_-24px_rgba(82,10,13,0.55)]">
          {/* Left image showcase */}
          <div className="lg:col-span-6">
            <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl bg-[#3d0608]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/backgrounds/curtain.jpg"
                alt="Latar Tirai Merah"
                className="w-full h-full object-cover opacity-85"
              />
              <div className="absolute inset-0 flex items-center justify-center gap-3 p-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/templates/spiderman.png"
                  alt="Strip"
                  className="h-44 sm:h-52 w-auto rounded-lg shadow-2xl -rotate-3 bg-white p-1"
                />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/templates/theater-show.png"
                  alt="Strip"
                  className="h-40 sm:h-48 w-auto rounded-lg shadow-2xl rotate-6 bg-white p-1"
                />
              </div>
            </div>
          </div>

          {/* Right bold editorial copy */}
          <div className="lg:col-span-6 space-y-5 px-1">
            <h2 className="font-cond text-4xl sm:text-5xl font-bold uppercase leading-[0.96]">
              Privat Tanpa Ribet
            </h2>
            <p className="text-sm sm:text-base text-white/85 leading-relaxed max-w-lg">
              Semua proses kamera, hapus background AI, penyamaan ukuran wajah,
              dan penyusunan strip berjalan langsung di browser HP kalian. Tidak
              ada akun, tidak ada database, dan foto tidak disimpan di server.
            </p>

            <div className="grid grid-cols-3 gap-4 pt-2">
              <div className="flex flex-col items-center text-center gap-2">
                <Users className="w-6 h-6 text-white/90" />
                <span className="font-cond text-xs uppercase tracking-wider text-white/90">
                  Khusus 2 Orang
                </span>
              </div>
              <div className="flex flex-col items-center text-center gap-2">
                <Timer className="w-6 h-6 text-white/90" />
                <span className="font-cond text-xs uppercase tracking-wider text-white/90">
                  Jepret &amp; Retake
                </span>
              </div>
              <div className="flex flex-col items-center text-center gap-2">
                <Sparkles className="w-6 h-6 text-white/90" />
                <span className="font-cond text-xs uppercase tracking-wider text-white/90">
                  Hapus Latar AI
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===== 4.5. TESTIMONI PENGGUNA (muncul otomatis jika ada dari Admin Panel) ===== */}
      {catalog.testimonials.length > 0 && (
        <section className="mx-auto w-full max-w-6xl px-5 sm:px-8 pb-12 space-y-6">
          <div className="text-center space-y-1.5">
            <h2 className="font-cond text-3xl sm:text-4xl font-bold uppercase text-[#1f1c1a]">
              Kata Mereka
            </h2>
            <p className="text-xs sm:text-sm text-[#6b6158]">
              Hasil &amp; cerita dari pengguna Fotobooth LDR.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {catalog.testimonials.map((item) => (
              <div
                key={item.id}
                className="editorial-panel rounded-2xl p-4 flex flex-col justify-between gap-3"
              >
                {item.photoSrc && (
                  <div className="flex justify-center rounded-xl bg-[#f5efe6] p-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.photoSrc}
                      alt={item.names}
                      className="h-48 w-auto rounded-lg object-contain bg-white p-1 shadow-sm"
                    />
                  </div>
                )}
                <p className="text-sm text-[#1f1c1a] leading-relaxed">
                  &ldquo;{item.message}&rdquo;
                </p>
                <div className="pt-2 border-t border-[#e8dcc8]">
                  <div className="text-xs font-bold text-[#1f1c1a]">
                    {item.names}
                  </div>
                  {item.cities && (
                    <div className="font-mono-strip text-[10px] text-[#6b6158]">
                      {item.cities}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ===== 5. QUICK JOIN BAR (COMBO DEAL STYLE) ===== */}
      <section
        id="gabung"
        className="mx-auto w-full max-w-6xl px-5 sm:px-8 pb-14"
      >
        <div className="rounded-2xl bg-[#e8dcc8] px-6 py-6 flex flex-col md:flex-row items-center justify-between gap-5">
          <div className="text-center md:text-left">
            <h3 className="font-cond text-2xl sm:text-3xl font-bold uppercase text-[#1f1c1a]">
              Punya Link Room Dari Dia?
            </h3>
            <p className="text-xs text-[#5d534a]">
              Tempel link atau kode room di sini untuk langsung bergabung.
            </p>
          </div>

          <form
            onSubmit={handleJoinRoom}
            className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full md:w-auto"
          >
            <input
              type="text"
              value={joinInput}
              onChange={(e) => setJoinInput(e.target.value)}
              placeholder="Tempel link / kode room..."
              className="rounded-full bg-white px-5 py-3 text-sm text-[#1f1c1a] placeholder:text-[#9c9186] focus:outline-none focus:ring-2 focus:ring-[#1f1c1a]/25 sm:w-64"
            />
            <button
              type="submit"
              disabled={!joinInput.trim()}
              className="btn-ink rounded-full px-7 py-3 text-xs font-bold uppercase tracking-wider disabled:opacity-40 cursor-pointer"
            >
              Gabung
            </button>
          </form>
        </div>
      </section>

      {/* ===== 6. CHARCOAL FOOTER ===== */}
      <footer className="mt-auto bg-[#1f1c1a] text-white">
        <div className="mx-auto max-w-6xl px-5 sm:px-8 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <Camera className="w-4 h-4 text-[#c9a15d]" />
              <span className="font-cond text-lg font-bold uppercase tracking-wide">
                Fotobooth LDR
              </span>
            </div>
            <p className="text-xs text-white/60 max-w-xs">
              Web fotobooth privat untuk dua orang yang berjauhan. Foto diproses
              lokal di browser masing-masing.
            </p>
          </div>

          <div className="flex items-center gap-6 text-xs text-white/75">
            <Link href="/" className="hover:text-white transition">
              Beranda
            </Link>
            <Link href="/preview" className="hover:text-white transition">
              Template
            </Link>
            <button
              type="button"
              onClick={handleCreateRoom}
              className="hover:text-white transition cursor-pointer"
            >
              Buat Room
            </button>
            <Link href="/admin" className="hover:text-white transition">
              Admin
            </Link>
            <span className="inline-flex items-center gap-1 text-white/55">
              <Lock className="w-3 h-3" />
              P2P
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
