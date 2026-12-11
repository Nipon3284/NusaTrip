import crypto from "crypto";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createSessionToken, verifySessionToken } from "@/lib/auth/session";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limiter";
import { AdminLoginSchema } from "@/lib/security/schemas";

function safeCompare(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function GET() {
  try {
    const cookieStore = await cookies();
    const session = cookieStore.get("nusatrip_session");
    const { valid } = verifySessionToken(session?.value);
    return NextResponse.json({ authenticated: valid });
  } catch {
    return NextResponse.json({ authenticated: false });
  }
}

export async function POST(request: Request) {
  try {
    const clientIp = getClientIp(request);
    const rateCheck = checkRateLimit(`auth:${clientIp}`, { limit: 5, windowMs: 60000 });
    if (!rateCheck.allowed) {
      return NextResponse.json(
        {
          success: false,
          message: `Terlalu banyak percobaan login. Silakan coba lagi dalam ${rateCheck.resetSeconds} detik.`,
        },
        { status: 429 }
      );
    }

    const adminId =
      process.env.ADMIN_ID || (process.env.NODE_ENV === "production" ? "" : "admin");
    const adminPin =
      process.env.ADMIN_PIN || (process.env.NODE_ENV === "production" ? "" : "123456");

    if (!adminId || !adminPin) {
      return NextResponse.json(
        { success: false, message: "Konfigurasi kredensial admin server belum lengkap." },
        { status: 503 }
      );
    }

    const rawBody = await request.json();
    const parseResult = AdminLoginSchema.safeParse(rawBody);
    if (!parseResult.success) {
      return NextResponse.json(
        { success: false, message: "Format ID atau PIN tidak valid" },
        { status: 400 }
      );
    }

    const { employeeId, secretPin } = parseResult.data;

    if (
      safeCompare(employeeId.toLowerCase(), adminId.toLowerCase()) &&
      safeCompare(secretPin, adminPin)
    ) {
      const signedToken = createSessionToken(employeeId);
      const cookieStore = await cookies();
      cookieStore.set("nusatrip_session", signedToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 12,
      });
      return NextResponse.json({ success: true, message: "Otorisasi berhasil" });
    }

    return NextResponse.json(
      { success: false, message: "ID Pegawai atau PIN Otorisasi tidak valid" },
      { status: 401 }
    );
  } catch {
    return NextResponse.json(
      { success: false, message: "Permintaan tidak valid" },
      { status: 400 }
    );
  }
}

export async function DELETE() {
  try {
    const cookieStore = await cookies();
    cookieStore.delete("nusatrip_session");
    return NextResponse.json({ success: true, message: "Sesi telah ditutup" });
  } catch {
    return NextResponse.json({ success: false });
  }
}
