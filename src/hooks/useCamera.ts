"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { LightAdjust } from "@/types/booth";

export type CameraStatus = "idle" | "requesting" | "ready" | "error";

export const DEFAULT_LIGHT_ADJUST: LightAdjust = {
  brightness: 100,
  contrast: 100,
};

const AUDIO_CONSTRAINTS: MediaTrackConstraints = {
  echoCancellation: true,
  noiseSuppression: true,
  autoGainControl: true,
};

/**
 * Terapkan kecerahan & kontras per piksel pada ImageData canvas.
 * Dipakai karena ctx.filter tidak didukung di Safari (iOS/macOS).
 */
function applyLightAdjustmentPixels(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  light: LightAdjust
) {
  if (light.brightness === 100 && light.contrast === 100) return;

  const b = light.brightness / 100;
  const c = light.contrast / 100;
  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;

  for (let i = 0; i < data.length; i += 4) {
    let r = data[i] * b;
    let g = data[i + 1] * b;
    let bl = data[i + 2] * b;

    r = (r - 128) * c + 128;
    g = (g - 128) * c + 128;
    bl = (bl - 128) * c + 128;

    data[i] = r < 0 ? 0 : r > 255 ? 255 : Math.round(r);
    data[i + 1] = g < 0 ? 0 : g > 255 ? 255 : Math.round(g);
    data[i + 2] = bl < 0 ? 0 : bl > 255 ? 255 : Math.round(bl);
  }

  ctx.putImageData(imageData, 0, 0);
}

export function useCamera() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const micEnabledRef = useRef<boolean>(false);

  const [stream, setStream] = useState<MediaStream | null>(null);
  const [status, setStatus] = useState<CameraStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<"user" | "environment">("user");

  // Default mikrofon mati
  const [micEnabled, setMicEnabled] = useState<boolean>(false);
  const [micAvailable, setMicAvailable] = useState<boolean>(false);
  const [micError, setMicError] = useState<string | null>(null);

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
    setMicAvailable(false);
  }, []);

  const startCamera = useCallback(
    async (
      mode: "user" | "environment" = facingMode,
      options?: { preserveAudio?: boolean }
    ) => {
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

      // Simpan audio track lama bila sedang ganti kamera agar suara tidak putus & status tetap
      const prevStream = streamRef.current;
      const existingAudioTrack =
        options?.preserveAudio && prevStream
          ? prevStream
              .getAudioTracks()
              .find((t) => t.readyState === "live") ?? null
          : null;

      // Hentikan video track lama (dan audio lama jika tidak dipertahankan)
      if (prevStream) {
        prevStream.getVideoTracks().forEach((track) => track.stop());
        if (!existingAudioTrack) {
          prevStream.getAudioTracks().forEach((track) => track.stop());
        }
        streamRef.current = null;
      }

      const videoConstraints: MediaTrackConstraints = {
        facingMode: mode,
        width: { ideal: 1280 },
        height: { ideal: 960 },
      };

      try {
        let mediaStream: MediaStream;

        if (existingAudioTrack) {
          const videoOnly = await navigator.mediaDevices.getUserMedia({
            video: videoConstraints,
            audio: false,
          });
          existingAudioTrack.enabled = micEnabledRef.current;
          mediaStream = new MediaStream([
            ...videoOnly.getVideoTracks(),
            existingAudioTrack,
          ]);
          setMicAvailable(true);
          setMicError(null);
        } else {
          // Coba minta kamera + mikrofon (dengan echoCancellation & noiseSuppression).
          // Jika izin mikrofon ditolak / gagal, fallback ke kamera saja agar kamera tetap jalan.
          try {
            mediaStream = await navigator.mediaDevices.getUserMedia({
              video: videoConstraints,
              audio: AUDIO_CONSTRAINTS,
            });
            const audioTracks = mediaStream.getAudioTracks();
            if (audioTracks.length > 0) {
              audioTracks.forEach((t) => {
                t.enabled = micEnabledRef.current;
              });
              setMicAvailable(true);
              setMicError(null);
            } else {
              setMicAvailable(false);
            }
          } catch (audioErr) {
            const name = audioErr instanceof DOMException ? audioErr.name : "";
            mediaStream = await navigator.mediaDevices.getUserMedia({
              video: videoConstraints,
              audio: false,
            });
            setMicAvailable(false);
            if (
              name === "NotAllowedError" ||
              name === "PermissionDeniedError"
            ) {
              setMicError("Izin mikrofon ditolak. Kamera tetap berjalan.");
            } else {
              setMicError("Mikrofon tidak tersedia. Kamera tetap berjalan.");
            }
          }
        }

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
        if (existingAudioTrack) {
          existingAudioTrack.stop();
        }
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
    return startCamera(next, { preserveAudio: true });
  }, [facingMode, startCamera]);

  const toggleMic = useCallback(async () => {
    const next = !micEnabledRef.current;
    const currentStream = streamRef.current;
    const audioTracks = currentStream?.getAudioTracks() ?? [];

    // Jika track audio sudah ada, cukup toggle enabled
    if (audioTracks.length > 0 && audioTracks[0].readyState === "live") {
      audioTracks.forEach((t) => {
        t.enabled = next;
      });
      micEnabledRef.current = next;
      setMicEnabled(next);
      setMicError(null);
      return next;
    }

    // Jika belum ada track audio & user ingin menyalakan mic, coba minta izin lagi
    if (next && typeof navigator !== "undefined" && navigator.mediaDevices) {
      try {
        const audioStream = await navigator.mediaDevices.getUserMedia({
          audio: AUDIO_CONSTRAINTS,
          video: false,
        });
        const newAudioTrack = audioStream.getAudioTracks()[0];
        if (newAudioTrack && currentStream) {
          newAudioTrack.enabled = true;
          const combined = new MediaStream([
            ...currentStream.getVideoTracks(),
            newAudioTrack,
          ]);
          streamRef.current = combined;
          setStream(combined);
          micEnabledRef.current = true;
          setMicEnabled(true);
          setMicAvailable(true);
          setMicError(null);
          return true;
        }
        newAudioTrack?.stop();
      } catch (err) {
        const name = err instanceof DOMException ? err.name : "";
        setMicAvailable(false);
        micEnabledRef.current = false;
        setMicEnabled(false);
        setMicError(
          name === "NotAllowedError" || name === "PermissionDeniedError"
            ? "Izin mikrofon ditolak. Aktifkan di pengaturan browser untuk ngobrol."
            : "Mikrofon tidak dapat diakses pada perangkat ini."
        );
      }
      return false;
    }

    micEnabledRef.current = false;
    setMicEnabled(false);
    return false;
  }, []);

  const captureFrame = useCallback(
    (quality = 0.86, light: LightAdjust = DEFAULT_LIGHT_ADJUST): string | null => {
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

      ctx.save();
      if (facingMode === "user") {
        // Mirror untuk kamera depan agar hasil sama seperti preview
        ctx.translate(cw, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(video, 0, 0, cw, ch);
      ctx.restore();

      // Hitung kecerahan & kontras per piksel (aman untuk Safari iOS)
      applyLightAdjustmentPixels(ctx, cw, ch, light);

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
    micEnabled,
    micAvailable,
    micError,
    toggleMic,
    startCamera,
    stopCamera,
    flipCamera,
    captureFrame,
  };
}
