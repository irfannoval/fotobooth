const FALLBACK_ICE_SERVERS: RTCIceServer[] = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" },
];

export async function fetchIceServers(): Promise<{
  iceServers: RTCIceServer[];
  hasTurn: boolean;
}> {
  try {
    const res = await fetch("/api/turn", { cache: "no-store" });
    if (!res.ok) {
      return { iceServers: FALLBACK_ICE_SERVERS, hasTurn: false };
    }
    const data = (await res.json()) as {
      iceServers?: RTCIceServer[];
      hasTurn?: boolean;
    };
    if (!data.iceServers || data.iceServers.length === 0) {
      return { iceServers: FALLBACK_ICE_SERVERS, hasTurn: false };
    }
    return {
      iceServers: data.iceServers,
      hasTurn: Boolean(data.hasTurn),
    };
  } catch {
    return { iceServers: FALLBACK_ICE_SERVERS, hasTurn: false };
  }
}
