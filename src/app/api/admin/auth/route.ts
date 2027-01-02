import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";

export const dynamic = "force-dynamic";

const COOKIE_NAME = "fotobooth_admin_session";

function getExpectedToken(): string {
  const password = process.env.ADMIN_PASSWORD?.trim() || "admin123";
  return crypto
    .createHash("sha256")
    .update(`fotobooth-ldr::${password}`)
    .digest("hex");
}

function isAuthenticated(req: NextRequest): boolean {
  const token = req.cookies.get(COOKIE_NAME)?.value;
  if (!token) return false;
  return token === getExpectedToken();
}

export async function GET(req: NextRequest) {
  return NextResponse.json({
    authenticated: isAuthenticated(req),
    usingDefaultPassword: !process.env.ADMIN_PASSWORD?.trim(),
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { password?: string };
    const input = (body.password ?? "").trim();
    const expected = process.env.ADMIN_PASSWORD?.trim() || "admin123";

    if (!input || input !== expected) {
      return NextResponse.json(
        { error: "Password admin salah." },
        { status: 401 }
      );
    }

    const res = NextResponse.json({ authenticated: true });
    res.cookies.set(COOKIE_NAME, getExpectedToken(), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 12, // 12 jam
    });
    return res;
  } catch {
    return NextResponse.json(
      { error: "Permintaan tidak valid." },
      { status: 400 }
    );
  }
}

export async function DELETE() {
  const res = NextResponse.json({ authenticated: false });
  res.cookies.set(COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return res;
}
