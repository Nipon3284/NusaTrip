"use client";

import React, { useState, useEffect, useRef, Suspense } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { Radio, MapPin, ShieldCheck, AlertTriangle, Play, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";

function WebBeaconTransmitter() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const leadId = params?.id || "";
  const beaconToken = searchParams.get("beacon") || "";

  const [isTransmitting, setIsTransmitting] = useState(false);
  const [statusText, setStatusText] = useState("Rombongan sedang dalam perjalanan menuju destinasi");
  const [lastCoords, setLastCoords] = useState<{ lat: number; lng: number; speed: number } | null>(
    null
  );
  const [lastSentAt, setLastSentAt] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const watchIdRef = useRef<number | null>(null);

  const sendPing = async (lat: number, lng: number, speedMs: number | null) => {
    try {
      const speedKmh = speedMs && speedMs > 0 ? Math.round(speedMs * 3.6) : 0;
      const res = await fetch("/api/telematics/location", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          leadId,
          beaconToken,
          latitude: lat,
          longitude: lng,
          speedKmh,
          statusRundown: statusText,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Gagal mengirim koordinat GPS.");
        return;
      }
      setErrorMsg(null);
      setLastCoords({ lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)), speed: speedKmh });
      setLastSentAt(
        new Date().toLocaleTimeString("id-ID", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        }) + " WIB"
      );
    } catch {
      setErrorMsg("Koneksi jaringan terganggu saat mengirim sinyal GPS.");
    }
  };

  const handleStartTracking = () => {
    if (!beaconToken) {
      setErrorMsg("Token Web-Beacon tidak ditemukan pada tautan ini. Minta tautan resmi dari Admin.");
      return;
    }
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setErrorMsg("Peramban perangkat ini tidak mendukung Geolocation GPS.");
      return;
    }

    setErrorMsg(null);
    setIsTransmitting(true);

    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        void sendPing(pos.coords.latitude, pos.coords.longitude, pos.coords.speed);
      },
      (err) => {
        setErrorMsg(`Izin GPS ditolak atau sinyal tidak tersedia (${err.message}).`);
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }
    );
  };

  const handleStopTracking = () => {
    if (watchIdRef.current !== null && typeof navigator !== "undefined" && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setIsTransmitting(false);
  };

  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && typeof navigator !== "undefined" && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, []);

  return (
    <div className="min-h-screen bg-[var(--surface-page)] text-[var(--text-primary)] flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-xl space-y-5 text-xs">
        <div className="flex flex-col items-center text-center space-y-2 border-b border-[var(--border-subtle)] pb-4">
          <Logo size="md" subtitle="Web-Beacon GPS Tour Leader" href="" />
          <h1 className="text-lg font-black text-[var(--text-primary)]">
            Pemancar Lokasi Bus Hari-H
          </h1>
          <p className="text-[11px] text-[var(--text-secondary)]">
            Pesanan <strong className="font-mono text-indigo-600">{leadId || "-"}</strong> &bull; Tanpa Login Aplikasi
          </p>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-200 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="space-y-2">
          <label className="block font-semibold text-[var(--text-secondary)]">
            Status Rundown Saat Ini (Terlihat di Dasbor Pelanggan):
          </label>
          <input
            type="text"
            value={statusText}
            onChange={(e) => setStatusText(e.target.value)}
            className="w-full h-10 px-3 rounded-xl border border-[var(--border-default)] bg-[var(--surface-page)] text-xs text-[var(--text-primary)]"
          />
        </div>

        <div className="p-4 rounded-2xl bg-[var(--surface-page)] border border-[var(--border-subtle)] space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[var(--text-muted)]">Status Pemancar:</span>
            <span
              className={`font-bold flex items-center gap-1.5 ${
                isTransmitting ? "text-emerald-600" : "text-[var(--text-muted)]"
              }`}
            >
              <Radio className={`w-3.5 h-3.5 ${isTransmitting ? "animate-pulse" : ""}`} />
              <span>{isTransmitting ? "MEMANCARKAN GPS" : "SIAGA (OFFLINE)"}</span>
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[var(--text-muted)]">Koordinat Terakhir:</span>
            <span className="font-mono font-bold text-indigo-600">
              {lastCoords ? `${lastCoords.lat}, ${lastCoords.lng}` : "-"}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[var(--text-muted)]">Kecepatan:</span>
            <span className="font-mono font-bold">
              {lastCoords ? `${lastCoords.speed} km/jam` : "0 km/jam"}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[var(--text-muted)]">Pembaruan Terakhir:</span>
            <span className="font-mono">{lastSentAt || "Belum ada"}</span>
          </div>
        </div>

        {!isTransmitting ? (
          <Button
            size="lg"
            variant="gradient"
            onClick={handleStartTracking}
            className="w-full h-11 gap-2 font-bold"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Mulai Pancarkan GPS Bus</span>
          </Button>
        ) : (
          <Button
            size="lg"
            variant="destructive"
            onClick={handleStopTracking}
            className="w-full h-11 gap-2 font-bold"
          >
            <Square className="w-4 h-4 fill-current" />
            <span>Hentikan Pemancaran GPS</span>
          </Button>
        )}

        <div className="flex items-center justify-center gap-1.5 text-[11px] text-[var(--text-muted)] pt-1">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
          <span>Terproteksi token Web-Beacon sekali pakai NusaTrip</span>
        </div>
      </div>
    </div>
  );
}

export default function TrackBeaconPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-xs text-[var(--text-muted)]">
          Memuat pemancar Web-Beacon GPS...
        </div>
      }
    >
      <WebBeaconTransmitter />
    </Suspense>
  );
}
