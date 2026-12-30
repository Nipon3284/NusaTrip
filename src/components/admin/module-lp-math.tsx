"use client";

import React, { useMemo } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Bus,
  Calculator,
  Check,
  CheckCircle2,
  Hotel,
  Layers,
  Lock,
  Sigma,
  Ticket,
  UserCheck,
  Utensils,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCustomerLeads, usePartners, useZones } from "@/lib/data/tour-store";
import {
  buildLockedSnapshot,
  computeLpRecommendationForLead,
} from "@/lib/lp/recommendation";
import { isNusatripCaseLead } from "@/lib/lp/nusatrip-case-bridge";
import { CaseLpMath } from "./case-lp-math";

export interface ModuleLpMathProps {
  initialLeadId?: string;
  onBack?: () => void;
}

function formatRupiah(num: number): string {
  return "Rp " + Math.round(num).toLocaleString("id-ID");
}

function formatNum(num: number): string {
  return num.toLocaleString("id-ID");
}

function Formula({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`font-mono text-[11px] sm:text-xs leading-relaxed rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-page)] px-3 py-2 text-[var(--text-primary)] overflow-x-auto ${className}`}
    >
      {children}
    </div>
  );
}

function StepCard({
  step,
  title,
  icon: Icon,
  totalLabel,
  totalValue,
  children,
}: {
  step: string;
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  totalLabel?: string;
  totalValue?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-xs space-y-3">
      <div className="flex items-start justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]">
        <div className="flex items-center gap-2.5">
          <span className="w-7 h-7 rounded-lg bg-indigo-600 text-white text-[11px] font-black flex items-center justify-center shrink-0">
            {step}
          </span>
          <div className="flex items-center gap-2">
            <Icon className="w-4 h-4 text-indigo-600 shrink-0" />
            <h3 className="text-sm font-extrabold text-[var(--text-primary)]">{title}</h3>
          </div>
        </div>
        {totalValue && (
          <div className="text-right shrink-0">
            <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-muted)] block">
              {totalLabel}
            </span>
            <span className="text-sm font-black text-indigo-700">{totalValue}</span>
          </div>
        )}
      </div>
      {children}
    </section>
  );
}

function ParameterTile({
  symbol,
  label,
  value,
  note,
}: {
  symbol: string;
  label: string;
  value: string;
  note?: string;
}) {
  return (
    <div className="p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-page)]">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
          {label}
        </span>
        <span className="font-mono text-[11px] font-black text-indigo-700 bg-indigo-50 border border-indigo-200 px-1.5 py-0.5 rounded">
          {symbol}
        </span>
      </div>
      <span className="text-sm font-black text-[var(--text-primary)] block mt-1 font-mono">
        {value}
      </span>
      {note && (
        <span className="text-[10px] text-[var(--text-muted)] block mt-0.5 font-mono">
          {note}
        </span>
      )}
    </div>
  );
}

function StatusBadge({ ok, okLabel, failLabel }: { ok: boolean; okLabel?: string; failLabel?: string }) {
  return ok ? (
    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded whitespace-nowrap">
      <Check className="w-3 h-3" />
      <span>{okLabel ?? "Terpenuhi"}</span>
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded whitespace-nowrap">
      <X className="w-3 h-3" />
      <span>{failLabel ?? "Fallback"}</span>
    </span>
  );
}

export function ModuleLpMath({ initialLeadId, onBack }: ModuleLpMathProps) {
  const leads = useCustomerLeads();
  const partners = usePartners();
  const zones = useZones();

  // Halaman ini adalah detail perhitungan untuk pesanan yang sudah selesai dihitung.
  const activeLead = useMemo(
    () => leads.find((l) => l.id === initialLeadId) ?? leads[0] ?? null,
    [leads, initialLeadId]
  );

  const rec = useMemo(
    () => computeLpRecommendationForLead(activeLead, partners, zones),
    [activeLead, partners, zones]
  );

  const isLocked = Boolean(activeLead?.allocatedVendors);
  const lockedSnapshot = useMemo(
    () =>
      activeLead?.allocatedVendors && rec
        ? buildLockedSnapshot(activeLead, partners, rec)
        : null,
    [activeLead, partners, rec]
  );

  // Untuk pesanan LP terkunci, ringkasan utama memakai nilai tersimpan pada pesanan
  // (sama dengan yang ditampilkan halaman Rekomendasi LP), bukan hasil hitung ulang.
  const displayTotalCost =
    isLocked && lockedSnapshot?.storedTotal !== null && lockedSnapshot?.storedTotal !== undefined
      ? lockedSnapshot.storedTotal
      : rec?.totalLpCost ?? 0;
  const displayNetProfit =
    isLocked && lockedSnapshot?.storedProfit !== null && lockedSnapshot?.storedProfit !== undefined
      ? lockedSnapshot.storedProfit
      : rec?.netProfit ?? 0;
  const displayMarginPct = (
    (displayNetProfit / ((rec?.targetRevenue ?? 0) || 1)) *
    100
  ).toFixed(1);

  // Pesanan studi kasus Jakarta & Bandung memakai penjelasan matematis khusus
  // (LP relaxation + smart rounding per kategori, harga penawaran & batas bawah).
  if (activeLead && isNusatripCaseLead(activeLead)) {
    return (
      <div className="space-y-4">
        {onBack && (
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-[var(--text-muted)] inline-flex items-center gap-1.5">
              <UserCheck className="w-3.5 h-3.5" />
              Pesanan terpilih:{" "}
              <strong className="text-[var(--text-primary)]">{activeLead.id}</strong> —{" "}
              {activeLead.name}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={onBack}
              className="gap-1.5 text-xs font-semibold"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Kembali ke Rekomendasi LP</span>
            </Button>
          </div>
        )}
        <CaseLpMath lead={activeLead} />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="p-5 sm:p-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-bold text-indigo-600 uppercase tracking-widest">
              Linear Programming &bull; Formulasi &amp; Substitusi Angka
            </span>
            <span className="text-[10px] font-bold bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded-full border border-indigo-200">
              Min Z
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-[var(--text-primary)] mt-1 tracking-tight flex items-center gap-2">
            <Sigma className="w-5 h-5 text-indigo-600" />
            <span>Perhitungan Matematis Rekomendasi Paket LP</span>
          </h2>
          <p className="text-xs text-[var(--text-secondary)] mt-1 max-w-3xl leading-relaxed">
            Menjelaskan model minimasi biaya vendor dan setiap langkah substitusi angka yang
            menghasilkan kombinasi paket paling ekonomis untuk pesanan terpilih.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onBack && (
            <Button
              variant="outline"
              size="sm"
              onClick={onBack}
              className="gap-1.5 text-xs font-semibold"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Kembali ke Rekomendasi LP</span>
            </Button>
          )}
        </div>
      </div>

      {!activeLead || !rec ? (
        <div className="p-10 rounded-2xl border border-dashed border-[var(--border-default)] bg-[var(--surface-card)] text-center space-y-2">
          <Calculator className="w-8 h-8 text-[var(--text-muted)] mx-auto" />
          <h3 className="text-sm font-bold text-[var(--text-primary)]">
            Belum Ada Pesanan untuk Dianalisis
          </h3>
          <p className="text-xs text-[var(--text-secondary)]">
            Pilih pesanan pelanggan terlebih dahulu agar formulasi matematis dapat dihitung.
          </p>
        </div>
      ) : (
        <>
          {/* Ringkasan variabel keputusan */}
          <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-6 gap-2.5">
            <ParameterTile symbol="N" label="Peserta" value={`${formatNum(rec.pax)} pax`} />
            <ParameterTile symbol="D" label="Durasi" value={`${rec.days} hari`} />
            <ParameterTile symbol="S" label="Kelas Hotel" value={rec.hotelStar} />
            <ParameterTile symbol="R" label="Plafon Klien" value={formatRupiah(rec.targetRevenue)} />
            <ParameterTile
              symbol="K"
              label="Kamar"
              value={`${rec.roomsNeeded} kamar`}
              note={`⌈${rec.pax}/2⌉`}
            />
            <ParameterTile
              symbol="M"
              label="Malam"
              value={`${rec.nights} malam`}
              note={`max(0, ${rec.days}−1)`}
            />
            <ParameterTile
              symbol="Q"
              label="Porsi Makan"
              value={`${formatNum(rec.totalMeals)} porsi`}
              note={`3 × ${rec.pax} × ${rec.days}`}
            />
            <ParameterTile symbol="Zona" label="Zona LP" value={rec.zoneName} />
            <ParameterTile
              symbol="|P|"
              label="Mitra Aktif Zona"
              value={`${rec.activePartnerCountInZone} mitra`}
            />
            <ParameterTile
              symbol="Z"
              label="Total Modal Minimum"
              value={formatRupiah(displayTotalCost)}
              note={isLocked ? "Z tersimpan (LP terkunci)" : "Hasil optimasi"}
            />
            <ParameterTile
              symbol="π"
              label="Laba Bersih"
              value={formatRupiah(displayNetProfit)}
              note={
                isLocked
                  ? `Margin ${displayMarginPct}% (tersimpan)`
                  : `Margin ${rec.profitMarginPercentage}%`
              }
            />
            <ParameterTile
              symbol="LP"
              label="Status Pesanan"
              value={isLocked ? "LP Terkunci" : "Belum Terkunci"}
              note={isLocked ? "Z tersimpan" : "Dihitung langsung"}
            />
          </div>

          {isLocked && lockedSnapshot && (
            <div className="p-3.5 rounded-xl border border-emerald-200 bg-emerald-50/60 text-[11px] text-emerald-900 flex items-start gap-2.5">
              <Lock className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
              <div className="space-y-1 leading-relaxed">
                <p>
                  <strong>Pesanan ini LP Terkunci.</strong> Ringkasan Z dan π di atas memakai nilai
                  tersimpan pada pesanan ({formatRupiah(displayTotalCost)} dan{" "}
                  {formatRupiah(displayNetProfit)}), sama seperti angka pada halaman Rekomendasi LP.
                </p>
                <p>
                  Langkah 1–5 di bawah adalah hitung ulang dengan data mitra aktif saat ini (Z ={" "}
                  {formatRupiah(rec.totalLpCost)}, π = {formatRupiah(rec.netProfit)}). Rekonsiliasi
                  terhadap vendor yang terkunci tersedia pada bagian{" "}
                  <strong>Snapshot LP Terkunci</strong> di bawah.
                </p>
              </div>
            </div>
          )}

          {/* Model Matematis */}
          <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-xs space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-[var(--border-subtle)]">
              <Layers className="w-4 h-4 text-indigo-600" />
              <h3 className="text-sm font-extrabold text-[var(--text-primary)]">
                Formulasi Model Linear Programming
              </h3>
            </div>

            <div className="space-y-2">
              <Formula className="text-xs sm:text-sm font-bold">
                min Z = C_hotel + C_resto + C_fleet + C_tiket + C_guide
              </Formula>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
                <Formula>
                  C_hotel = p_h × ⌈N/2⌉ × max(0, D−1)
                  <br />
                  C_resto = p_r × 3 × N × D
                  <br />
                  C_fleet = (4.500.000·x₅₀ + 3.200.000·x₃₅ + 1.200.000·x₁₅) × D
                  <br />
                  C_tiket = 50.000 × N
                  <br />
                  C_guide = 400.000 × D
                </Formula>
                <Formula>
                  x₅₀ = N ≥ 100 ? ⌊N/50⌋ : 0
                  <br />
                  r₁ = N − 50·x₅₀
                  <br />
                  x₃₅ = r₁ ≥ 30 ? 1 : 0
                  <br />
                  r₂ = max(0, r₁ − 35·x₃₅)
                  <br />
                  x₁₅ = ⌈r₂/15⌉
                </Formula>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
                <Formula>
                  Hotel: bintang(h) ∈ &#123;{rec.hotelStar}
                  {rec.hotelStar === "Bintang 2"
                    ? ", semua kelas"
                    : rec.hotelStar === "Bintang 3"
                    ? ", Bintang 4"
                    : ", Bintang 5"}
                  &#125; ∧ kapasitas(h) ≥ N ∧ min_order(h) ≤ N ∧ zona(h) = zona
                </Formula>
                <Formula>
                  Restoran: transit(r) ≤ 25 ∧ kapasitas(r) ≥ N ∧ min_order(r) ≤ N ∧ zona(r) = zona
                  <br />
                  Armada: 50·x₅₀ + 35·x₃₅ + 15·x₁₅ ≥ N, xᵢⱼ ∈ ℤ≥0
                  <br />
                  Laba: π = R − Z, margin = (π / R) × 100%
                </Formula>
              </div>
              <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                Karena setiap komponen biaya memiliki kendala yang terpisah per kategori dan
                fungsi tujuan berupa penjumlahan, nilai Z minimum diperoleh dengan memilih
                tarif minimum yang lolos kendala pada masing-masing komponen.
              </p>
            </div>
          </section>

          {/* 1. Hotel */}
          <StepCard
            step="1"
            title="Seleksi Hotel (Minimasi C_hotel)"
            icon={Hotel}
            totalLabel="C_hotel"
            totalValue={formatRupiah(rec.totalHotelCost)}
          >
            <Formula>
              C_hotel = p_h × ⌈N/2⌉ × max(0, D−1) ={" "}
              {formatRupiah(rec.cheapestHotel.harga_modal_satuan)} × ⌈{rec.pax}/2⌉ (
              {rec.roomsNeeded} kamar) × max(0, {rec.days}−1) ({rec.nights} malam) ={" "}
              {formatRupiah(rec.totalHotelCost)}
            </Formula>

            {rec.hotelFallbackUsed ? (
              <div className="p-2.5 rounded-lg border border-amber-200 bg-amber-50/60 text-[11px] text-amber-800 flex items-start gap-2">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>
                  Tidak ada hotel aktif yang lolos kendala. Sistem memakai tarif fallback{" "}
                  <strong>{rec.cheapestHotel.name}</strong> sebesar{" "}
                  {formatRupiah(rec.cheapestHotel.harga_modal_satuan)}/kamar/malam.
                </span>
              </div>
            ) : (
              <div className="p-2.5 rounded-lg bg-emerald-50/50 border border-emerald-200 text-[11px] text-emerald-800">
                Terpilih: <strong>{rec.cheapestHotel.name}</strong> (
                {rec.cheapestHotel.kualifikasi_standar}, kapasitas{" "}
                {formatNum(rec.cheapestHotel.kapasitas_maksimal)}, min. order{" "}
                {rec.cheapestHotel.syarat_minimum_order}) — tarif minimum di antara{" "}
                {rec.hotelEligibleCount} kandidat yang lolos.
                {rec.hotelSelectionMode === "star-fallback" && (
                  <span className="block text-amber-700 mt-1">
                    Catatan: tidak ada hotel yang memenuhi kapasitas/min order sekaligus, sehingga
                    pool diperluas ke seluruh hotel dengan kelas bintang yang diminta.
                  </span>
                )}
              </div>
            )}

            <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
              <table className="w-full text-[11px]">
                <thead className="bg-[var(--surface-page)] text-[var(--text-muted)]">
                  <tr>
                    <th className="text-left font-semibold px-3 py-2">Mitra Hotel Aktif</th>
                    <th className="text-left font-semibold px-3 py-2">Kelas</th>
                    <th className="text-right font-semibold px-3 py-2">Kapasitas</th>
                    <th className="text-right font-semibold px-3 py-2">Min. Order</th>
                    <th className="text-right font-semibold px-3 py-2">Tarif / kamar / malam</th>
                    <th className="text-left font-semibold px-3 py-2">Evaluasi Kendala</th>
                  </tr>
                </thead>
                <tbody>
                  {rec.hotelCandidates.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-3 py-3 text-center text-[var(--text-muted)]">
                        Tidak ada data hotel aktif di zona {rec.zoneName}.
                      </td>
                    </tr>
                  ) : (
                    rec.hotelCandidates.map((c) => (
                      <tr
                        key={c.id}
                        className={`border-t border-[var(--border-subtle)] ${
                          c.selected ? "bg-indigo-50/60 font-semibold" : ""
                        }`}
                      >
                        <td className="px-3 py-2 text-[var(--text-primary)]">
                          <span className="inline-flex items-center gap-1.5">
                            {c.selected && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
                            {c.name}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-[var(--text-secondary)]">{c.qualification}</td>
                        <td className="px-3 py-2 text-right font-mono">{formatNum(c.capacity)}</td>
                        <td className="px-3 py-2 text-right font-mono">{formatNum(c.minOrder)}</td>
                        <td className="px-3 py-2 text-right font-mono">{formatRupiah(c.rate)}</td>
                        <td className="px-3 py-2">
                          {c.selected ? (
                            <StatusBadge ok okLabel="Terpilih — tarif minimum" />
                          ) : (
                            <span className="text-[10px] text-[var(--text-muted)]">
                              {c.reasons.join("; ") || "Tidak dipilih"}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </StepCard>

          {/* 2. Restoran */}
          <StepCard
            step="2"
            title="Seleksi Restoran (Minimasi C_resto)"
            icon={Utensils}
            totalLabel="C_resto"
            totalValue={formatRupiah(rec.totalRestoCost)}
          >
            <Formula>
              C_resto = p_r × 3 × N × D = {formatRupiah(rec.cheapestResto.harga_modal_satuan)} × 3 ×{" "}
              {formatNum(rec.pax)} × {rec.days} = {formatRupiah(rec.cheapestResto.harga_modal_satuan)} ×{" "}
              {formatNum(rec.totalMeals)} porsi = {formatRupiah(rec.totalRestoCost)}
            </Formula>

            {rec.restaurantFallbackUsed ? (
              <div className="p-2.5 rounded-lg border border-amber-200 bg-amber-50/60 text-[11px] text-amber-800 flex items-start gap-2">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>
                  Tidak ada restoran aktif dengan waktu tempuh ≤ 25 menit yang lolos kendala.
                  Sistem memakai tarif fallback <strong>{rec.cheapestResto.name}</strong> sebesar{" "}
                  {formatRupiah(rec.cheapestResto.harga_modal_satuan)}/porsi.
                </span>
              </div>
            ) : (
              <div className="p-2.5 rounded-lg bg-emerald-50/50 border border-emerald-200 text-[11px] text-emerald-800">
                Terpilih: <strong>{rec.cheapestResto.name}</strong> (transit{" "}
                {rec.cheapestResto.waktu_tempuh_ke_wisata_menit} menit, kapasitas{" "}
                {formatNum(rec.cheapestResto.kapasitas_maksimal)}, min. order{" "}
                {rec.cheapestResto.syarat_minimum_order}) — tarif minimum di antara{" "}
                {rec.restaurantEligibleCount} kandidat yang lolos.
                {rec.restaurantSelectionMode === "transit-fallback" && (
                  <span className="block text-amber-700 mt-1">
                    Catatan: kendala kapasitas/min order tidak terpenuhi oleh kandidat transit ≤ 25
                    menit, sehingga pool memakai seluruh restoran dengan transit ≤ 25 menit.
                  </span>
                )}
              </div>
            )}

            <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
              <table className="w-full text-[11px]">
                <thead className="bg-[var(--surface-page)] text-[var(--text-muted)]">
                  <tr>
                    <th className="text-left font-semibold px-3 py-2">Mitra Restoran Aktif</th>
                    <th className="text-right font-semibold px-3 py-2">Transit (menit)</th>
                    <th className="text-right font-semibold px-3 py-2">Kapasitas</th>
                    <th className="text-right font-semibold px-3 py-2">Min. Order</th>
                    <th className="text-right font-semibold px-3 py-2">Tarif / porsi</th>
                    <th className="text-left font-semibold px-3 py-2">Evaluasi Kendala</th>
                  </tr>
                </thead>
                <tbody>
                  {rec.restaurantCandidates.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-3 py-3 text-center text-[var(--text-muted)]">
                        Tidak ada data restoran aktif di zona {rec.zoneName}.
                      </td>
                    </tr>
                  ) : (
                    rec.restaurantCandidates.map((c) => (
                      <tr
                        key={c.id}
                        className={`border-t border-[var(--border-subtle)] ${
                          c.selected ? "bg-indigo-50/60 font-semibold" : ""
                        }`}
                      >
                        <td className="px-3 py-2 text-[var(--text-primary)]">
                          <span className="inline-flex items-center gap-1.5">
                            {c.selected && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
                            {c.name}
                            <span className="text-[10px] font-normal text-[var(--text-muted)]">
                              ({c.qualification})
                            </span>
                          </span>
                        </td>
                        <td className="px-3 py-2 text-right font-mono">{c.transitMinutes}</td>
                        <td className="px-3 py-2 text-right font-mono">{formatNum(c.capacity)}</td>
                        <td className="px-3 py-2 text-right font-mono">{formatNum(c.minOrder)}</td>
                        <td className="px-3 py-2 text-right font-mono">{formatRupiah(c.rate)}</td>
                        <td className="px-3 py-2">
                          {c.selected ? (
                            <StatusBadge ok okLabel="Terpilih — tarif minimum" />
                          ) : (
                            <span className="text-[10px] text-[var(--text-muted)]">
                              {c.reasons.join("; ") || "Tidak dipilih"}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </StepCard>

          {/* 3. Armada */}
          <StepCard
            step="3"
            title="Alokasi Armada Integer (Minimasi C_fleet)"
            icon={Bus}
            totalLabel="C_fleet"
            totalValue={formatRupiah(rec.totalFleetCost)}
          >
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
              <Formula>
                N = {rec.pax}
                <br />
                x₅₀ = {rec.pax >= 100 ? `⌊${rec.pax}/50⌋ = ${rec.fleet.bigBusCount}` : `0 (N < 100)`}
                <br />
                r₁ = {rec.pax} − 50·{rec.fleet.bigBusCount} = {rec.fleet.remainderAfterBigBus}
                <br />
                x₃₅ = {rec.fleet.remainderAfterBigBus >= 30 ? "1" : "0"} (r₁{" "}
                {rec.fleet.remainderAfterBigBus >= 30 ? "≥" : "<"} 30)
                <br />
                r₂ = max(0, {rec.fleet.remainderAfterBigBus} − 35·{rec.fleet.mediumBusCount}) ={" "}
                {rec.fleet.remainderAfterMediumBus}
                <br />
                x₁₅ = ⌈{rec.fleet.remainderAfterMediumBus}/15⌉ = {rec.fleet.hiaceCount}
              </Formula>
              <Formula>
                C_fleet = (4.500.000·x₅₀ + 3.200.000·x₃₅ + 1.200.000·x₁₅) × D
                <br />
                = ({rec.fleet.bigBusRate.toLocaleString("id-ID")}·{rec.fleet.bigBusCount} +{" "}
                {rec.fleet.mediumBusRate.toLocaleString("id-ID")}·{rec.fleet.mediumBusCount} +{" "}
                {rec.fleet.hiaceRate.toLocaleString("id-ID")}·{rec.fleet.hiaceCount}) × {rec.days}
                <br />
                = {formatRupiah(rec.fleet.costPerDay)} / hari × {rec.days} hari ={" "}
                {formatRupiah(rec.fleet.totalCost)}
              </Formula>
            </div>
            <Formula>
              Kapasitas = 50·{rec.fleet.bigBusCount} + 35·{rec.fleet.mediumBusCount} + 15·{rec.fleet.hiaceCount} ={" "}
              {rec.fleet.seats} kursi ≥ N = {rec.pax} → sisa {rec.fleet.idleSeats} kursi, utilisasi{" "}
              {rec.fleet.utilizationPct.toFixed(1)}%
            </Formula>
            <div className="p-2.5 rounded-lg border border-indigo-200 bg-indigo-50/50 text-[11px] text-indigo-900">
              Armada terpilih: <strong>{rec.fleetDescription || "0 armada"}</strong>
              {" "}({rec.fleet.seats} kursi untuk {formatNum(rec.pax)} peserta).
            </div>
          </StepCard>

          {/* 4. Tiket & Guide */}
          <StepCard
            step="4"
            title="Tiket Wisata & Tour Leader (C_tiket + C_guide)"
            icon={Ticket}
            totalLabel="C_tiket + C_guide"
            totalValue={formatRupiah(rec.totalTicketCost + rec.totalGuideCost)}
          >
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
              <Formula>
                C_tiket = 50.000 × N = 50.000 × {formatNum(rec.pax)} ={" "}
                {formatRupiah(rec.totalTicketCost)}
              </Formula>
              <Formula>
                C_guide = 400.000 × D = 400.000 × {rec.days} = {formatRupiah(rec.totalGuideCost)}
              </Formula>
            </div>
          </StepCard>

          {/* 5. Total Z, baseline, laba */}
          <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-xs space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-[var(--border-subtle)]">
              <Calculator className="w-4 h-4 text-indigo-600" />
              <h3 className="text-sm font-extrabold text-[var(--text-primary)]">
                Rekap Total Z, Baseline, dan Laba Bersih
              </h3>
            </div>

            <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
              <table className="w-full text-[11px]">
                <thead className="bg-[var(--surface-page)] text-[var(--text-muted)]">
                  <tr>
                    <th className="text-left font-semibold px-3 py-2">Komponen</th>
                    <th className="text-left font-semibold px-3 py-2">Rumus</th>
                    <th className="text-right font-semibold px-3 py-2">Nilai</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-t border-[var(--border-subtle)]">
                    <td className="px-3 py-2 font-semibold text-[var(--text-primary)]">C_hotel</td>
                    <td className="px-3 py-2 font-mono text-[var(--text-secondary)]">
                      p_h × K × M = {formatRupiah(rec.cheapestHotel.harga_modal_satuan)} ×{" "}
                      {rec.roomsNeeded} × {rec.nights}
                    </td>
                    <td className="px-3 py-2 text-right font-mono font-semibold">
                      {formatRupiah(rec.totalHotelCost)}
                    </td>
                  </tr>
                  <tr className="border-t border-[var(--border-subtle)]">
                    <td className="px-3 py-2 font-semibold text-[var(--text-primary)]">C_resto</td>
                    <td className="px-3 py-2 font-mono text-[var(--text-secondary)]">
                      p_r × Q = {formatRupiah(rec.cheapestResto.harga_modal_satuan)} ×{" "}
                      {formatNum(rec.totalMeals)}
                    </td>
                    <td className="px-3 py-2 text-right font-mono font-semibold">
                      {formatRupiah(rec.totalRestoCost)}
                    </td>
                  </tr>
                  <tr className="border-t border-[var(--border-subtle)]">
                    <td className="px-3 py-2 font-semibold text-[var(--text-primary)]">C_fleet</td>
                    <td className="px-3 py-2 font-mono text-[var(--text-secondary)]">
                      biaya harian × D = {formatRupiah(rec.fleet.costPerDay)} × {rec.days}
                    </td>
                    <td className="px-3 py-2 text-right font-mono font-semibold">
                      {formatRupiah(rec.totalFleetCost)}
                    </td>
                  </tr>
                  <tr className="border-t border-[var(--border-subtle)]">
                    <td className="px-3 py-2 font-semibold text-[var(--text-primary)]">C_tiket</td>
                    <td className="px-3 py-2 font-mono text-[var(--text-secondary)]">
                      50.000 × N
                    </td>
                    <td className="px-3 py-2 text-right font-mono font-semibold">
                      {formatRupiah(rec.totalTicketCost)}
                    </td>
                  </tr>
                  <tr className="border-t border-[var(--border-subtle)]">
                    <td className="px-3 py-2 font-semibold text-[var(--text-primary)]">C_guide</td>
                    <td className="px-3 py-2 font-mono text-[var(--text-secondary)]">
                      400.000 × D
                    </td>
                    <td className="px-3 py-2 text-right font-mono font-semibold">
                      {formatRupiah(rec.totalGuideCost)}
                    </td>
                  </tr>
                  <tr className="border-t-2 border-indigo-200 bg-indigo-50/50">
                    <td className="px-3 py-2.5 font-black text-indigo-900">Z = Σ Cᵢ</td>
                    <td className="px-3 py-2.5 font-mono text-indigo-800">
                      {formatRupiah(rec.totalHotelCost)} + {formatRupiah(rec.totalRestoCost)} +{" "}
                      {formatRupiah(rec.totalFleetCost)} + {formatRupiah(rec.totalTicketCost)} +{" "}
                      {formatRupiah(rec.totalGuideCost)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-black text-indigo-700">
                      {formatRupiah(rec.totalLpCost)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              <div className="p-3.5 rounded-xl border border-indigo-200 bg-indigo-50/40 space-y-2">
                <span className="text-[11px] font-bold text-indigo-900 block">
                  Laba Bersih &amp; Margin
                </span>
                <Formula>
                  π = R − Z = {formatRupiah(rec.targetRevenue)} −{" "}
                  {formatRupiah(rec.totalLpCost)} = {formatRupiah(rec.netProfit)}
                  <br />
                  margin = (π / R) × 100% = ({formatRupiah(rec.netProfit)} /{" "}
                  {formatRupiah(rec.targetRevenue)}) × 100% = {rec.profitMarginPercentage}%
                </Formula>
              </div>

              <div className="p-3.5 rounded-xl border border-emerald-200 bg-emerald-50/40 space-y-2">
                <span className="text-[11px] font-bold text-emerald-900 block">
                  Perbandingan Baseline (Tanpa Optimasi)
                </span>
                <Formula>
                  Z_baseline = C_hotel_alt + 1,35·C_resto + 1,25·C_fleet + C_tiket + C_guide
                  <br />= {formatRupiah(rec.baselineDetail.alternativeHotelCost)} +{" "}
                  {formatRupiah(rec.baselineDetail.restaurantWithMarkup)} +{" "}
                  {formatRupiah(rec.baselineDetail.fleetWithMarkup)} +{" "}
                  {formatRupiah(rec.baselineDetail.ticketCost)} +{" "}
                  {formatRupiah(rec.baselineDetail.guideCost)} = {formatRupiah(rec.baselineCost)}
                  <br />
                  Δhemat = Z_baseline − Z = {formatRupiah(rec.totalSavings)} (
                  {rec.savingsPercentage}%)
                </Formula>
                {!rec.alternativeHotel && (
                  <p className="text-[10px] text-emerald-800/80">
                    C_hotel_alt memakai 1,5 × C_hotel karena hanya ada ≤ 1 kandidat hotel pada pool.
                  </p>
                )}
              </div>
            </div>

            {/* Mini bar perbandingan Z vs baseline vs R */}
            {(() => {
              const maxVal = Math.max(rec.baselineCost, rec.targetRevenue, rec.totalLpCost, 1);
              const rows = [
                { label: "Z (modal LP)", value: rec.totalLpCost, barClass: "bg-indigo-500" },
                { label: "Z_baseline", value: rec.baselineCost, barClass: "bg-amber-400" },
                { label: "R (plafon klien)", value: rec.targetRevenue, barClass: "bg-emerald-500" },
              ];
              return (
                <div className="space-y-2 pt-1">
                  {rows.map((row) => (
                    <div key={row.label} className="flex items-center gap-3 text-[11px]">
                      <span className="w-28 shrink-0 text-[var(--text-secondary)]">{row.label}</span>
                      <div className="flex-1 h-2.5 rounded-full bg-[var(--surface-page)] border border-[var(--border-subtle)] overflow-hidden">
                        <div
                          className={`h-full rounded-full ${row.barClass}`}
                          style={{ width: `${Math.max(2, (row.value / maxVal) * 100)}%` }}
                        />
                      </div>
                      <span className="w-32 text-right font-mono font-semibold text-[var(--text-primary)] shrink-0">
                        {formatRupiah(row.value)}
                      </span>
                    </div>
                  ))}
                </div>
              );
            })()}
          </section>

          {/* 6. Verifikasi Kendala */}
          <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-indigo-600" />
                <h3 className="text-sm font-extrabold text-[var(--text-primary)]">
                  Verifikasi Kendala terhadap Data Mitra Saat Ini
                </h3>
              </div>
              <StatusBadge
                ok={rec.allConstraintsSatisfied}
                okLabel="Semua Terpenuhi"
                failLabel={`${rec.constraints.filter((c) => !c.ok).length} Tidak Terpenuhi`}
              />
            </div>

            {!rec.allConstraintsSatisfied && (
              <div className="p-2.5 rounded-lg border border-amber-200 bg-amber-50/60 text-[11px] text-amber-800 flex items-start gap-2">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>
                  Sebagian kendala tidak terpenuhi oleh mitra aktif yang tersedia. Sistem menggunakan
                  tarif fallback pada komponen terkait.
                </span>
              </div>
            )}

            <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
              <table className="w-full text-[11px]">
                <thead className="bg-[var(--surface-page)] text-[var(--text-muted)]">
                  <tr>
                    <th className="text-left font-semibold px-3 py-2">Kendala</th>
                    <th className="text-left font-semibold px-3 py-2">Ekspresi</th>
                    <th className="text-left font-semibold px-3 py-2">Substitusi / Nilai</th>
                    <th className="text-center font-semibold px-3 py-2">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {rec.constraints.map((c) => (
                    <tr key={c.id} className="border-t border-[var(--border-subtle)]">
                      <td className="px-3 py-2 font-semibold text-[var(--text-primary)]">{c.label}</td>
                      <td className="px-3 py-2 font-mono text-[var(--text-secondary)]">{c.expression}</td>
                      <td className="px-3 py-2 text-[var(--text-secondary)]">{c.detail}</td>
                      <td className="px-3 py-2 text-center">
                        <StatusBadge ok={c.ok} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* 7. Snapshot LP Terkunci */}
          {isLocked && activeLead && lockedSnapshot && (
            <section className="rounded-2xl border border-emerald-200 bg-emerald-50/30 p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-emerald-200">
                <div className="flex items-center gap-2">
                  <Lock className="w-4 h-4 text-emerald-700" />
                  <h3 className="text-sm font-extrabold text-emerald-900">
                    Snapshot LP Terkunci (Nilai Tersimpan pada Pesanan)
                  </h3>
                </div>
                <StatusBadge ok okLabel="LP Terkunci" />
              </div>

              <p className="text-[11px] text-emerald-900 leading-relaxed">
                Pesanan <strong>{activeLead.id}</strong> sudah menerapkan hasil LP. Halaman
                Rekomendasi LP menampilkan angka tersimpan berikut, bukan hasil hitung ulang.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[11px]">
                <div className="p-3 rounded-xl bg-[var(--surface-card)] border border-[var(--border-subtle)]">
                  <span className="text-[10px] font-semibold uppercase text-[var(--text-muted)] block">
                    Z tersimpan
                  </span>
                  <span className="font-mono font-black text-sm text-[var(--text-primary)]">
                    {lockedSnapshot.storedTotal !== null
                      ? formatRupiah(lockedSnapshot.storedTotal)
                      : "—"}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-[var(--surface-card)] border border-[var(--border-subtle)]">
                  <span className="text-[10px] font-semibold uppercase text-[var(--text-muted)] block">
                    π tersimpan
                  </span>
                  <span className="font-mono font-black text-sm text-[var(--text-primary)]">
                    {lockedSnapshot.storedProfit !== null
                      ? formatRupiah(lockedSnapshot.storedProfit)
                      : "—"}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-[var(--surface-card)] border border-[var(--border-subtle)]">
                  <span className="text-[10px] font-semibold uppercase text-[var(--text-muted)] block">
                    Plafon klien (R)
                  </span>
                  <span className="font-mono font-black text-sm text-[var(--text-primary)]">
                    {formatRupiah(rec.targetRevenue)}
                  </span>
                </div>
              </div>

              <Formula>
                Hotel terkunci: {activeLead.allocatedVendors?.hotel.name} —{" "}
                {activeLead.allocatedVendors?.hotel.roomType}
                <br />
                Restoran terkunci: {activeLead.allocatedVendors?.restaurant.name} —{" "}
                {activeLead.allocatedVendors?.restaurant.menu}
                <br />
                Armada terkunci: {activeLead.allocatedVendors?.transport.fleet} (
                {activeLead.allocatedVendors?.transport.capacity} kursi)
              </Formula>

              <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)]">
                <table className="w-full text-[11px]">
                  <thead className="bg-[var(--surface-page)] text-[var(--text-muted)]">
                    <tr>
                      <th className="text-left font-semibold px-3 py-2">Komponen Rekonstruksi</th>
                      <th className="text-left font-semibold px-3 py-2">Perhitungan dari Mitra Tersimpan</th>
                      <th className="text-right font-semibold px-3 py-2">Nilai</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-t border-[var(--border-subtle)]">
                      <td className="px-3 py-2 font-semibold">C_hotel</td>
                      <td className="px-3 py-2 font-mono text-[var(--text-secondary)]">
                        {lockedSnapshot.hotelRate !== null
                          ? `${formatRupiah(lockedSnapshot.hotelRate)} × ${lockedSnapshot.roomsNeeded} kamar × ${lockedSnapshot.nights} malam`
                          : `Mitra hotel tidak ditemukan di database`}
                      </td>
                      <td className="px-3 py-2 text-right font-mono">
                        {lockedSnapshot.totalHotelCost !== null
                          ? formatRupiah(lockedSnapshot.totalHotelCost)
                          : "—"}
                      </td>
                    </tr>
                    <tr className="border-t border-[var(--border-subtle)]">
                      <td className="px-3 py-2 font-semibold">C_resto</td>
                      <td className="px-3 py-2 font-mono text-[var(--text-secondary)]">
                        {lockedSnapshot.restaurantRate !== null
                          ? `${formatRupiah(lockedSnapshot.restaurantRate)} × ${lockedSnapshot.mealsSessions} sesi × ${lockedSnapshot.totalMeals} porsi`
                          : `Mitra restoran tidak ditemukan di database`}
                      </td>
                      <td className="px-3 py-2 text-right font-mono">
                        {lockedSnapshot.totalRestoCost !== null
                          ? formatRupiah(lockedSnapshot.totalRestoCost)
                          : "—"}
                      </td>
                    </tr>
                    <tr className="border-t border-[var(--border-subtle)]">
                      <td className="px-3 py-2 font-semibold">C_fleet</td>
                      <td className="px-3 py-2 font-mono text-[var(--text-secondary)]">
                        {lockedSnapshot.fleetParsed
                          ? `${lockedSnapshot.bigBusCount}×50 + ${lockedSnapshot.mediumBusCount}×35 + ${lockedSnapshot.hiaceCount}×15 seat · ${formatRupiah(lockedSnapshot.fleetCostPerDay)}/hari × ${rec.days} hari`
                          : `Format armada tidak dikenali`}
                      </td>
                      <td className="px-3 py-2 text-right font-mono">
                        {lockedSnapshot.fleetParsed ? formatRupiah(lockedSnapshot.totalFleetCost) : "—"}
                      </td>
                    </tr>
                    <tr className="border-t border-[var(--border-subtle)]">
                      <td className="px-3 py-2 font-semibold">C_tiket + C_guide</td>
                      <td className="px-3 py-2 font-mono text-[var(--text-secondary)]">
                        50.000×{formatNum(rec.pax)} + 400.000×{rec.days}
                      </td>
                      <td className="px-3 py-2 text-right font-mono">
                        {formatRupiah(lockedSnapshot.totalTicketCost + lockedSnapshot.totalGuideCost)}
                      </td>
                    </tr>
                    <tr className="border-t-2 border-emerald-200 bg-emerald-50/50">
                      <td className="px-3 py-2 font-black text-emerald-900">Σ komponen</td>
                      <td className="px-3 py-2 font-mono text-emerald-800">
                        {lockedSnapshot.sum !== null ? formatRupiah(lockedSnapshot.sum) : "—"}
                      </td>
                      <td className="px-3 py-2 text-right font-mono font-black text-emerald-800">
                        {lockedSnapshot.sum !== null ? formatRupiah(lockedSnapshot.sum) : "—"}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                {lockedSnapshot.matchesStoredTotal ? (
                  <span className="inline-flex items-center gap-1.5 font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Σ komponen cocok dengan Z tersimpan
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    {lockedSnapshot.deltaToStoredTotal !== null
                      ? `Selisih terhadap Z tersimpan: ${formatRupiah(lockedSnapshot.deltaToStoredTotal)}`
                      : "Tidak dapat direkonstruksi penuh dari data mitra saat ini"}
                  </span>
                )}
                {lockedSnapshot.issues.length > 0 && (
                  <span className="text-[10px] text-amber-800">
                    {lockedSnapshot.issues.join(" ")}
                  </span>
                )}
              </div>

              {!lockedSnapshot.matchesStoredTotal && (
                <p className="text-[11px] text-amber-800 leading-relaxed">
                  Selisih dapat terjadi karena tarif mitra atau data master berubah setelah hasil LP
                  dikunci. Angka yang dipakai sistem untuk pesanan ini tetap nilai tersimpan
                  (Z = {formatRupiah(lockedSnapshot.storedTotal ?? 0)}).
                </p>
              )}
            </section>
          )}

          {/* Footer navigasi */}
          {onBack && (
            <div className="flex items-center justify-between gap-3 pt-1">
              <span className="text-[11px] text-[var(--text-muted)] inline-flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5" />
                Pesanan terpilih: <strong className="text-[var(--text-primary)]">{activeLead.id}</strong>{" "}
                — {activeLead.name}
              </span>
              <Button
                variant="gradient"
                size="sm"
                onClick={onBack}
                className="gap-1.5 text-xs font-semibold shadow-xs"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Kembali ke Rekomendasi LP</span>
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
