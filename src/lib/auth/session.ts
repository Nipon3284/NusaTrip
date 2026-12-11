import crypto from "crypto";
import { cookies } from "next/headers";

function getSessionSecret(): string {
  const envSecret = process.env.SESSION_SECRET;
  if (envSecret && envSecret.trim().length >= 16) {
    return envSecret.trim();
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET wajib dikonfigurasi pada lingkungan produksi.");
  }
  return "nusatrip_dev_only_session_secret_do_not_use_in_prod";
}

export interface SessionPayload {
  employeeId: string;
  role: "admin";
  iat: number;
  exp: number;
}

export interface CustomerSessionPayload {
  userId: string;
  email: string;
  name: string;
  role: "pelanggan";
  iat: number;
  exp: number;
}

/**
 * Memvalidasi apakah cookie request saat ini memiliki sesi admin yang sah
 */
export async function checkAdminSession(): Promise<boolean> {
  try {
    const cookieStore = await cookies();
    const session = cookieStore.get("nusatrip_session");
    const { valid } = verifySessionToken(session?.value);
    return valid;
  } catch {
    return false;
  }
}

/**
 * Memvalidasi cookie sesi pelanggan (HttpOnly HMAC-SHA256)
 */
export async function getCustomerSession(): Promise<CustomerSessionPayload | null> {
  try {
    const cookieStore = await cookies();
    const session = cookieStore.get("nusatrip_customer_session");
    const { valid, payload } = verifyCustomerSessionToken(session?.value);
    return valid && payload ? payload : null;
  } catch {
    return null;
  }
}

/**
 * Membuat token sesi admin bertanda tangan kriptografis (HMAC-SHA256)
 */
export function createSessionToken(employeeId: string): string {
  const secret = getSessionSecret();
  const now = Math.floor(Date.now() / 1000);
  const payload: SessionPayload = {
    employeeId: employeeId.trim().toLowerCase(),
    role: "admin",
    iat: now,
    exp: now + 12 * 60 * 60, // 12 jam
  };

  const payloadB64 = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = crypto
    .createHmac("sha256", secret)
    .update(payloadB64)
    .digest("base64url");

  return `${payloadB64}.${signature}`;
}

/**
 * Membuat token sesi pelanggan bertanda tangan kriptografis (HMAC-SHA256)
 */
export function createCustomerSessionToken(user: {
  userId: string;
  email: string;
  name: string;
}): string {
  const secret = getSessionSecret();
  const now = Math.floor(Date.now() / 1000);
  const payload: CustomerSessionPayload = {
    userId: user.userId.trim(),
    email: user.email.trim().toLowerCase(),
    name: user.name.trim(),
    role: "pelanggan",
    iat: now,
    exp: now + 7 * 24 * 60 * 60, // 7 hari
  };

  const payloadB64 = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = crypto
    .createHmac("sha256", secret)
    .update(payloadB64)
    .digest("base64url");

  return `${payloadB64}.${signature}`;
}

function verifySignedToken<T extends { exp?: number }>(
  token: string | undefined | null
): { valid: boolean; payload?: T } {
  if (!token || typeof token !== "string" || !token.includes(".")) {
    return { valid: false };
  }

  const parts = token.split(".");
  if (parts.length !== 2) {
    return { valid: false };
  }

  const [payloadB64, signature] = parts;

  try {
    const secret = getSessionSecret();
    const expectedSignature = crypto
      .createHmac("sha256", secret)
      .update(payloadB64)
      .digest("base64url");

    const sigBuf = Buffer.from(signature);
    const expBuf = Buffer.from(expectedSignature);
    if (sigBuf.length !== expBuf.length) {
      return { valid: false };
    }

    const isSignatureValid = crypto.timingSafeEqual(sigBuf, expBuf);
    if (!isSignatureValid) {
      return { valid: false };
    }

    const payloadJson = Buffer.from(payloadB64, "base64url").toString("utf-8");
    const payload: T = JSON.parse(payloadJson);

    const now = Math.floor(Date.now() / 1000);
    if (payload.exp && payload.exp < now) {
      return { valid: false };
    }

    return { valid: true, payload };
  } catch {
    return { valid: false };
  }
}

export function verifySessionToken(token: string | undefined | null): {
  valid: boolean;
  payload?: SessionPayload;
} {
  const res = verifySignedToken<SessionPayload>(token);
  if (!res.valid || res.payload?.role !== "admin") return { valid: false };
  return res;
}

export function verifyCustomerSessionToken(token: string | undefined | null): {
  valid: boolean;
  payload?: CustomerSessionPayload;
} {
  const res = verifySignedToken<CustomerSessionPayload>(token);
  if (!res.valid || res.payload?.role !== "pelanggan") return { valid: false };
  return res;
}
