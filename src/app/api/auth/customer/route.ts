import crypto from "crypto";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  createCustomerSessionToken,
  getCustomerSession,
} from "@/lib/auth/session";
import { getSystemGoogleClientId } from "@/lib/server/system-settings";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limiter";
import { supabaseServer, isSupabaseServerConfigured } from "@/lib/supabase/server";

interface LocalCustomerAccount {
  id: string;
  email: string;
  name: string;
  institution?: string;
  phone?: string;
  passwordHash: string;
}

const memoryCustomers = new Map<string, LocalCustomerAccount>();

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const storedBuf = Buffer.from(keyHex, "hex");
    if (derived.length !== storedBuf.length) return false;
    return crypto.timingSafeEqual(derived, storedBuf);
  } catch {
    return false;
  }
}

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
    const action = typeof body.action === "string" ? body.action.trim() : "";
    const rawEmail = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    const rawName = typeof body.name === "string" ? body.name.trim() : "";
    const rawInstitution = typeof body.institution === "string" ? body.institution.trim() : "";
    const rawPhone = typeof body.phone === "string" ? body.phone.trim() : "";

    let verifiedId = "";
    let verifiedEmail = "";
    let verifiedName = "";
    let verifiedInstitution = "";
    let verifiedPhone = "";
    let verifiedPhoto = "";
    let verifiedSub = "";

    // Jalur 1: Registrasi / Login Email & Password (Sederhana & Terverifikasi di Server)
    if (action === "register" || action === "login") {
      if (!rawEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
        return NextResponse.json(
          { success: false, message: "Format alamat email tidak valid." },
          { status: 400 }
        );
      }
      if (!password || password.length < 6) {
        return NextResponse.json(
          { success: false, message: "Kata sandi minimal 6 karakter." },
          { status: 400 }
        );
      }

      if (action === "register") {
        if (isSupabaseServerConfigured() && supabaseServer) {
          const { data: existing } = await supabaseServer
            .from("tbl_pengguna")
            .select("id_pengguna")
            .eq("email", rawEmail)
            .maybeSingle();

          if (existing) {
            return NextResponse.json(
              { success: false, message: "Email ini sudah terdaftar. Silakan masuk menggunakan kata sandi Anda." },
              { status: 409 }
            );
          }

          const userId = `usr-${crypto.randomBytes(6).toString("hex")}`;
          const displayName = rawName || rawEmail.split("@")[0];
          const passwordHash = hashPassword(password);

          const { error: insertErr } = await supabaseServer.from("tbl_pengguna").insert({
            id_pengguna: userId,
            email: rawEmail,
            nama_lengkap: displayName,
            nomor_telepon: rawPhone || null,
            peran_pengguna: "pelanggan",
            nama_instansi: rawInstitution || null,
            password_hash: passwordHash,
          });

          if (insertErr) {
            return NextResponse.json(
              { success: false, message: "Gagal mendaftarkan akun ke database." },
              { status: 500 }
            );
          }

          verifiedId = userId;
          verifiedEmail = rawEmail;
          verifiedName = displayName;
          verifiedInstitution = rawInstitution;
          verifiedPhone = rawPhone;
        } else {
          if (memoryCustomers.has(rawEmail)) {
            return NextResponse.json(
              { success: false, message: "Email ini sudah terdaftar. Silakan masuk." },
              { status: 409 }
            );
          }
          const userId = `usr-${crypto.randomBytes(6).toString("hex")}`;
          const displayName = rawName || rawEmail.split("@")[0];
          memoryCustomers.set(rawEmail, {
            id: userId,
            email: rawEmail,
            name: displayName,
            institution: rawInstitution || undefined,
            phone: rawPhone || undefined,
            passwordHash: hashPassword(password),
          });
          verifiedId = userId;
          verifiedEmail = rawEmail;
          verifiedName = displayName;
          verifiedInstitution = rawInstitution;
          verifiedPhone = rawPhone;
        }
      } else {
        // action === "login"
        if (isSupabaseServerConfigured() && supabaseServer) {
          const { data: userRow } = await supabaseServer
            .from("tbl_pengguna")
            .select("id_pengguna, email, nama_lengkap, nama_instansi, nomor_telepon, password_hash")
            .eq("email", rawEmail)
            .maybeSingle();

          if (!userRow || !userRow.password_hash || !verifyPassword(password, userRow.password_hash)) {
            return NextResponse.json(
              { success: false, message: "Email atau kata sandi tidak sesuai." },
              { status: 401 }
            );
          }

          verifiedId = userRow.id_pengguna;
          verifiedEmail = userRow.email;
          verifiedName = userRow.nama_lengkap;
          verifiedInstitution = userRow.nama_instansi || "";
          verifiedPhone = userRow.nomor_telepon || "";
        } else {
          const localUser = memoryCustomers.get(rawEmail);
          if (!localUser || !verifyPassword(password, localUser.passwordHash)) {
            return NextResponse.json(
              { success: false, message: "Email atau kata sandi tidak sesuai." },
              { status: 401 }
            );
          }
          verifiedId = localUser.id;
          verifiedEmail = localUser.email;
          verifiedName = localUser.name;
          verifiedInstitution = localUser.institution || "";
          verifiedPhone = localUser.phone || "";
        }
      }
    } else {
      // Jalur 2: Token Google OAuth (jika Google Client ID dikonfigurasi)
      const idToken = typeof body.idToken === "string" ? body.idToken.trim() : "";
      const accessToken = typeof body.accessToken === "string" ? body.accessToken.trim() : "";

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
            { success: false, message: "Audience token Google tidak sesuai." },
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
        verifiedId = verifiedSub ? `usr-${verifiedSub.slice(0, 12)}` : `usr-${Date.now()}`;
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
        verifiedId = verifiedSub ? `usr-${verifiedSub.slice(0, 12)}` : `usr-${Date.now()}`;
      } else {
        return NextResponse.json(
          { success: false, message: "Silakan lengkapi email dan kata sandi." },
          { status: 400 }
        );
      }
    }

    const signedToken = createCustomerSessionToken({
      userId: verifiedId,
      email: verifiedEmail,
      name: verifiedName,
    });

    const cookieStore = await cookies();
    cookieStore.set("nusatrip_customer_session", signedToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return NextResponse.json({
      success: true,
      user: {
        id: verifiedId,
        googleId: verifiedSub || verifiedId,
        email: verifiedEmail,
        name: verifiedName,
        institution: verifiedInstitution,
        phone: verifiedPhone,
        photoUrl: verifiedPhoto,
      },
    });
  } catch {
    return NextResponse.json(
      { success: false, message: "Gagal memproses autentikasi pelanggan." },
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
