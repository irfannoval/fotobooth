"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type CameraStatus = "idle" | "requesting" | "ready" | "error";

export function useCamera() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [status, setStatus] = useState<CameraStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<"user" | "environment">("user");

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setStream(null);
    setStatus("idle");
  }, []);

  const startCamera = useCallback(
    async (mode: "user" | "environment" = facingMode) => {
      if (typeof window === "undefined") return null;

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setStatus("error");
        setError(
          "Browser ini belum mendukung akses kamera, atau halaman belum dibuka lewat HTTPS."
        );
        return null;
      }

      setStatus("requesting");
      setError(null);

      // Hentikan stream lama sebelum membuka kamera baru
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }

      try {
        const mediaStream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: mode,
            width: { ideal: 1280 },
            height: { ideal: 960 },
          },
          audio: false,
        });

        streamRef.current = mediaStream;
        setStream(mediaStream);
        setFacingMode(mode);
        setStatus("ready");

        if (videoRef.current) {
          videoRef.current.srcObject = mediaStream;
          await videoRef.current.play().catch(() => undefined);
        }

        return mediaStream;
      } catch (err) {
        setStatus("error");
        const name = err instanceof DOMException ? err.name : "";
        if (name === "NotAllowedError" || name === "PermissionDeniedError") {
          setError(
            "Izin kamera ditolak. Aktifkan izin kamera di pengaturan browser lalu coba lagi."
          );
        } else if (
          name === "NotFoundError" ||
          name === "DevicesNotFoundError"
        ) {
          setError("Kamera tidak ditemukan pada perangkat ini.");
        } else if (name === "NotReadableError") {
          setError(
            "Kamera sedang dipakai aplikasi lain. Tutup aplikasi tersebut lalu coba lagi."
          );
        } else {
          setError(
            "Gagal membuka kamera. Pastikan halaman dibuka lewat HTTPS dan coba muat ulang."
          );
        }
        return null;
      }
    },
    [facingMode]
  );

  const flipCamera = useCallback(async () => {
    const next = facingMode === "user" ? "environment" : "user";
    return startCamera(next);
  }, [facingMode, startCamera]);

  const captureFrame = useCallback(
    (quality = 0.86): string | null => {
      const video = videoRef.current;
      if (!video || video.readyState < 2) return null;

      const vw = video.videoWidth || 640;
      const vh = video.videoHeight || 480;

      // Batasi lebar maksimum 720px agar transfer WebRTC cepat (< 10 detik total)
      const maxW = 720;
      const scale = vw > maxW ? maxW / vw : 1;
      const cw = Math.round(vw * scale);
      const ch = Math.round(vh * scale);

      const canvas = document.createElement("canvas");
      canvas.width = cw;
      canvas.height = ch;
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;

      if (facingMode === "user") {
        // Mirror untuk kamera depan agar hasil sama seperti preview
        ctx.translate(cw, 0);
        ctx.scale(-1, 1);
      }

      ctx.drawImage(video, 0, 0, cw, ch);
      return canvas.toDataURL("image/jpeg", quality);
    },
    [facingMode]
  );

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
      videoRef.current.play().catch(() => undefined);
    }
  }, [stream]);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    };
  }, []);

  return {
    videoRef,
    stream,
    status,
    error,
    facingMode,
    startCamera,
    stopCamera,
    flipCamera,
    captureFrame,
  };
}
