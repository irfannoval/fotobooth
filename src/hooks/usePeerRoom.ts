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

  const peerRef = useRef<Peer | null>(null);
  const dataConnRef = useRef<DataConnection | null>(null);
  const mediaConnRef = useRef<MediaConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(localStream);
  const onMessageRef = useRef(onMessage);

  useEffect(() => {
    localStreamRef.current = localStream;
  }, [localStream]);

  useEffect(() => {
    onMessageRef.current = onMessage;
  }, [onMessage]);

  const sendMessage = useCallback((msg: PeerMessage): boolean => {
    const conn = dataConnRef.current;
    if (conn && conn.open) {
      conn.send(msg);
      return true;
    }
    return false;
  }, []);

  // Kirim stream kamera begitu localStream siap & pasangan sudah terhubung
  const callPartner = useCallback(
    (partnerPeerId: string, stream: MediaStream) => {
      const peer = peerRef.current;
      if (!peer || peer.destroyed) return;
      if (mediaConnRef.current) {
        try {
          mediaConnRef.current.close();
        } catch {
          // ignore
        }
      }
      const call = peer.call(partnerPeerId, stream);
      if (!call) return;
      mediaConnRef.current = call;
      call.on("stream", (incoming) => {
        setRemoteStream(incoming);
      });
      call.on("close", () => {
        setRemoteStream(null);
      });
    },
    []
  );

  useEffect(() => {
    if (
      localStream &&
      state === "connected" &&
      dataConnRef.current?.open &&
      dataConnRef.current.peer
    ) {
      callPartner(dataConnRef.current.peer, localStream);
    }
  }, [localStream, state, callPartner]);

  useEffect(() => {
    if (!enabled || !roomId) return;

    let cancelled = false;
    let pingInterval: ReturnType<typeof setInterval> | null = null;
    const hostPeerId = getHostPeerId(roomId);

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
        config: { iceServers },
        debug: 0,
      });

      peerRef.current = peer;

      const bindDataConn = (conn: DataConnection) => {
        dataConnRef.current = conn;

        conn.on("open", () => {
          if (cancelled) return;
          setState("connected");
          setError(null);

          // Jika kamera lokal sudah siap, langsung kirim video
          if (localStreamRef.current) {
            callPartner(conn.peer, localStreamRef.current);
          }

          // Ping berkala untuk mengukur delay jaringan
          if (pingInterval) clearInterval(pingInterval);
          pingInterval = setInterval(() => {
            if (conn.open) {
              conn.send({ type: "PING", t0: Date.now() } satisfies PeerMessage);
            }
          }, 4000);
        });

        conn.on("data", (raw) => {
          if (cancelled) return;
          const msg = raw as PeerMessage;
          if (!msg || typeof msg !== "object" || !("type" in msg)) return;

          if (msg.type === "PING") {
            conn.send({
              type: "PONG",
              t0: msg.t0,
              t1: Date.now(),
            } satisfies PeerMessage);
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
          if (pingInterval) clearInterval(pingInterval);
          dataConnRef.current = null;
          setRemoteStream(null);
          setState((prev) => (prev === "room-full" ? prev : "disconnected"));
        });

        conn.on("error", () => {
          if (cancelled) return;
          setError("Koneksi dengan pasangan terganggu. Coba muat ulang.");
        });
      };

      peer.on("open", () => {
        if (cancelled) return;
        if (role === "host") {
          setState("waiting");
        } else {
          const conn = peer.connect(hostPeerId, { reliable: true });
          bindDataConn(conn);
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
            incoming.send({ type: "ROOM_FULL" } satisfies PeerMessage);
            setTimeout(() => incoming.close(), 250);
          });
          return;
        }
        bindDataConn(incoming);
      });

      peer.on("call", (call) => {
        if (cancelled) return;
        mediaConnRef.current = call;
        if (localStreamRef.current) {
          call.answer(localStreamRef.current);
        } else {
          call.answer();
        }
        call.on("stream", (incoming) => {
          if (!cancelled) setRemoteStream(incoming);
        });
        call.on("close", () => {
          if (!cancelled) setRemoteStream(null);
        });
      });

      peer.on("error", (err: { type?: string; message?: string }) => {
        if (cancelled) return;
        if (err.type === "peer-unavailable") {
          setState("waiting");
          setError(
            "Pembuat room belum online atau link salah. Minta pasangan membuka room terlebih dahulu."
          );
        } else if (err.type === "unavailable-id") {
          setState("error");
          setError(
            "Room ini sedang aktif di tab atau perangkat lain. Coba buat room baru."
          );
        } else if (err.type === "network" || err.type === "server-error") {
          setState("error");
          setError(
            "Koneksi ke server signaling terputus. Periksa internet kamu lalu coba lagi."
          );
        } else {
          setState("error");
          setError("Terjadi gangguan koneksi WebRTC. Coba muat ulang halaman.");
        }
      });

      peer.on("disconnected", () => {
        if (cancelled) return;
        setState((prev) => (prev === "room-full" ? prev : "disconnected"));
      });
    };

    setup();

    return () => {
      cancelled = true;
      if (pingInterval) clearInterval(pingInterval);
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
  }, [roomId, role, enabled, callPartner]);

  return {
    state,
    error,
    remoteStream,
    latencyMs,
    hasTurn,
    sendMessage,
  };
}
