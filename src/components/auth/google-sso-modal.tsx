"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Lock,
  Mail,
  User,
  Building2,
  Phone,
  Eye,
  EyeOff,
  ShieldCheck,
} from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { loginWithGoogle, type CustomerUser } from "@/lib/data/tour-store";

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
  const [mode, setMode] = useState<"masuk" | "daftar">(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState("");
  const [institution, setInstitution] = useState("");
  const [phone, setPhone] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    setMode(initialMode);
    setErrorMessage(null);
  }, [isOpen, initialMode]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!email.trim() || !email.includes("@")) {
      setErrorMessage("Mohon masukkan alamat email yang valid.");
      return;
    }
    if (password.length < 6) {
      setErrorMessage("Kata sandi minimal 6 karakter.");
      return;
    }
    if (mode === "daftar" && !fullName.trim()) {
      setErrorMessage("Mohon isi nama lengkap penanggung jawab.");
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch("/api/auth/customer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: mode === "daftar" ? "register" : "login",
          email: email.trim(),
          password,
          name: fullName.trim(),
          institution: institution.trim(),
          phone: phone.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success || !data.user) {
        setErrorMessage(data.message || "Gagal memproses akun. Periksa kembali data Anda.");
        return;
      }

      const loggedIn = loginWithGoogle({
        email: data.user.email,
        name: data.user.name,
        institution: data.user.institution || institution.trim(),
        phone: data.user.phone || phone.trim(),
        photoUrl: data.user.photoUrl,
        googleId: data.user.googleId,
        uid: data.user.id,
        isProfileComplete: Boolean(
          (data.user.institution || institution.trim()) && (data.user.phone || phone.trim())
        ),
      });

      onClose();
      if (onSuccess && loggedIn) onSuccess(loggedIn);
      router.push("/pelanggan");
    } catch {
      setErrorMessage("Gagal terhubung ke server autentikasi. Silakan coba lagi.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={mode === "daftar" ? "Daftar Akun Pelanggan NusaTrip" : "Masuk Akun Pelanggan NusaTrip"}
      maxWidth="md"
    >
      <div className="space-y-4 text-xs">
        {errorMessage && (
          <div className="p-3 rounded-xl bg-[var(--status-danger-subtle)] border border-[var(--status-danger)] text-[var(--status-danger-text)] text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-[var(--status-danger)] shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === "daftar" && (
            <>
              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                  Nama Lengkap / Penanggung Jawab *
                </label>
                <div className="relative">
                  <User className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Contoh: Cindy Permatasari"
                    className="w-full h-10 pl-9 pr-3 rounded-xl border border-[var(--border-default)] bg-[var(--surface-page)] text-xs text-[var(--text-primary)] font-medium focus:border-[var(--brand-primary)] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                    Nama Instansi (Opsional)
                  </label>
                  <div className="relative">
                    <Building2 className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
                    <input
                      type="text"
                      value={institution}
                      onChange={(e) => setInstitution(e.target.value)}
                      placeholder="PT / Sekolah / Komunitas"
                      className="w-full h-10 pl-9 pr-3 rounded-xl border border-[var(--border-default)] bg-[var(--surface-page)] text-xs text-[var(--text-primary)] font-medium focus:border-[var(--brand-primary)] focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                    No. WhatsApp (Opsional)
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
                    <input
                      type="text"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="081234567890"
                      className="w-full h-10 pl-9 pr-3 rounded-xl border border-[var(--border-default)] bg-[var(--surface-page)] text-xs text-[var(--text-primary)] font-medium focus:border-[var(--brand-primary)] focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
              Alamat Email *
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@instansi.com"
                className="w-full h-10 pl-9 pr-3 rounded-xl border border-[var(--border-default)] bg-[var(--surface-page)] text-xs text-[var(--text-primary)] font-medium focus:border-[var(--brand-primary)] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
              Kata Sandi (Min. 6 Karakter) *
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type={showPassword ? "text" : "password"}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan kata sandi"
                className="w-full h-10 pl-9 pr-10 rounded-xl border border-[var(--border-default)] bg-[var(--surface-page)] text-xs text-[var(--text-primary)] font-medium focus:border-[var(--brand-primary)] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <Button
            type="submit"
            size="lg"
            variant="gradient"
            disabled={isLoading}
            className="w-full h-11 text-xs font-bold shadow-md"
          >
            <span>
              {isLoading
                ? "Memproses..."
                : mode === "daftar"
                ? "Daftar & Masuk ke Dasbor"
                : "Masuk ke Dasbor Pelanggan"}
            </span>
          </Button>
        </form>

        <div className="text-center pt-1 text-xs text-[var(--text-secondary)]">
          {mode === "masuk" ? (
            <>
              <span>Belum punya akun? </span>
              <button
                type="button"
                onClick={() => {
                  setErrorMessage(null);
                  setMode("daftar");
                }}
                className="font-bold text-[var(--brand-primary)] hover:underline"
              >
                Daftar Sekarang
              </button>
            </>
          ) : (
            <>
              <span>Sudah punya akun? </span>
              <button
                type="button"
                onClick={() => {
                  setErrorMessage(null);
                  setMode("masuk");
                }}
                className="font-bold text-[var(--brand-primary)] hover:underline"
              >
                Masuk
              </button>
            </>
          )}
        </div>

        <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-center gap-1.5 text-[11px] text-[var(--text-muted)]">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
          <span>Kata sandi terenkripsi scrypt &amp; sesi server HttpOnly</span>
        </div>
      </div>
    </Modal>
  );
}
