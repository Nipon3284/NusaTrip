"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck, AlertCircle, Lock, CheckCircle2 } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { loginWithGoogle, type CustomerUser } from "@/lib/data/tour-store";
import { auth, googleProvider } from "@/lib/firebase/config";
import { signInWithPopup } from "firebase/auth";

export interface GoogleSSOModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (user: CustomerUser) => void;
  initialMode?: "masuk" | "daftar";
  initialStep?: 1 | 2;
}

/* ds-allow-hardcode:start - Official Google Brand SVG icon specification */
export function GoogleGIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
        fill="#4285F4"
      />
      <path
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        fill="#34A853"
      />
      <path
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
        fill="#FBBC05"
      />
      <path
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
        fill="#EA4335"
      />
    </svg>
  );
}
/* ds-allow-hardcode:end */

export function GoogleSSOModal({
  isOpen,
  onClose,
  onSuccess,
  initialMode = "masuk",
}: GoogleSSOModalProps) {
  const router = useRouter();
  const [googleClientId, setGoogleClientId] = useState<string>("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/settings/google-auth", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.clientId) {
          setGoogleClientId(data.clientId);
        }
      })
      .catch(() => {
        const envId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "";
        if (envId) setGoogleClientId(envId);
      });
  }, []);

  useEffect(() => {
    setErrorMessage(null);
  }, [isOpen, initialMode]);

  useEffect(() => {
    const handleOAuthMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (event.data && event.data.type === "GOOGLE_AUTH_SUCCESS") {
        const payload = event.data.payload;
        if (payload && payload.email) {
          const loggedIn = loginWithGoogle({
            email: payload.email,
            name: payload.name,
            photoUrl: payload.photoUrl,
            googleId: payload.googleId,
            uid: payload.uid,
            isProfileComplete: false,
          });
          onClose();
          if (onSuccess && loggedIn) onSuccess(loggedIn);
          router.push("/pelanggan");
        }
      }
    };

    window.addEventListener("message", handleOAuthMessage);
    return () => window.removeEventListener("message", handleOAuthMessage);
  }, [onClose, onSuccess, router]);

  const handleGoogleLogin = async () => {
    setIsLoading(true);
    setErrorMessage(null);

    // 1. Google OAuth 2.0 Official Popup (verifikasi token dilakukan di /api/auth/customer)
    const effectiveClientId = googleClientId || process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "";
    if (effectiveClientId && effectiveClientId.length > 20 && !effectiveClientId.includes("...")) {
      try {
        const redirectUri = `${window.location.origin}/auth/google/callback`;
        const scope = "openid profile email";
        const nonce = crypto.randomUUID ? crypto.randomUUID() : String(Date.now());
        const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${encodeURIComponent(
          effectiveClientId
        )}&redirect_uri=${encodeURIComponent(
          redirectUri
        )}&response_type=token%20id_token&scope=${encodeURIComponent(
          scope
        )}&nonce=${encodeURIComponent(nonce)}&prompt=select_account&display=popup`;

        const width = 500;
        const height = 620;
        const left = window.screenX + (window.outerWidth - width) / 2;
        const top = window.screenY + (window.outerHeight - height) / 2;

        const popup = window.open(
          authUrl,
          "GoogleSignInPopup",
          `width=${width},height=${height},left=${left},top=${top},status=no,toolbar=no,menubar=no,location=yes`
        );

        if (popup) {
          setIsLoading(false);
          return;
        }
        setErrorMessage("Jendela popup Google diblokir peramban. Izinkan popup untuk melanjutkan.");
        setIsLoading(false);
        return;
      } catch {
        setErrorMessage("Gagal membuka jendela otentikasi Google.");
        setIsLoading(false);
        return;
      }
    }

    // 2. Fallback resmi: Firebase Google Auth (verifikasi ID token ke server)
    const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
    if (apiKey && !apiKey.startsWith("AIzaSyDemo") && apiKey.length > 20) {
      try {
        const result = await signInWithPopup(auth, googleProvider);
        const firebaseUser = result.user;
        const idToken = await firebaseUser.getIdToken();

        const verifyRes = await fetch("/api/auth/customer", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ idToken }),
        });

        const data = await verifyRes.json();
        if (!verifyRes.ok || !data.success || !data.user) {
          setErrorMessage(data.message || "Verifikasi sesi Google di server gagal.");
          setIsLoading(false);
          return;
        }

        const loggedIn = loginWithGoogle({
          email: data.user.email,
          name: data.user.name,
          photoUrl: data.user.photoUrl,
          googleId: data.user.googleId,
          uid: data.user.id,
          isProfileComplete: false,
        });
        onClose();
        if (onSuccess && loggedIn) onSuccess(loggedIn);
        router.push("/pelanggan");
        setIsLoading(false);
        return;
      } catch {
        setErrorMessage("Login Google dibatalkan atau gagal terhubung ke layanan Firebase.");
        setIsLoading(false);
        return;
      }
    }

    setErrorMessage(
      "Google OAuth Client ID belum dikonfigurasi oleh Admin pada lingkungan server ini. Hubungi administrator NusaTrip untuk mengaktifkan Google SSO."
    );
    setIsLoading(false);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={initialMode === "daftar" ? "Daftar dengan Akun Google" : "Masuk Akun Pelanggan NusaTrip"}
      maxWidth="md"
    >
      <div className="space-y-4 text-xs">
        {errorMessage && (
          <div className="p-3 rounded-xl bg-[var(--status-danger-subtle)] border border-[var(--status-danger)] text-[var(--status-danger-text)] text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-[var(--status-danger)] shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}

        <div className="p-4 rounded-2xl bg-[var(--surface-page)] border border-[var(--border-subtle)] space-y-2.5">
          <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400 font-bold">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>Single Sign-On (SSO) Resmi Akun Google</span>
          </div>
          <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
            Demi keamanan data rombongan, dokumen SPK kru, dan transaksi Escrow, autentikasi pelanggan
            NusaTrip menggunakan verifikasi kriptografis Akun Google dengan sesi server terenkripsi
            (<code className="font-mono">HttpOnly</code>).
          </p>
          <ul className="space-y-1 text-[11px] text-[var(--text-muted)] pt-1">
            <li className="flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>Akses pengajuan Paket Kustom B2B &amp; Ruang Nego</span>
            </li>
            <li className="flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>Travel Command Center H-7, Kartu VIP &amp; Live GPS Bus</span>
            </li>
          </ul>
        </div>

        <button
          type="button"
          onClick={handleGoogleLogin}
          disabled={isLoading}
          className="w-full h-11 px-4 rounded-xl border border-[var(--border-default)] bg-[var(--surface-card)] hover:bg-[var(--surface-page)] hover:border-indigo-500 text-[var(--text-primary)] font-bold text-xs flex items-center justify-center gap-2.5 transition-all shadow-xs disabled:opacity-50"
        >
          <GoogleGIcon className="w-4 h-4 shrink-0" />
          <span>{isLoading ? "Menghubungkan ke Google..." : "Lanjutkan dengan Akun Google"}</span>
        </button>

        <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-center gap-1.5 text-[11px] text-[var(--text-muted)]">
          <Lock className="w-3.5 h-3.5 text-emerald-600" />
          <span>Verifikasi token langsung di server NusaTrip</span>
        </div>
      </div>
    </Modal>
  );
}
