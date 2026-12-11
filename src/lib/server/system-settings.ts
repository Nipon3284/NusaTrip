import { getDbSystemConfig, saveDbSystemConfig } from "@/lib/supabase/db";

// Global in-memory cache across API requests in Node runtime
declare global {
  // eslint-disable-next-line no-var
  var __NUSATRIP_MAPS_KEY: string | undefined;
  // eslint-disable-next-line no-var
  var __NUSATRIP_GOOGLE_CLIENT_ID: string | undefined;
  // eslint-disable-next-line no-var
  var __NUSATRIP_HERO_SETTINGS: string | undefined;
}

const SAFE_CONFIG_TOKEN_REGEX = /^[A-Za-z0-9._:-]+$/;

export function isValidConfigToken(val: string): boolean {
  if (!val) return true; // allow empty for clear/delete
  return val.length <= 256 && SAFE_CONFIG_TOKEN_REGEX.test(val);
}

/**
 * Membaca Google Maps API Key dari Environment, In-Memory Cache, atau Supabase DB.
 * Tidak lagi menyimpan fallback key hardcoded di kode sumber.
 */
export async function getSystemMapsKey(): Promise<string> {
  if (globalThis.__NUSATRIP_MAPS_KEY !== undefined) {
    return globalThis.__NUSATRIP_MAPS_KEY;
  }

  try {
    const dbKey = await getDbSystemConfig("google_maps_api_key");
    if (dbKey && dbKey.trim() && !dbKey.includes("...")) {
      const trimmed = dbKey.trim();
      globalThis.__NUSATRIP_MAPS_KEY = trimmed;
      return trimmed;
    }
  } catch {
    // Abaikan jika database belum terhubung
  }

  const envKey =
    process.env.GOOGLE_MAPS_API_KEY ||
    process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ||
    "";
  if (envKey && envKey.trim().length > 5 && !envKey.includes("...")) {
    globalThis.__NUSATRIP_MAPS_KEY = envKey.trim();
    return envKey.trim();
  }

  return "";
}

/**
 * Menyimpan Google Maps API Key ke In-Memory Cache dan Supabase DB.
 * Tidak menulis ke .env.local untuk mencegah Environment File Injection & error read-only serverless.
 */
export async function saveSystemMapsKey(newKey: string): Promise<boolean> {
  const trimmedKey = newKey.trim();
  if (!isValidConfigToken(trimmedKey)) {
    throw new Error("Format Google Maps API Key tidak valid.");
  }

  globalThis.__NUSATRIP_MAPS_KEY = trimmedKey;

  try {
    await saveDbSystemConfig(
      "google_maps_api_key",
      trimmedKey,
      "Google Maps Platform API Key tersinkronisasi antar perangkat"
    );
  } catch (err) {
    console.warn("Gagal menyimpan google_maps_api_key ke Supabase:", err);
  }

  return true;
}

/**
 * Membaca Google OAuth Client ID dari Environment, In-Memory Cache, atau Supabase DB.
 */
export async function getSystemGoogleClientId(): Promise<string> {
  if (globalThis.__NUSATRIP_GOOGLE_CLIENT_ID !== undefined) {
    return globalThis.__NUSATRIP_GOOGLE_CLIENT_ID;
  }

  try {
    const dbKey = await getDbSystemConfig("google_client_id");
    if (dbKey && dbKey.trim() && !dbKey.includes("...")) {
      const trimmed = dbKey.trim();
      globalThis.__NUSATRIP_GOOGLE_CLIENT_ID = trimmed;
      return trimmed;
    }
  } catch {
    // Abaikan
  }

  const envKey =
    process.env.GOOGLE_CLIENT_ID ||
    process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ||
    "";
  if (envKey && envKey.trim().length > 5 && !envKey.includes("...")) {
    globalThis.__NUSATRIP_GOOGLE_CLIENT_ID = envKey.trim();
    return envKey.trim();
  }

  return "";
}

/**
 * Menyimpan Google OAuth Client ID ke konfigurasi sistem (Database + Memory).
 */
export async function saveSystemGoogleClientId(newClientId: string): Promise<boolean> {
  const trimmed = newClientId.trim();
  if (!isValidConfigToken(trimmed)) {
    throw new Error("Format Google Client ID tidak valid.");
  }

  globalThis.__NUSATRIP_GOOGLE_CLIENT_ID = trimmed;

  try {
    await saveDbSystemConfig(
      "google_client_id",
      trimmed,
      "Google OAuth 2.0 Web Client ID untuk login Google SSO resmi"
    );
  } catch (err) {
    console.warn("Gagal menyimpan google_client_id ke Supabase:", err);
  }

  return true;
}

/**
 * Membaca pengaturan Hero Background Beranda dari Database / Memory
 */
export async function getSystemHeroSettings(): Promise<Record<string, unknown> | null> {
  if (globalThis.__NUSATRIP_HERO_SETTINGS) {
    try {
      return JSON.parse(globalThis.__NUSATRIP_HERO_SETTINGS);
    } catch {
      // Abaikan
    }
  }

  try {
    const dbVal = await getDbSystemConfig("nusatrip_hero_settings");
    if (dbVal) {
      globalThis.__NUSATRIP_HERO_SETTINGS = dbVal;
      return JSON.parse(dbVal);
    }
  } catch {
    // Abaikan
  }

  return null;
}

/**
 * Menyimpan pengaturan Hero Background Beranda ke Database + Memory
 */
export async function saveSystemHeroSettings(
  settings: Record<string, unknown>
): Promise<boolean> {
  const serialized = JSON.stringify(settings);
  globalThis.__NUSATRIP_HERO_SETTINGS = serialized;

  try {
    await saveDbSystemConfig(
      "nusatrip_hero_settings",
      serialized,
      "Pengaturan gambar latar, gradasi, dan opasitas Hero Beranda"
    );
  } catch (err) {
    console.warn("Gagal menyimpan nusatrip_hero_settings ke Supabase:", err);
  }

  return true;
}
