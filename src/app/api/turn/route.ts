import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const iceServers: RTCIceServer[] = [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
  ];

  const turnUrls = process.env.TURN_URLS?.split(",")
    .map((u) => u.trim())
    .filter(Boolean);
  const turnUsername = process.env.TURN_USERNAME?.trim();
  const turnCredential = process.env.TURN_CREDENTIAL?.trim();

  if (turnUrls && turnUrls.length > 0 && turnUsername && turnCredential) {
    iceServers.push({
      urls: turnUrls,
      username: turnUsername,
      credential: turnCredential,
    });
  }

  return NextResponse.json(
    {
      iceServers,
      hasTurn: Boolean(
        turnUrls && turnUrls.length > 0 && turnUsername && turnCredential
      ),
    },
    {
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    }
  );
}
