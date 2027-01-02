"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type Peer from "peerjs";
import type { DataConnection, MediaConnection } from "peerjs";
import { fetchIceServers } from "@/lib/iceServers";
import type { PeerMessage, PeerRole } from "@/types/booth";

export type PeerConnectionState =
  | "idle"
  | "connecting"
  | "waiting"
  | "connected"
  | "room-full"
  | "disconnected"
  | "error";

interface UsePeerRoomOptions {
  roomId: string;
  role: PeerRole;
  localStream: MediaStream | null;
  enabled: boolean;
  onMessage: (msg: PeerMessage) => void;
}

function getHostPeerId(roomId: string): string {
  const safe = roomId.toLowerCase().replace(/[^a-z0-9_-]/g, "");
  return `fotobooth-ldr-${safe}-host`;
}

export function usePeerRoom({
  roomId,
  role,
  localStream,
  enabled,
  onMessage,
}: UsePeerRoomOptions) {
  const [state, setState] = useState<PeerConnectionState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [latencyMs, setLatencyMs] = useState<number>(80);
  const [hasTurn, setHasTurn] = useState<boolean>(false);
  const [retryToken, setRetryToken] = useState(0);

  const peerRef = useRef<Peer | null>(null);
  const dataConnRef = useRef<DataConnection | null>(null);
  const mediaConnRef = useRef<MediaConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(localStream);
  const onMessageRef = useRef(onMessage);
  const calledStreamIdRef = useRef<string | null>(null);
  const roleRef = useRef<PeerRole>(role);

  useEffect(() => {
    localStreamRef.current = localStream;
  }, [localStream]);

  useEffect(() => {
    onMessageRef.current = onMessage;
  }, [onMessage]);

  useEffect(() => {
    roleRef.current = role;
  }, [role]);

  const sendMessage = useCallback((msg: PeerMessage): boolean => {
    const conn = dataConnRef.current;
    if (!conn || !conn.open) return false;
    try {
      conn.send(msg);
      return true;
    } catch (err) {
      console.warn("Gagal mengirim pesan PeerJS:", err);
      return false;
    }
  }, []);

  // Ganti track video dan audio pada MediaConnection aktif (saat flip kamera / mic berubah) tanpa memutus panggilan
  const syncLocalStreamToCall = useCallback((stream: MediaStream) => {
    const call = mediaConnRef.current;
    if (!call) return false;
    const pc = call.peerConnection;
    if (!pc || pc.connectionState === "closed" || pc.connectionState === "failed") {
      return false;
    }

    const senders = pc.getSenders();
    let replaced = false;

    const newVideoTrack = stream.getVideoTracks()[0];
    if (newVideoTrack) {
      const videoSender = senders.find(
        (s) => s.track && s.track.kind === "video"
      );
      if (videoSender) {
        if (videoSender.track !== newVideoTrack) {
          videoSender.replaceTrack(newVideoTrack).catch(() => undefined);
        }
        replaced = true;
      }
    }

    const newAudioTrack = stream.getAudioTracks()[0];
    if (newAudioTrack) {
      const audioSender = senders.find(
        (s) => s.track && s.track.kind === "audio"
      );
      if (audioSender) {
        if (audioSender.track !== newAudioTrack) {
          audioSender.replaceTrack(newAudioTrack).catch(() => undefined);
        }
      }
    }

    return replaced;
  }, []);

  // Hanya host yang menginisiasi panggilan media agar tidak terjadi double-call / tabrakan
  const initiateMediaCall = useCallback(
    (partnerPeerId: string, stream: MediaStream) => {
      const peer = peerRef.current;
      if (!peer || peer.destroyed || peer.disconnected) return;

      // Coba replace track jika panggilan sudah hidup
      if (mediaConnRef.current && syncLocalStreamToCall(stream)) {
        calledStreamIdRef.current = stream.id;
        return;
      }

      if (calledStreamIdRef.current === stream.id && mediaConnRef.current) {
        return;
      }

      if (mediaConnRef.current) {
        try {
          mediaConnRef.current.close();
        } catch {
          // ignore
        }
        mediaConnRef.current = null;
      }

      try {
        const call = peer.call(partnerPeerId, stream);
        if (!call) return;
        mediaConnRef.current = call;
        calledStreamIdRef.current = stream.id;

        call.on("stream", (incoming) => {
          setRemoteStream(incoming);
        });
        call.on("close", () => {
          if (mediaConnRef.current === call) {
            mediaConnRef.current = null;
            calledStreamIdRef.current = null;
            setRemoteStream(null);
          }
        });
        call.on("error", () => {
          if (mediaConnRef.current === call) {
            mediaConnRef.current = null;
            calledStreamIdRef.current = null;
          }
        });
      } catch (err) {
        console.warn("Gagal memulai panggilan video:", err);
      }
    },
    [syncLocalStreamToCall]
  );

  // Sinkronkan localStream ketika kamera baru siap atau user flip kamera
  useEffect(() => {
    if (!localStream || state !== "connected") return;

    // Jika sudah ada panggilan aktif, cukup ganti video track tanpa memutus koneksi
    if (mediaConnRef.current && syncLocalStreamToCall(localStream)) {
      calledStreamIdRef.current = localStream.id;
      return;
    }

    // Jika belum ada panggilan dan kita adalah host, mulai panggilan video
    if (
      roleRef.current === "host" &&
      dataConnRef.current?.open &&
      dataConnRef.current.peer
    ) {
      initiateMediaCall(dataConnRef.current.peer, localStream);
    }
  }, [localStream, state, initiateMediaCall, syncLocalStreamToCall]);

  const reconnect = useCallback(() => {
    setError(null);
    setRetryToken((t) => t + 1);
  }, []);

  useEffect(() => {
    if (!enabled || !roomId) return;

    let cancelled = false;
    let pingInterval: ReturnType<typeof setInterval> | null = null;
    let signalingReconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let guestRetryTimer: ReturnType<typeof setTimeout> | null = null;
    let guestRetryCount = 0;
    let signalingRetryCount = 0;

    const hostPeerId = getHostPeerId(roomId);

    const clearTimers = () => {
      if (pingInterval) {
        clearInterval(pingInterval);
        pingInterval = null;
      }
      if (signalingReconnectTimer) {
        clearTimeout(signalingReconnectTimer);
        signalingReconnectTimer = null;
      }
      if (guestRetryTimer) {
        clearTimeout(guestRetryTimer);
        guestRetryTimer = null;
      }
    };

    const scheduleGuestConnect = (peer: Peer, delayMs: number) => {
      if (cancelled || role !== "guest") return;
      if (guestRetryTimer) clearTimeout(guestRetryTimer);
      if (guestRetryCount >= 10) {
        setState("disconnected");
        setError(
          "Tidak bisa tersambung ke pembuat room. Pastikan pasangan masih membuka halaman room lalu tekan Sambung Ulang."
        );
        return;
      }
      guestRetryCount++;
      guestRetryTimer = setTimeout(() => {
        if (cancelled || peer.destroyed || peer.disconnected) return;
        if (dataConnRef.current?.open) return;
        try {
          const conn = peer.connect(hostPeerId, { reliable: true });
          bindDataConn(peer, conn);
        } catch {
          scheduleGuestConnect(peer, Math.min(5000, delayMs * 1.4));
        }
      }, delayMs);
    };

    const bindDataConn = (peer: Peer, conn: DataConnection) => {
      // Tutup koneksi lama hanya jika berbeda dan sudah mati
      if (dataConnRef.current && dataConnRef.current !== conn) {
        try {
          dataConnRef.current.close();
        } catch {
          // ignore
        }
      }
      dataConnRef.current = conn;

      conn.on("open", () => {
        if (cancelled) return;
        guestRetryCount = 0;
        setState("connected");
        setError(null);

        // Hanya host yang menelepon stream video untuk mencegah tabrakan / glare
        if (role === "host" && localStreamRef.current) {
          initiateMediaCall(conn.peer, localStreamRef.current);
        }

        // Keepalive ping berkala tiap 5 detik agar koneksi P2P & NAT tetap hangat
        if (pingInterval) clearInterval(pingInterval);
        pingInterval = setInterval(() => {
          if (conn.open) {
            try {
              conn.send({ type: "PING", t0: Date.now() } satisfies PeerMessage);
            } catch {
              // ignore transient send error
            }
          }
        }, 5000);
      });

      conn.on("data", (raw) => {
        if (cancelled) return;
        const msg = raw as PeerMessage;
        if (!msg || typeof msg !== "object" || !("type" in msg)) return;

        if (msg.type === "PING") {
          try {
            if (conn.open) {
              conn.send({
                type: "PONG",
                t0: msg.t0,
                t1: Date.now(),
              } satisfies PeerMessage);
            }
          } catch {
            // ignore
          }
          return;
        }

        if (msg.type === "PONG") {
          const rtt = Math.max(10, Date.now() - msg.t0);
          setLatencyMs(Math.round(rtt / 2));
          return;
        }

        if (msg.type === "ROOM_FULL") {
          setState("room-full");
          setError("Room ini sudah terisi 2 orang.");
          conn.close();
          return;
        }

        onMessageRef.current(msg);
      });

      conn.on("close", () => {
        if (cancelled) return;
        if (dataConnRef.current !== conn) return;
        if (pingInterval) {
          clearInterval(pingInterval);
          pingInterval = null;
        }
        dataConnRef.current = null;
        calledStreamIdRef.current = null;
        if (mediaConnRef.current) {
          try {
            mediaConnRef.current.close();
          } catch {
            // ignore
          }
          mediaConnRef.current = null;
        }
        setRemoteStream(null);

        if (role === "host") {
          // Host kembali ke mode menunggu agar pasangan bisa masuk kembali tanpa buat room baru
          setState((prev) => (prev === "room-full" ? prev : "waiting"));
        } else {
          setState((prev) => (prev === "room-full" ? prev : "connecting"));
          scheduleGuestConnect(peer, 1500);
        }
      });

      conn.on("error", () => {
        if (cancelled) return;
        // Biarkan handler 'close' yang mengatur retry agar tidak memicu UI error palsu saat transisi
        console.warn("PeerJS data connection warning");
      });
    };

    const setup = async () => {
      setState("connecting");
      setError(null);

      const [{ default: PeerClass }, { iceServers, hasTurn: turnAvailable }] =
        await Promise.all([import("peerjs"), fetchIceServers()]);

      if (cancelled) return;
      setHasTurn(turnAvailable);

      const myId =
        role === "host"
          ? hostPeerId
          : `${hostPeerId}-g-${Math.random().toString(36).slice(2, 7)}`;

      const peer = new PeerClass(myId, {
        config: {
          iceServers,
          iceCandidatePoolSize: 4,
        },
        debug: 0,
      });

      peerRef.current = peer;

      peer.on("open", () => {
        if (cancelled) return;
        signalingRetryCount = 0;

        if (role === "host") {
          // Jangan timpa state jika data connection P2P sudah terlanjur tersambung
          if (!dataConnRef.current?.open) {
            setState("waiting");
          }
        } else {
          if (!dataConnRef.current?.open) {
            const conn = peer.connect(hostPeerId, { reliable: true });
            bindDataConn(peer, conn);
          }
        }
      });

      peer.on("connection", (incoming) => {
        if (cancelled) return;
        // Batasi 1 room maksimal 2 orang (host + 1 guest)
        if (
          dataConnRef.current &&
          dataConnRef.current.open &&
          dataConnRef.current.peer !== incoming.peer
        ) {
          incoming.on("open", () => {
            try {
              incoming.send({ type: "ROOM_FULL" } satisfies PeerMessage);
            } catch {
              // ignore
            }
            setTimeout(() => incoming.close(), 250);
          });
          return;
        }
        bindDataConn(peer, incoming);
      });

      peer.on("call", (call) => {
        if (cancelled) return;
        if (mediaConnRef.current && mediaConnRef.current !== call) {
          try {
            mediaConnRef.current.close();
          } catch {
            // ignore
          }
        }
        mediaConnRef.current = call;

        try {
          if (localStreamRef.current) {
            call.answer(localStreamRef.current);
            calledStreamIdRef.current = localStreamRef.current.id;
          } else {
            call.answer();
          }
        } catch {
          // ignore
        }

        call.on("stream", (incoming) => {
          if (!cancelled) setRemoteStream(incoming);
        });
        call.on("close", () => {
          if (!cancelled && mediaConnRef.current === call) {
            mediaConnRef.current = null;
            calledStreamIdRef.current = null;
            setRemoteStream(null);
          }
        });
      });

      peer.on("error", (err: { type?: string; message?: string }) => {
        if (cancelled) return;
        if (err.type === "peer-unavailable") {
          // Host mungkin baru reload / signaling belum siap -> retry diam-diam
          if (role === "guest" && !dataConnRef.current?.open) {
            setState("connecting");
            scheduleGuestConnect(peer, Math.min(4000, 1200 + guestRetryCount * 500));
          }
          return;
        }

        if (err.type === "unavailable-id") {
          setState("error");
          setError(
            "Room ini sedang aktif di tab atau perangkat lain. Coba buat room baru."
          );
          return;
        }

        if (err.type === "network" || err.type === "server-error") {
          // PENTING: Jangan putuskan status 'connected' jika saluran P2P langsung masih hidup!
          if (dataConnRef.current?.open) return;
          setState("error");
          setError(
            "Koneksi ke server signaling terganggu. Tekan Sambung Ulang jika belum terhubung."
          );
          return;
        }

        if (!dataConnRef.current?.open) {
          setState("error");
          setError("Terjadi gangguan koneksi WebRTC. Coba tekan Sambung Ulang.");
        }
      });

      // PENTING: 'disconnected' di PeerJS hanya berarti WebSocket signaling terputus sementara.
      // Saluran video & data WebRTC P2P yang sudah terbuka TETAP HIDUP!
      // Jadi kita cukup reconnect signaling di latar belakang tanpa mematikan tombol/kamera.
      peer.on("disconnected", () => {
        if (cancelled || peer.destroyed) return;
        if (signalingRetryCount >= 12) return;

        signalingRetryCount++;
        const delay = Math.min(6000, 1000 * signalingRetryCount);
        if (signalingReconnectTimer) clearTimeout(signalingReconnectTimer);
        signalingReconnectTimer = setTimeout(() => {
          if (cancelled || peer.destroyed || !peer.disconnected) return;
          try {
            peer.reconnect();
          } catch {
            // ignore
          }
        }, delay);
      });
    };

    setup();

    return () => {
      cancelled = true;
      clearTimers();
      calledStreamIdRef.current = null;
      if (mediaConnRef.current) {
        try {
          mediaConnRef.current.close();
        } catch {
          // ignore
        }
        mediaConnRef.current = null;
      }
      if (dataConnRef.current) {
        try {
          dataConnRef.current.close();
        } catch {
          // ignore
        }
        dataConnRef.current = null;
      }
      if (peerRef.current) {
        try {
          peerRef.current.destroy();
        } catch {
          // ignore
        }
        peerRef.current = null;
      }
      setRemoteStream(null);
    };
  }, [roomId, role, enabled, retryToken, initiateMediaCall]);

  return {
    state,
    error,
    remoteStream,
    latencyMs,
    hasTurn,
    sendMessage,
    reconnect,
  };
}
