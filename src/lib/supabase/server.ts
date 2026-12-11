import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const supabaseUrl =
  process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const supabaseServerKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  "";

export const isSupabaseServerConfigured = (): boolean => {
  return Boolean(
    supabaseUrl &&
      supabaseServerKey &&
      !supabaseUrl.includes("placeholder-nusatrip")
  );
};

// Server-only Supabase client (uses Service Role Key when available, never bundled to browser)
export const supabaseServer: SupabaseClient | null = isSupabaseServerConfigured()
  ? createClient(supabaseUrl, supabaseServerKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    })
  : null;
