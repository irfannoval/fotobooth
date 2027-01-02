"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  ImagePlus,
  Layers,
  Lock,
  LogOut,
  MessageSquareQuote,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import {
  analyzeFrameSlots,
  generateStackedSlots,
  readImageFileAsDataUrl,
  saveAdminCatalog,
  sterilizeFrameSlots,
  useAdminCatalog,
  type AdminCatalog,
  type CustomBackdropItem,
  type CustomFrameItem,
  type FrameTransparencyReport,
  type TestimonialItem,
} from "@/lib/adminStore";
import { BACKDROP_PRESETS, STRIP_LAYOUTS } from "@/lib/boothPresets";

type AdminTab = "frames" | "backgrounds" | "testimonials";

export default function AdminPage() {
  const { catalog, updateCatalog } = useAdminCatalog();

  // Auth state
  const [authChecked, setAuthChecked] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [usingDefaultPwd, setUsingDefaultPwd] = useState(false);
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  // Dashboard state
  const [tab, setTab] = useState<AdminTab>("frames");
  const [toast, setToast] = useState<string | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  // Form: Frame Strip
  const [frameLabel, setFrameLabel] = useState("");
  const [frameDesc, setFrameDesc] = useState("");
  const [frameShots, setFrameShots] = useState(3);
  const [frameDivider, setFrameDivider] = useState("#1f1c1a");
  const [frameImg, setFrameImg] = useState<{
    dataUrl: string;
    width: number;
    height: number;
  } | null>(null);
  const [topPct, setTopPct] = useState(14);
  const [bottomPct, setBottomPct] = useState(18);
  const [sidePct, setSidePct] = useState(12);
  const [gapPct, setGapPct] = useState(2.5);
  const [frameReport, setFrameReport] =
    useState<FrameTransparencyReport | null>(null);
  const [originalFrameUrl, setOriginalFrameUrl] = useState<string | null>(null);
  const [sterilizing, setSterilizing] = useState(false);

  // Form: Background
  const [bgLabel, setBgLabel] = useState("");
  const [bgImg, setBgImg] = useState<string | null>(null);

  // Form: Testimoni
  const [testiNames, setTestiNames] = useState("");
  const [testiCities, setTestiCities] = useState("");
  const [testiMessage, setTestiMessage] = useState("");
  const [testiPhoto, setTestiPhoto] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  useEffect(() => {
    fetch("/api/admin/auth", { cache: "no-store" })
      .then((r) => r.json())
      .then((d: { authenticated?: boolean; usingDefaultPassword?: boolean }) => {
        setAuthenticated(Boolean(d.authenticated));
        setUsingDefaultPwd(Boolean(d.usingDefaultPassword));
      })
      .catch(() => undefined)
      .finally(() => setAuthChecked(true));
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoggingIn(true);
    setAuthError(null);
    try {
      const res = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = (await res.json()) as {
        authenticated?: boolean;
        error?: string;
      };
      if (!res.ok || !data.authenticated) {
        setAuthError(data.error || "Password salah.");
      } else {
        setAuthenticated(true);
        setPassword("");
      }
    } catch {
      setAuthError("Gagal menghubungi server login.");
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/admin/auth", { method: "DELETE" });
    setAuthenticated(false);
  };

  const previewSlots = useMemo(() => {
    if (!frameImg) return [];
    return generateStackedSlots(
      frameImg.width,
      frameImg.height,
      frameShots,
      topPct,
      bottomPct,
      sidePct,
      gapPct
    );
  }, [frameImg, frameShots, topPct, bottomPct, sidePct, gapPct]);

  // Cek otomatis transparansi tiap kali gambar atau posisi kotak slot berubah
  useEffect(() => {
    if (!frameImg || previewSlots.length === 0) {
      setFrameReport(null);
      return;
    }
    let cancelled = false;
    analyzeFrameSlots(frameImg.dataUrl, previewSlots)
      .then((report) => {
        if (!cancelled) setFrameReport(report);
      })
      .catch(() => {
        if (!cancelled) setFrameReport(null);
      });
    return () => {
      cancelled = true;
    };
  }, [frameImg, previewSlots]);

  const handleUploadFrame = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await readImageFileAsDataUrl(file, {
        maxWidth: 1200,
        preserveTransparency: true,
      });
      setFrameImg(res);
      setOriginalFrameUrl(res.dataUrl);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal membaca gambar.");
    }
  };

  const handleSterilizeFrame = async (mode: "color" | "rect") => {
    if (!frameImg || previewSlots.length === 0) return;
    setSterilizing(true);
    try {
      const cleaned = await sterilizeFrameSlots(
        frameImg.dataUrl,
        previewSlots,
        mode
      );
      setFrameImg({ ...frameImg, dataUrl: cleaned });
      showToast(
        mode === "color"
          ? "Area putih/polos di dalam slot berhasil disterilkan!"
          : "Seluruh area kotak slot berhasil dikosongkan!"
      );
    } catch {
      showToast("Gagal mensterilkan frame.");
    } finally {
      setSterilizing(false);
    }
  };

  const handleRestoreOriginalFrame = () => {
    if (!frameImg || !originalFrameUrl) return;
    setFrameImg({ ...frameImg, dataUrl: originalFrameUrl });
    showToast("Gambar dikembalikan ke file asli.");
  };

  const handleAddFrame = (e: React.FormEvent) => {
    e.preventDefault();
    if (!frameImg || !frameLabel.trim()) {
      showToast("Isi nama frame dan unggah file PNG terlebih dahulu.");
      return;
    }

    const newFrame: CustomFrameItem = {
      id: `custom-frame-${Date.now()}`,
      label: frameLabel.trim(),
      shots: frameShots,
      desc: frameDesc.trim() || `Custom · ${frameShots} foto`,
      overlaySrc: frameImg.dataUrl,
      width: frameImg.width,
      height: frameImg.height,
      slotMode: "stacked",
      dividerColor: frameDivider,
      slots: previewSlots,
      isCustom: true,
      createdAt: Date.now(),
    };

    const ok = updateCatalog((prev) => ({
      ...prev,
      frames: [newFrame, ...prev.frames],
    }));

    if (ok) {
      setFrameLabel("");
      setFrameDesc("");
      setFrameImg(null);
      setOriginalFrameUrl(null);
      setFrameReport(null);
      showToast("Frame strip baru berhasil ditambahkan!");
    } else {
      showToast("Penyimpanan browser penuh. Coba hapus item lama atau kompres PNG.");
    }
  };

  const handleDeleteFrame = (id: string) => {
    updateCatalog((prev) => ({
      ...prev,
      frames: prev.frames.filter((f) => f.id !== id),
    }));
    showToast("Frame dihapus.");
  };

  const handleUploadBg = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await readImageFileAsDataUrl(file, {
        maxWidth: 1000,
        preserveTransparency: false,
        quality: 0.8,
      });
      setBgImg(res.dataUrl);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal membaca gambar.");
    }
  };

  const handleAddBg = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bgImg || !bgLabel.trim()) {
      showToast("Isi nama latar dan unggah gambar terlebih dahulu.");
      return;
    }

    const newBg: CustomBackdropItem = {
      id: `custom-bg-${Date.now()}`,
      label: bgLabel.trim(),
      imageSrc: bgImg,
      colors: ["#D8CFC4", "#8A7F73", "#3D352F"],
      textDark: false,
      isCustom: true,
      createdAt: Date.now(),
    };

    const ok = updateCatalog((prev) => ({
      ...prev,
      backgrounds: [newBg, ...prev.backgrounds],
    }));

    if (ok) {
      setBgLabel("");
      setBgImg(null);
      showToast("Background baru berhasil ditambahkan!");
    } else {
      showToast("Penyimpanan browser penuh. Coba hapus item lama.");
    }
  };

  const handleDeleteBg = (id: string) => {
    updateCatalog((prev) => ({
      ...prev,
      backgrounds: prev.backgrounds.filter((b) => b.id !== id),
    }));
    showToast("Background dihapus.");
  };

  const handleUploadTestiPhoto = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await readImageFileAsDataUrl(file, {
        maxWidth: 720,
        preserveTransparency: false,
        quality: 0.78,
      });
      setTestiPhoto(res.dataUrl);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal membaca foto.");
    }
  };

  const handleAddTestimonial = (e: React.FormEvent) => {
    e.preventDefault();
    if (!testiNames.trim() || !testiMessage.trim()) {
      showToast("Isi nama pengguna dan pesan testimoni.");
      return;
    }

    const newItem: TestimonialItem = {
      id: `testi-${Date.now()}`,
      names: testiNames.trim(),
      cities: testiCities.trim(),
      message: testiMessage.trim(),
      photoSrc: testiPhoto ?? undefined,
      createdAt: Date.now(),
    };

    const ok = updateCatalog((prev) => ({
      ...prev,
      testimonials: [newItem, ...prev.testimonials],
    }));

    if (ok) {
      setTestiNames("");
      setTestiCities("");
      setTestiMessage("");
      setTestiPhoto(null);
      showToast("Testimoni berhasil ditambahkan & tampil di beranda!");
    } else {
      showToast("Penyimpanan browser penuh.");
    }
  };

  const handleDeleteTestimonial = (id: string) => {
    updateCatalog((prev) => ({
      ...prev,
      testimonials: prev.testimonials.filter((t) => t.id !== id),
    }));
    showToast("Testimoni dihapus.");
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(catalog, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `fotobooth-admin-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<AdminCatalog>;
      const next: AdminCatalog = {
        frames: Array.isArray(parsed.frames) ? parsed.frames : [],
        backgrounds: Array.isArray(parsed.backgrounds) ? parsed.backgrounds : [],
        testimonials: Array.isArray(parsed.testimonials)
          ? parsed.testimonials
          : [],
      };
      if (saveAdminCatalog(next)) {
        showToast("Backup katalog berhasil di-import!");
      } else {
        showToast("Ukuran backup melebihi batas penyimpanan browser.");
      }
    } catch {
      showToast("File JSON backup tidak valid.");
    }
  };

  if (!authChecked) {
    return (
      <main className="min-h-dvh bg-[#f5efe6] flex items-center justify-center text-sm text-[#6b6158]">
        Memeriksa sesi admin...
      </main>
    );
  }

  if (!authenticated) {
    return (
      <main className="min-h-dvh bg-gradient-to-b from-[#3d0608] via-[#560b0e] to-[#2e0507] flex items-center justify-center p-5">
        <div className="w-full max-w-sm rounded-3xl bg-[#f5efe6] p-7 shadow-2xl space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#560b0e] text-white">
                <Lock className="w-4 h-4" />
              </span>
              <div>
                <h1 className="font-cond text-2xl font-bold uppercase text-[#1f1c1a] leading-none">
                  Panel Owner
                </h1>
                <p className="text-[11px] text-[#6b6158]">Fotobooth LDR</p>
              </div>
            </div>
            <Link
              href="/"
              className="text-xs font-medium text-[#6b6158] hover:text-[#1f1c1a]"
            >
              Beranda
            </Link>
          </div>

          <form onSubmit={handleLogin} className="space-y-3.5">
            <div className="space-y-1.5">
              <label className="block font-mono-strip text-[10px] uppercase tracking-[0.14em] text-[#6b6158]">
                Password Admin
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan password owner..."
                className="w-full rounded-xl border border-[#d8cec0] bg-white px-3.5 py-2.5 text-sm text-[#1f1c1a] focus:outline-none focus:border-[#1f1c1a]"
                autoFocus
              />
            </div>

            {authError && (
              <p className="text-xs font-medium text-[#9c3c27]">{authError}</p>
            )}

            <button
              type="submit"
              disabled={loggingIn || !password.trim()}
              className="btn-ink w-full rounded-full py-3 text-xs font-bold uppercase tracking-wider disabled:opacity-50 cursor-pointer"
            >
              {loggingIn ? "Memeriksa..." : "Masuk Panel Admin"}
            </button>
          </form>

          {usingDefaultPwd && (
            <p className="rounded-xl bg-[#e8dcc8]/70 px-3 py-2 text-[11px] text-[#5d534a] leading-relaxed">
              <strong>Mode lokal/default:</strong> password sementara adalah{" "}
              <code className="font-mono-strip font-bold">admin123</code>. Set
              env var <code className="font-mono-strip">ADMIN_PASSWORD</code> di
              Vercel agar aman.
            </p>
          )}
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-dvh bg-[#f5efe6]">
      {/* Header */}
      <div className="bg-gradient-to-b from-[#3d0608] to-[#560b0e] text-white">
        <header className="mx-auto max-w-6xl px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 hover:bg-white/25 transition"
              title="Kembali ke beranda"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div>
              <h1 className="font-cond text-2xl font-bold uppercase tracking-wide leading-none">
                Panel Admin / Owner
              </h1>
              <p className="text-[11px] text-white/75 mt-0.5">
                Kelola frame strip, background, dan testimoni pengguna.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/15 hover:bg-white/25 px-3.5 py-2 text-xs font-medium transition cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Backup
            </button>
            <button
              type="button"
              onClick={() => importInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/15 hover:bg-white/25 px-3.5 py-2 text-xs font-medium transition cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              Import
            </button>
            <input
              ref={importInputRef}
              type="file"
              accept="application/json"
              className="hidden"
              onChange={handleImportJson}
            />
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-full bg-white text-[#1f1c1a] hover:bg-[#f5efe6] px-3.5 py-2 text-xs font-bold uppercase tracking-wider transition cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Keluar
            </button>
          </div>
        </header>
      </div>

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-full bg-[#1f1c1a] text-white px-5 py-2.5 text-xs font-medium shadow-xl">
          {toast}
        </div>
      )}

      <div className="mx-auto max-w-6xl px-4 sm:px-6 py-6 space-y-6">
        {/* Stat & Storage Note */}
        <div className="grid sm:grid-cols-3 gap-4">
          <div className="editorial-panel rounded-2xl p-4 flex items-center justify-between">
            <div>
              <span className="font-mono-strip text-[10px] uppercase tracking-wider text-[#6b6158]">
                Frame Strip
              </span>
              <div className="font-cond text-3xl font-bold text-[#1f1c1a]">
                {STRIP_LAYOUTS.length + catalog.frames.length}
              </div>
              <span className="text-[11px] text-[#6b6158]">
                {catalog.frames.length} tambahan owner
              </span>
            </div>
            <Layers className="w-6 h-6 text-[#7d1518]" />
          </div>

          <div className="editorial-panel rounded-2xl p-4 flex items-center justify-between">
            <div>
              <span className="font-mono-strip text-[10px] uppercase tracking-wider text-[#6b6158]">
                Background
              </span>
              <div className="font-cond text-3xl font-bold text-[#1f1c1a]">
                {BACKDROP_PRESETS.length + catalog.backgrounds.length}
              </div>
              <span className="text-[11px] text-[#6b6158]">
                {catalog.backgrounds.length} tambahan owner
              </span>
            </div>
            <ImagePlus className="w-6 h-6 text-[#7d1518]" />
          </div>

          <div className="editorial-panel rounded-2xl p-4 flex items-center justify-between">
            <div>
              <span className="font-mono-strip text-[10px] uppercase tracking-wider text-[#6b6158]">
                Testimoni
              </span>
              <div className="font-cond text-3xl font-bold text-[#1f1c1a]">
                {catalog.testimonials.length}
              </div>
              <span className="text-[11px] text-[#6b6158]">
                Tampil di halaman beranda
              </span>
            </div>
            <MessageSquareQuote className="w-6 h-6 text-[#7d1518]" />
          </div>
        </div>

        {/* Info penyimpanan browser */}
        <div className="rounded-xl border border-[#e2d8ca] bg-[#e8dcc8]/55 px-4 py-2.5 text-xs text-[#5d534a]">
          <strong>Catatan penyimpanan:</strong> Data custom tersimpan di{" "}
          <em>browser ini</em> (tanpa database agar langsung jalan di Vercel).
          Gunakan tombol <strong>Backup</strong> / <strong>Import</strong> untuk
          memindahkan koleksi ke perangkat lain.
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-[#e2d8ca] pb-3">
          {[
            { id: "frames", label: "Frame Strip", icon: Layers },
            { id: "backgrounds", label: "Background", icon: ImagePlus },
            { id: "testimonials", label: "Testimoni", icon: MessageSquareQuote },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as AdminTab)}
                className={`inline-flex items-center gap-2 rounded-full px-5 py-2 text-xs font-bold uppercase tracking-wider transition cursor-pointer ${
                  active
                    ? "bg-[#1f1c1a] text-white"
                    : "bg-white border border-[#e2d8ca] text-[#1f1c1a] hover:border-[#1f1c1a]"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        {/* TAB 1: FRAME STRIP */}
        {tab === "frames" && (
          <div className="grid lg:grid-cols-12 gap-6 items-start">
            <form
              onSubmit={handleAddFrame}
              className="lg:col-span-5 editorial-panel rounded-2xl p-5 space-y-4"
            >
              <h2 className="font-cond text-xl font-bold uppercase text-[#1f1c1a]">
                Tambah Frame Strip Baru
              </h2>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#1f1c1a]">
                  Nama Frame
                </label>
                <input
                  type="text"
                  value={frameLabel}
                  onChange={(e) => setFrameLabel(e.target.value)}
                  placeholder="Mis. Vintage Y2K"
                  className="w-full rounded-xl border border-[#e2d8ca] bg-[#f5efe6]/60 px-3 py-2 text-sm focus:outline-none focus:border-[#1f1c1a]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#1f1c1a]">
                    Jumlah Foto
                  </label>
                  <select
                    value={frameShots}
                    onChange={(e) => setFrameShots(Number(e.target.value))}
                    className="w-full rounded-xl border border-[#e2d8ca] bg-[#f5efe6]/60 px-3 py-2 text-sm"
                  >
                    <option value={1}>1 Foto</option>
                    <option value={2}>2 Foto</option>
                    <option value={3}>3 Foto</option>
                    <option value={4}>4 Foto</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#1f1c1a]">
                    Warna Garis Split
                  </label>
                  <input
                    type="color"
                    value={frameDivider}
                    onChange={(e) => setFrameDivider(e.target.value)}
                    className="h-9 w-full rounded-lg border border-[#e2d8ca] cursor-pointer"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#1f1c1a]">
                  Deskripsi Singkat
                </label>
                <input
                  type="text"
                  value={frameDesc}
                  onChange={(e) => setFrameDesc(e.target.value)}
                  placeholder="Mis. Frame retro · 3 foto"
                  className="w-full rounded-xl border border-[#e2d8ca] bg-[#f5efe6]/60 px-3 py-2 text-sm focus:outline-none focus:border-[#1f1c1a]"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-semibold text-[#1f1c1a] block">
                  Upload Frame (PNG / JPG / WebP)
                </label>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleUploadFrame}
                  className="block w-full text-xs text-[#6b6158] file:mr-3 file:rounded-full file:border-0 file:bg-[#1f1c1a] file:px-4 file:py-2 file:text-xs file:font-semibold file:text-white hover:file:bg-[#38322e]"
                />
                <p className="text-[11px] text-[#6b6158]">
                  Sistem akan otomatis memeriksa apakah lubang foto sudah
                  transparan atau masih tertutup gambar/warna.
                </p>
              </div>

              {frameImg && (
                <div className="space-y-3 rounded-xl bg-[#f5efe6] p-3.5 border border-[#e2d8ca]">
                  <div className="font-mono-strip text-[10px] uppercase tracking-wider text-[#6b6158]">
                    Atur Posisi Lubang Foto Otomatis ({frameImg.width}×
                    {frameImg.height})
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-[11px] text-[#6b6158]">
                    <label>
                      Margin Atas: <strong>{topPct}%</strong>
                      <input
                        type="range"
                        min={2}
                        max={40}
                        value={topPct}
                        onChange={(e) => setTopPct(Number(e.target.value))}
                        className="w-full accent-[#1f1c1a]"
                      />
                    </label>
                    <label>
                      Margin Bawah: <strong>{bottomPct}%</strong>
                      <input
                        type="range"
                        min={2}
                        max={40}
                        value={bottomPct}
                        onChange={(e) => setBottomPct(Number(e.target.value))}
                        className="w-full accent-[#1f1c1a]"
                      />
                    </label>
                    <label>
                      Samping Kiri/Kanan: <strong>{sidePct}%</strong>
                      <input
                        type="range"
                        min={2}
                        max={35}
                        value={sidePct}
                        onChange={(e) => setSidePct(Number(e.target.value))}
                        className="w-full accent-[#1f1c1a]"
                      />
                    </label>
                    <label>
                      Jarak Antar Foto: <strong>{gapPct}%</strong>
                      <input
                        type="range"
                        min={0}
                        max={8}
                        step={0.5}
                        value={gapPct}
                        onChange={(e) => setGapPct(Number(e.target.value))}
                        className="w-full accent-[#1f1c1a]"
                      />
                    </label>
                  </div>

                  {/* Status pengecekan transparansi & tombol sterilisasi */}
                  {frameReport && (
                    <div
                      className={`rounded-xl border p-3 space-y-2.5 text-xs ${
                        frameReport.allClear
                          ? "border-[#b8dec9] bg-[#eef8f2] text-[#225c3e]"
                          : "border-[#ecc6a0] bg-[#fff7ee] text-[#824d18]"
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        {frameReport.allClear ? (
                          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#2f6f52]" />
                        ) : (
                          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#c77420]" />
                        )}
                        <div className="space-y-1 flex-1">
                          <div className="font-semibold">
                            {frameReport.allClear
                              ? `Lubang foto sudah transparan (${frameReport.overallTransparentPct}%)`
                              : `Lubang foto masih tertutup gambar/warna (transparan ${frameReport.overallTransparentPct}%)`}
                          </div>
                          <div className="flex flex-wrap gap-1.5 text-[10px]">
                            {frameReport.slots.map((s) => (
                              <span
                                key={s.index}
                                className={`rounded-full px-2 py-0.5 font-mono-strip ${
                                  s.isClear
                                    ? "bg-[#2f6f52]/15 text-[#225c3e]"
                                    : "bg-[#c77420]/15 text-[#824d18]"
                                }`}
                              >
                                #{s.index + 1}: {s.transparentPct}%
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>

                      {!frameReport.allClear && (
                        <div className="space-y-2 pt-1">
                          <p className="text-[11px] leading-relaxed">
                            Posisikan kotak merah tepat di lubang foto memakai
                            slider di atas, lalu pilih cara sterilisasi:
                          </p>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={sterilizing}
                              onClick={() => handleSterilizeFrame("color")}
                              className="inline-flex items-center gap-1.5 rounded-full bg-[#1f1c1a] hover:bg-[#38322e] text-white px-3.5 py-1.5 text-[11px] font-semibold transition cursor-pointer disabled:opacity-50"
                            >
                              <Sparkles className="w-3 h-3" />
                              Hapus Putih/Polos
                            </button>
                            <button
                              type="button"
                              disabled={sterilizing}
                              onClick={() => handleSterilizeFrame("rect")}
                              className="inline-flex items-center gap-1.5 rounded-full border border-[#824d18]/40 bg-white hover:bg-[#f5efe6] text-[#824d18] px-3.5 py-1.5 text-[11px] font-semibold transition cursor-pointer disabled:opacity-50"
                            >
                              Kosongkan Penuh Slot
                            </button>
                          </div>
                        </div>
                      )}

                      {originalFrameUrl &&
                        frameImg.dataUrl !== originalFrameUrl && (
                          <button
                            type="button"
                            onClick={handleRestoreOriginalFrame}
                            className="text-[11px] font-medium underline hover:opacity-75 cursor-pointer"
                          >
                            Kembalikan ke file asli
                          </button>
                        )}
                    </div>
                  )}

                  {/* Live slot preview dengan latar kotak-kotak transparan */}
                  <div className="flex justify-center pt-1">
                    <div
                      className="relative w-44 rounded-lg overflow-hidden shadow border border-[#e2d8ca]"
                      style={{
                        backgroundImage:
                          "repeating-conic-gradient(#ddd7ce 0% 25%, #ffffff 0% 50%)",
                        backgroundSize: "14px 14px",
                      }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={frameImg.dataUrl}
                        alt="Preview frame"
                        className="w-full h-auto block relative z-10"
                      />
                      {previewSlots.map((s, i) => (
                        <div
                          key={i}
                          style={{
                            left: `${(s.x / frameImg.width) * 100}%`,
                            top: `${(s.y / frameImg.height) * 100}%`,
                            width: `${(s.w / frameImg.width) * 100}%`,
                            height: `${(s.h / frameImg.height) * 100}%`,
                          }}
                          className="absolute z-20 border-2 border-dashed border-[#7d1518] bg-[#7d1518]/12 flex items-center justify-center text-[10px] font-bold text-[#7d1518] pointer-events-none"
                        >
                          #{i + 1}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              <button
                type="submit"
                className="btn-ink w-full inline-flex items-center justify-center gap-2 rounded-full py-3 text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Simpan Frame Strip
              </button>
            </form>

            <div className="lg:col-span-7 space-y-4">
              <h2 className="font-cond text-xl font-bold uppercase text-[#1f1c1a]">
                Frame Tambahan ({catalog.frames.length})
              </h2>
              {catalog.frames.length === 0 ? (
                <div className="editorial-panel rounded-2xl p-8 text-center text-sm text-[#6b6158]">
                  Belum ada frame tambahan. 5 frame bawaan tetap aktif di
                  aplikasi.
                </div>
              ) : (
                <div className="grid sm:grid-cols-2 gap-4">
                  {catalog.frames.map((frame) => (
                    <div
                      key={frame.id}
                      className="editorial-panel rounded-2xl p-3 flex items-center gap-3"
                    >
                      <div className="h-24 w-16 shrink-0 rounded-lg bg-[#f5efe6] flex items-center justify-center overflow-hidden p-1">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={frame.overlaySrc}
                          alt={frame.label}
                          className="h-full w-auto object-contain"
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-bold text-[#1f1c1a] truncate">
                          {frame.label}
                        </div>
                        <div className="text-xs text-[#6b6158]">
                          {frame.shots} foto · {frame.width}×{frame.height}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteFrame(frame.id)}
                        className="flex h-8 w-8 items-center justify-center rounded-full text-[#9c3c27] hover:bg-[#fcf3ef] cursor-pointer"
                        title="Hapus frame"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: BACKGROUND */}
        {tab === "backgrounds" && (
          <div className="grid lg:grid-cols-12 gap-6 items-start">
            <form
              onSubmit={handleAddBg}
              className="lg:col-span-5 editorial-panel rounded-2xl p-5 space-y-4"
            >
              <h2 className="font-cond text-xl font-bold uppercase text-[#1f1c1a]">
                Tambah Background Baru
              </h2>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#1f1c1a]">
                  Nama Latar
                </label>
                <input
                  type="text"
                  value={bgLabel}
                  onChange={(e) => setBgLabel(e.target.value)}
                  placeholder="Mis. Kafe Hangat"
                  className="w-full rounded-xl border border-[#e2d8ca] bg-[#f5efe6]/60 px-3 py-2 text-sm focus:outline-none focus:border-[#1f1c1a]"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-semibold text-[#1f1c1a] block">
                  Upload Gambar (JPG / PNG)
                </label>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleUploadBg}
                  className="block w-full text-xs text-[#6b6158] file:mr-3 file:rounded-full file:border-0 file:bg-[#1f1c1a] file:px-4 file:py-2 file:text-xs file:font-semibold file:text-white hover:file:bg-[#38322e]"
                />
              </div>

              {bgImg && (
                <div className="overflow-hidden rounded-xl border border-[#e2d8ca] aspect-[4/3]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={bgImg}
                    alt="Preview background"
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              <button
                type="submit"
                className="btn-ink w-full inline-flex items-center justify-center gap-2 rounded-full py-3 text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Simpan Background
              </button>
            </form>

            <div className="lg:col-span-7 space-y-4">
              <h2 className="font-cond text-xl font-bold uppercase text-[#1f1c1a]">
                Background Tambahan ({catalog.backgrounds.length})
              </h2>
              {catalog.backgrounds.length === 0 ? (
                <div className="editorial-panel rounded-2xl p-8 text-center text-sm text-[#6b6158]">
                  Belum ada background tambahan. 4 latar foto &amp; Tanpa BG
                  bawaan tetap aktif.
                </div>
              ) : (
                <div className="grid sm:grid-cols-2 gap-4">
                  {catalog.backgrounds.map((bg) => (
                    <div
                      key={bg.id}
                      className="editorial-panel rounded-2xl p-2.5 space-y-2"
                    >
                      <div className="relative aspect-[16/10] overflow-hidden rounded-xl bg-[#f5efe6]">
                        {bg.imageSrc && (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={bg.imageSrc}
                            alt={bg.label}
                            className="w-full h-full object-cover"
                          />
                        )}
                      </div>
                      <div className="flex items-center justify-between px-1">
                        <span className="text-sm font-bold text-[#1f1c1a]">
                          {bg.label}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDeleteBg(bg.id)}
                          className="flex h-8 w-8 items-center justify-center rounded-full text-[#9c3c27] hover:bg-[#fcf3ef] cursor-pointer"
                          title="Hapus background"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: TESTIMONI */}
        {tab === "testimonials" && (
          <div className="grid lg:grid-cols-12 gap-6 items-start">
            <form
              onSubmit={handleAddTestimonial}
              className="lg:col-span-5 editorial-panel rounded-2xl p-5 space-y-4"
            >
              <h2 className="font-cond text-xl font-bold uppercase text-[#1f1c1a]">
                Tambah Testimoni Pengguna
              </h2>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#1f1c1a]">
                  Nama Pengguna / Pasangan
                </label>
                <input
                  type="text"
                  value={testiNames}
                  onChange={(e) => setTestiNames(e.target.value)}
                  placeholder="Mis. Raka & Nisa"
                  className="w-full rounded-xl border border-[#e2d8ca] bg-[#f5efe6]/60 px-3 py-2 text-sm focus:outline-none focus:border-[#1f1c1a]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#1f1c1a]">
                  Kota (opsional)
                </label>
                <input
                  type="text"
                  value={testiCities}
                  onChange={(e) => setTestiCities(e.target.value)}
                  placeholder="Mis. Jakarta · Bandung"
                  className="w-full rounded-xl border border-[#e2d8ca] bg-[#f5efe6]/60 px-3 py-2 text-sm focus:outline-none focus:border-[#1f1c1a]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#1f1c1a]">
                  Pesan / Review
                </label>
                <textarea
                  rows={3}
                  value={testiMessage}
                  onChange={(e) => setTestiMessage(e.target.value)}
                  placeholder="Tulis kesan pengguna setelah foto bareng..."
                  className="w-full rounded-xl border border-[#e2d8ca] bg-[#f5efe6]/60 px-3 py-2 text-sm focus:outline-none focus:border-[#1f1c1a]"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-semibold text-[#1f1c1a] block">
                  Foto Hasil Strip (opsional)
                </label>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleUploadTestiPhoto}
                  className="block w-full text-xs text-[#6b6158] file:mr-3 file:rounded-full file:border-0 file:bg-[#1f1c1a] file:px-4 file:py-2 file:text-xs file:font-semibold file:text-white hover:file:bg-[#38322e]"
                />
                {testiPhoto && (
                  <div className="flex justify-center pt-1">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={testiPhoto}
                      alt="Preview testimoni"
                      className="h-40 w-auto rounded-xl border border-[#e2d8ca] object-contain bg-white p-1"
                    />
                  </div>
                )}
              </div>

              <button
                type="submit"
                className="btn-ink w-full inline-flex items-center justify-center gap-2 rounded-full py-3 text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Simpan Testimoni
              </button>
            </form>

            <div className="lg:col-span-7 space-y-4">
              <h2 className="font-cond text-xl font-bold uppercase text-[#1f1c1a]">
                Daftar Testimoni ({catalog.testimonials.length})
              </h2>
              {catalog.testimonials.length === 0 ? (
                <div className="editorial-panel rounded-2xl p-8 text-center text-sm text-[#6b6158]">
                  Belum ada testimoni. Tambahkan testimoni pertama untuk
                  menampilkannya di halaman beranda.
                </div>
              ) : (
                <div className="grid sm:grid-cols-2 gap-4">
                  {catalog.testimonials.map((t) => (
                    <div
                      key={t.id}
                      className="editorial-panel rounded-2xl p-4 space-y-3"
                    >
                      {t.photoSrc && (
                        <div className="flex justify-center rounded-xl bg-[#f5efe6] p-2">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={t.photoSrc}
                            alt={t.names}
                            className="h-44 w-auto rounded-lg object-contain bg-white p-1 shadow-sm"
                          />
                        </div>
                      )}
                      <p className="text-sm text-[#1f1c1a] leading-relaxed">
                        &ldquo;{t.message}&rdquo;
                      </p>
                      <div className="flex items-center justify-between pt-2 border-t border-[#e2d8ca]">
                        <div>
                          <div className="text-xs font-bold text-[#1f1c1a]">
                            {t.names}
                          </div>
                          {t.cities && (
                            <div className="font-mono-strip text-[10px] text-[#6b6158]">
                              {t.cities}
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteTestimonial(t.id)}
                          className="flex h-8 w-8 items-center justify-center rounded-full text-[#9c3c27] hover:bg-[#fcf3ef] cursor-pointer"
                          title="Hapus testimoni"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
