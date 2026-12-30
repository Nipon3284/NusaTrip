"use client";

import React from "react";
import {
  AlertTriangle,
  Bus,
  CheckCircle2,
  Compass,
  Gift,
  Hotel,
  Lock,
  ShieldCheck,
  TrendingUp,
  Users,
  Utensils,
} from "lucide-react";
import type { CustomerLeadItem } from "@/lib/data/tour-data";
import {
  CASE_LABELS,
  NUSATRIP_CASE_DATA,
  buildCasePriceSummary,
  describeCaseInfeasible,
  type CaseLeadSolution,
} from "@/lib/lp/nusatrip-case-bridge";

function formatRupiah(num: number): string {
  return "Rp " + Math.round(num).toLocaleString("id-ID");
}

function formatNum(num: number): string {
  return num.toLocaleString("id-ID");
}

export interface CaseLpResultPanelProps {
  lead: CustomerLeadItem;
  solution: CaseLeadSolution;
  /** true jika panel menampilkan hasil tersimpan (LP terkunci) */
  showStored?: boolean;
}

/**
 * Panel hasil solver studi kasus LP NusaTrip (Jakarta & Bandung) untuk halaman
 * Rekomendasi LP. Menampilkan seluruh komponen Z, harga penawaran, batas bawah,
 * dan biaya marjinal — hanya untuk Admin.
 */
export function CaseLpResultPanel({ lead, solution, showStored }: CaseLpResultPanelProps) {
  const result = solution.result;
  const isLocked = Boolean(lead.allocatedVendors?.caseMode);

  if (result.status !== "LAYAK") {
    return (
      <div className="space-y-3 text-xs">
        <div className="p-3.5 rounded-xl border border-rose-200 bg-rose-50/60 flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <span className="font-bold text-rose-900 block">
              Status Solver: TIDAK_LAYAK
            </span>
            <p className="text-[11px] text-rose-800 leading-relaxed">
              {describeCaseInfeasible(result.alasan)} (alasan solver:{" "}
              <strong>{result.alasan}</strong>). Periksa jumlah peserta (aturan tim kesehatan
              mensyaratkan P &gt; 150), anggaran, atau ketersediaan vendor.
            </p>
          </div>
        </div>
        <div className="p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-page)] font-mono text-[11px] text-[var(--text-secondary)]">
          P = {formatNum(result.pax)} · A = {formatRupiah(result.anggaran)} · Status ={" "}
          {result.status}
        </div>
      </div>
    );
  }

  const p = result.pilihan;
  const price = buildCasePriceSummary(result.total_modal);
  const bid = lead.customerBid || lead.budget || 0;
  const belowFloor = bid > 0 && bid < result.harga_batas_bawah;
  const storedZ =
    isLocked && typeof lead.totalModalLP === "number" && lead.totalModalLP > 0
      ? lead.totalModalLP
      : null;
  const displayZ = showStored && storedZ !== null ? storedZ : result.total_modal;
  const displayPrice =
    showStored && storedZ !== null ? buildCasePriceSummary(storedZ) : price;
  const marginalP1 = solution.marginal[0];

  return (
    <div className="space-y-3 text-xs">
      {showStored && storedZ !== null && (
        <div className="p-3 rounded-xl border border-emerald-200 bg-emerald-50/60 flex items-start gap-2.5">
          <Lock className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <span className="font-bold text-emerald-900 block">
              Hasil LP Tersimpan &amp; Sudah Diterapkan
            </span>
            <p className="text-[11px] text-emerald-800 leading-relaxed">
              Z tersimpan <strong>{formatRupiah(displayZ)}</strong> · harga penawaran{" "}
              <strong>{formatRupiah(displayPrice.penawaran)}</strong> · batas bawah{" "}
              <strong>{formatRupiah(displayPrice.batasBawah)}</strong>.
              {Math.abs(displayZ - result.total_modal) > 0 && (
                <>
                  {" "}
                  Hitung ulang dengan ketersediaan vendor saat ini: Z ={" "}
                  {formatRupiah(result.total_modal)}.
                </>
              )}
            </p>
          </div>
        </div>
      )}

      {/* Status LAYAK */}
      <div className="p-3 rounded-xl border border-emerald-200 bg-emerald-50/60 flex items-start gap-2.5">
        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
        <div className="space-y-0.5">
          <span className="font-bold text-emerald-900 block">
            Status LAYAK — Total Modal Minimum Z = {formatRupiah(result.total_modal)}
          </span>
          <p className="text-[11px] text-emerald-800 leading-relaxed">
            {p.bus.nBus} x {p.bus.kode.toUpperCase()} ({p.bus.nama}) ·{" "}
            {p.hotel.jakarta.kode.toUpperCase()} {p.hotel.jakarta.kamar} kamar +{" "}
            {p.hotel.jakarta.extraBed} extra bed · {p.hotel.bandung.kode.toUpperCase()}{" "}
            {p.hotel.bandung.kamar} kamar + {p.hotel.bandung.extraBed} extra bed ·{" "}
            {p.resto.map((r) => r.kode.toUpperCase()).join(", ")} ·{" "}
            {p.wisata.map((w) => w.kode.toUpperCase()).join(", ")} · {p.olehOleh.kode.toUpperCase()}
          </p>
        </div>
      </div>

      {/* Bus */}
      <div className="p-3.5 rounded-xl border border-indigo-200 bg-indigo-50/30 flex items-start gap-3">
        <div className="p-2 rounded-lg bg-indigo-600 text-white shrink-0 mt-0.5">
          <Bus className="w-4 h-4" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="font-extrabold text-sm text-[var(--text-primary)]">
              {p.bus.nBus} x {p.bus.nama}
            </span>
            <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-indigo-100 text-indigo-800">
              {p.bus.kapasitas} kursi/bus · sisa{" "}
              {p.bus.nBus * p.bus.kapasitas - result.pax} kursi
            </span>
          </div>
          <p className="text-[11px] text-[var(--text-muted)] mt-0.5 font-mono">
            {p.bus.nBus} × {formatRupiah(p.bus.tarif)} = {formatRupiah(result.rincian.bus)}
            {"  "}| biaya marjinal P+1 ={" "}
            {marginalP1?.tambahan !== null && marginalP1?.tambahan !== undefined
              ? formatRupiah(marginalP1.tambahan)
              : "—"}
          </p>
        </div>
      </div>

      {/* Hotel Jakarta & Bandung */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {(
          [
            { kota: "jakarta" as const, h: p.hotel.jakarta, biaya: result.rincian.hotelJakarta },
            { kota: "bandung" as const, h: p.hotel.bandung, biaya: result.rincian.hotelBandung },
          ]
        ).map(({ kota, h, biaya }) => (
          <div
            key={kota}
            className="p-3 rounded-xl border border-cyan-200 bg-cyan-50/30 flex items-start gap-2.5"
          >
            <div className="p-1.5 rounded-lg bg-cyan-600 text-white shrink-0 mt-0.5">
              <Hotel className="w-3.5 h-3.5" />
            </div>
            <div className="min-w-0">
              <span className="font-bold text-[var(--text-primary)] block">
                {h.kode.toUpperCase()} — {h.nama}
              </span>
              <span className="text-[10px] text-[var(--text-secondary)] block">
                {CASE_LABELS.kota[kota]} · {h.kamar} kamar + {h.extraBed} extra bed ={" "}
                {h.kamar * h.K + h.extraBed} tempat tidur
              </span>
              <span className="text-[11px] font-mono font-bold text-cyan-800 block mt-0.5">
                {formatRupiah(biaya)}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Makan */}
      <div className="p-3.5 rounded-xl border border-amber-200 bg-amber-50/30 flex items-start gap-3">
        <div className="p-2 rounded-lg bg-amber-500 text-white shrink-0 mt-0.5">
          <Utensils className="w-4 h-4" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="font-extrabold text-sm text-[var(--text-primary)]">
              Makan 6 kali — {formatRupiah(result.rincian.makan)}
            </span>
            <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-amber-100 text-amber-800">
              6 × {formatNum(result.pax)} porsi
            </span>
          </div>
          <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
            {p.resto
              .map(
                (r) =>
                  `${CASE_LABELS.zona[r.zona] ?? r.zona} ${r.frekuensi}x: ${r.kode.toUpperCase()} (${formatRupiah(
                    r.tarif
                  )})`
              )
              .join(" · ")}
          </p>
        </div>
      </div>

      {/* Wisata */}
      <div className="p-3.5 rounded-xl border border-emerald-200 bg-emerald-50/30 flex items-start gap-3">
        <div className="p-2 rounded-lg bg-emerald-600 text-white shrink-0 mt-0.5">
          <Compass className="w-4 h-4" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="font-extrabold text-sm text-[var(--text-primary)]">
              Wisata 6 objek — {formatRupiah(result.rincian.wisata)}
            </span>
            <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800">
              wajib + 2 tambahan termurah / kota
            </span>
          </div>
          <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
            {p.wisata
              .map(
                (w) =>
                  `${w.kode.toUpperCase()} ${w.nama}${w.wajib ? " (wajib)" : ""} — ${formatRupiah(
                    w.tarif
                  )}`
              )
              .join(" · ")}
          </p>
        </div>
      </div>

      {/* Oleh-oleh & Kru */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div className="p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-page)] flex items-start gap-2.5">
          <div className="p-1.5 rounded-lg bg-[var(--surface-card)] text-emerald-600">
            <Gift className="w-3.5 h-3.5" />
          </div>
          <div>
            <span className="font-bold text-[var(--text-primary)] block">
              {p.olehOleh.kode.toUpperCase()} — {p.olehOleh.nama}
            </span>
            <span className="text-[10px] text-[var(--text-muted)]">
              Oleh-oleh · {formatRupiah(result.rincian.olehOleh)}
            </span>
          </div>
        </div>
        <div className="p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-page)] flex items-start gap-2.5">
          <div className="p-1.5 rounded-lg bg-[var(--surface-card)] text-indigo-600">
            <Users className="w-3.5 h-3.5" />
          </div>
          <div>
            <span className="font-bold text-[var(--text-primary)] block">
              {p.kru.tourLeader} TL + {p.kru.kesehatan} Kesehatan + {p.kru.dokumentasi} Dokumentasi
            </span>
            <span className="text-[10px] text-[var(--text-muted)]">
              Kru · {formatRupiah(result.rincian.kru)} (TL{" "}
              {formatRupiah(NUSATRIP_CASE_DATA.kru.tour_leader)}/orang, kesehatan{" "}
              {formatRupiah(NUSATRIP_CASE_DATA.kru.kesehatan)}/orang)
            </span>
          </div>
        </div>
      </div>

      {/* Harga */}
      <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-3.5 space-y-2">
        <div className="flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-indigo-600" />
          <span className="font-extrabold text-[var(--text-primary)]">
            Penetapan Harga (Markup dari Modal)
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
          <div className="p-2.5 rounded-lg bg-[var(--surface-card)] border border-[var(--border-subtle)]">
            <span className="text-[10px] font-semibold uppercase text-[var(--text-muted)] block">
              Total Modal (Z)
            </span>
            <span className="font-mono font-black text-sm text-[var(--text-primary)]">
              {formatRupiah(displayZ)}
            </span>
          </div>
          <div className="p-2.5 rounded-lg bg-[var(--surface-card)] border border-[var(--border-subtle)]">
            <span className="text-[10px] font-semibold uppercase text-[var(--text-muted)] block">
              Harga Penawaran (Z × 1,25)
            </span>
            <span className="font-mono font-black text-sm text-indigo-700">
              {formatRupiah(displayPrice.penawaran)}
            </span>
            <span className="block text-[10px] text-[var(--text-muted)]">
              untung kotor {formatRupiah(displayPrice.penawaran - displayZ)}
            </span>
          </div>
          <div className="p-2.5 rounded-lg bg-[var(--surface-card)] border border-[var(--border-subtle)]">
            <span className="text-[10px] font-semibold uppercase text-[var(--text-muted)] block">
              Harga Batas Bawah (Z × 1,15)
            </span>
            <span className="font-mono font-black text-sm text-indigo-700">
              {formatRupiah(displayPrice.batasBawah)}
            </span>
            <span className="block text-[10px] text-[var(--text-muted)]">
              untung kotor {formatRupiah(displayPrice.batasBawah - displayZ)}
            </span>
          </div>
        </div>
        <div
          className={`p-2.5 rounded-lg border text-[11px] ${
            belowFloor
              ? "border-rose-200 bg-rose-50/60 text-rose-900"
              : "border-emerald-200 bg-emerald-50/60 text-emerald-900"
          }`}
        >
          {belowFloor ? (
            <span className="inline-flex items-center gap-1.5 font-bold">
              <AlertTriangle className="w-3.5 h-3.5" />
              Tawaran pelanggan {formatRupiah(bid)} di bawah batas bawah{" "}
              {formatRupiah(displayPrice.batasBawah)} → tidak boleh disetujui; ajukan counter-offer
              minimal batas bawah.
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 font-bold">
              <ShieldCheck className="w-3.5 h-3.5" />
              Tawaran pelanggan {formatRupiah(bid)} ≥ batas bawah{" "}
              {formatRupiah(displayPrice.batasBawah)} → aman untuk dilanjutkan ke harga penawaran{" "}
              {formatRupiah(displayPrice.penawaran)}.
            </span>
          )}
        </div>
        <p className="text-[10px] text-[var(--text-muted)]">
          Solver: LP relaxation → smart rounding. Biaya marjinal dihitung dengan menjalankan ulang
          solver: Z(P+1) − Z(P) ={" "}
          {marginalP1?.tambahan !== null && marginalP1?.tambahan !== undefined
            ? formatRupiah(marginalP1.tambahan)
            : "—"}
          {marginalP1?.keterangan ? ` (${marginalP1.keterangan})` : ""}.
        </p>
      </div>

      {solution.unavailable.length > 0 && (
        <div className="p-2.5 rounded-lg border border-amber-200 bg-amber-50/60 text-[11px] text-amber-800 flex items-start gap-2">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>
            Vendor ditandai tidak tersedia: <strong>{solution.unavailable.join(", ")}</strong>.
            Solver dijalankan ulang tanpa vendor tersebut.
          </span>
        </div>
      )}
    </div>
  );
}
