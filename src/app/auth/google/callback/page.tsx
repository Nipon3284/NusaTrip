"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, AlertCircle, Loader2 } from "lucide-react";
import { loginWithGoogle } from "@/lib/data/tour-store";

export default function GoogleAuthCallbackPage() {
  const router = useRouter();
  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [message, setMessage] = useState("Memverifikasi token akun Google di server...");

  useEffect(() => {
    const verifyAndComplete = async () => {
      try {
        const hash = window.location.hash.substring(1);
        const params = new URLSearchParams(hash || window.location.search);

        const idToken = params.get("id_token") || "";
        const accessToken = params.get("access_token") || "";

        if (!idToken && !accessToken) {
          setStatus("error");
          setMessage("Token otentikasi Google tidak ditemukan.");
          return;
        }

        // Verifikasi token di sisi server & terbitkan HttpOnly cookie sesi pelanggan
        const res = await fetch("/api/auth/customer", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ idToken, accessToken }),
        });

        const data = await res.json();
        if (!res.ok || !data.success || !data.user) {
          setStatus("error");
          setMessage(data.message || "Verifikasi token Google gagal.");
          return;
        }

        const verifiedUser = data.user;

        if (window.opener && !window.opener.closed) {
          window.opener.postMessage(
            {
              type: "GOOGLE_AUTH_SUCCESS",
              payload: {
                email: verifiedUser.email,
                name: verifiedUser.name,
                photoUrl: verifiedUser.photoUrl,
                googleId: verifiedUser.googleId,
                uid: verifiedUser.id,
              },
            },
            window.location.origin
          );
          setStatus("success");
          setMessage("Verifikasi berhasil! Menutup jendela...");
          setTimeout(() => {
            window.close();
          }, 600);
          return;
        }

        loginWithGoogle({
          email: verifiedUser.email,
          name: verifiedUser.name,
          photoUrl: verifiedUser.photoUrl,
          googleId: verifiedUser.googleId,
          uid: verifiedUser.id,
          isProfileComplete: false,
        });

        setStatus("success");
        setMessage("Verifikasi berhasil! Mengalihkan ke Dasbor Pelanggan...");
        setTimeout(() => {
          router.push("/pelanggan");
        }, 800);
      } catch {
        setStatus("error");
        setMessage("Terjadi kesalahan saat memverifikasi otentikasi Google.");
      }
    };

    void verifyAndComplete();
  }, [router]);

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[var(--surface-page)] text-[var(--text-primary)]">
      <div className="w-full max-w-sm p-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] text-center shadow-lg space-y-4">
        {status === "loading" && (
          <div className="flex flex-col items-center justify-center space-y-3">
            <Loader2 className="w-8 h-8 text-[var(--brand-primary)] animate-spin" />
            <p className="text-sm font-semibold">{message}</p>
          </div>
        )}

        {status === "success" && (
          <div className="flex flex-col items-center justify-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-[var(--status-success-subtle)] text-[var(--status-success)] flex items-center justify-center">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <p className="text-sm font-bold text-[var(--status-success)]">{message}</p>
          </div>
        )}

        {status === "error" && (
          <div className="flex flex-col items-center justify-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-[var(--status-danger-subtle)] text-[var(--status-danger)] flex items-center justify-center">
              <AlertCircle className="w-6 h-6" />
            </div>
            <p className="text-sm font-semibold text-[var(--status-danger)]">{message}</p>
            <button
              type="button"
              onClick={() => {
                if (window.opener) window.close();
                else router.push("/");
              }}
              className="text-xs font-bold text-[var(--brand-primary)] hover:underline pt-2"
            >
              Kembali ke NusaTrip
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
