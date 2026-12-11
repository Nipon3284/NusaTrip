import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  createCustomerSessionToken,
  getCustomerSession,
} from "@/lib/auth/session";
import { getSystemGoogleClientId } from "@/lib/server/system-settings";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limiter";

export async function GET() {
  const session = await getCustomerSession();
  if (!session) {
    return NextResponse.json({ authenticated: false, user: null });
  }
  return NextResponse.json({
    authenticated: true,
    user: {
      id: session.userId,
      email: session.email,
      name: session.name,
    },
  });
}

export async function POST(request: Request) {
  try {
    const clientIp = getClientIp(request);
    const rateCheck = checkRateLimit(`cust-auth:${clientIp}`, { limit: 15, windowMs: 60000 });
    if (!rateCheck.allowed) {
      return NextResponse.json(
        {
          success: false,
          message: `Terlalu banyak percobaan login. Silakan tunggu ${rateCheck.resetSeconds} detik.`,
        },
        { status: 429 }
      );
    }

    const body = await request.json();
    const idToken = typeof body.idToken === "string" ? body.idToken.trim() : "";
    const accessToken = typeof body.accessToken === "string" ? body.accessToken.trim() : "";

    let verifiedEmail = "";
    let verifiedName = "";
    let verifiedPhoto = "";
    let verifiedSub = "";

    if (idToken) {
      const verifyRes = await fetch(
        `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`,
        { cache: "no-store" }
      );
      if (!verifyRes.ok) {
        return NextResponse.json(
          { success: false, message: "Token identitas Google tidak valid atau telah kedaluwarsa." },
          { status: 401 }
        );
      }

      const tokenInfo = await verifyRes.json();
      const configuredClientId = await getSystemGoogleClientId();
      if (configuredClientId && tokenInfo.aud && tokenInfo.aud !== configuredClientId) {
        return NextResponse.json(
          { success: false, message: "Audience token Google tidak sesuai dengan konfigurasi aplikasi." },
          { status: 401 }
        );
      }

      if (!tokenInfo.email || tokenInfo.email_verified === "false") {
        return NextResponse.json(
          { success: false, message: "Email akun Google belum terverifikasi." },
          { status: 401 }
        );
      }

      verifiedEmail = String(tokenInfo.email).toLowerCase();
      verifiedName = String(tokenInfo.name || verifiedEmail.split("@")[0]);
      verifiedPhoto = String(tokenInfo.picture || "");
      verifiedSub = String(tokenInfo.sub || "");
    } else if (accessToken) {
      const profileRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
        headers: { Authorization: `Bearer ${accessToken}` },
        cache: "no-store",
      });
      if (!profileRes.ok) {
        return NextResponse.json(
          { success: false, message: "Access token Google tidak valid atau telah kedaluwarsa." },
          { status: 401 }
        );
      }
      const profile = await profileRes.json();
      if (!profile.email || profile.email_verified === false) {
        return NextResponse.json(
          { success: false, message: "Email akun Google belum terverifikasi." },
          { status: 401 }
        );
      }
      verifiedEmail = String(profile.email).toLowerCase();
      verifiedName = String(profile.name || profile.given_name || verifiedEmail.split("@")[0]);
      verifiedPhoto = String(profile.picture || "");
      verifiedSub = String(profile.sub || "");
    } else {
      return NextResponse.json(
        { success: false, message: "Token otentikasi Google wajib disertakan." },
        { status: 400 }
      );
    }

    const userId = verifiedSub ? `usr-${verifiedSub.slice(0, 12)}` : `usr-${Date.now()}`;
    const signedToken = createCustomerSessionToken({
      userId,
      email: verifiedEmail,
      name: verifiedName,
    });

    const cookieStore = await cookies();
    cookieStore.set("nusatrip_customer_session", signedToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7, // 7 hari
    });

    return NextResponse.json({
      success: true,
      user: {
        id: userId,
        googleId: verifiedSub,
        email: verifiedEmail,
        name: verifiedName,
        photoUrl: verifiedPhoto,
      },
    });
  } catch {
    return NextResponse.json(
      { success: false, message: "Gagal memverifikasi sesi Google." },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  try {
    const cookieStore = await cookies();
    cookieStore.delete("nusatrip_customer_session");
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ success: false });
  }
}
