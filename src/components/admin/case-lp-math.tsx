"use client";

import React, { useMemo } from "react";
import {
  AlertTriangle,
  Bus,
  Calculator,
  Check,
  CheckCircle2,
  Compass,
  Gift,
  Hotel,
  Layers,
  Lock,
  Sigma,
  TrendingUp,
  Utensils,
  X,
} from "lucide-react";
import type { CustomerLeadItem } from "@/lib/data/tour-data";
import {
  CASE_LABELS,
  NUSATRIP_CASE_ASSUMPTIONS,
  NUSATRIP_CASE_DATA,
  NUSATRIP_CASE_PARAMS,
  buildCaseMathContext,
  buildCasePriceSummary,
  computeCaseLeadSolution,
  describeCaseInfeasible,
  getCaseUnavailableVendors,
  isNusatripCaseLead,
  type NusatripCaseFeasible,
} from "@/lib/lp/nusatrip-case-bridge";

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
  subtitle,
  icon: Icon,
  totalLabel,
  totalValue,
  children,
}: {
  step: string;
  title: string;
  subtitle?: string;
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
          <div>
            <div className="flex items-center gap-2">
              <Icon className="w-4 h-4 text-indigo-600 shrink-0" />
              <h3 className="text-sm font-extrabold text-[var(--text-primary)]">{title}</h3>
            </div>
            {subtitle && (
              <p className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-relaxed">
                {subtitle}
              </p>
            )}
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
    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-700 bg-rose-50 border border-rose-200 px-1.5 py-0.5 rounded whitespace-nowrap">
      <X className="w-3 h-3" />
      <span>{failLabel ?? "Tidak Terpenuhi"}</span>
    </span>
  );
}

function SectionTitle({
  icon: Icon,
  title,
  subtitle,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  subtitle?: string;
}) {
  return (
    <div className="flex items-start gap-2 pb-3 border-b border-[var(--border-subtle)]">
      <Icon className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
      <div>
        <h3 className="text-sm font-extrabold text-[var(--text-primary)]">{title}</h3>
        {subtitle && (
          <p className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-relaxed">{subtitle}</p>
        )}
      </div>
    </div>
  );
}

function SubHeading({
  label,
  title,
  icon: Icon,
}: {
  label: string;
  title: string;
  icon: React.ComponentType<{ className?: string }>;
}) {
  return (
    <div className="flex items-center gap-2 pt-1">
      <span className="inline-flex items-center justify-center w-5 h-5 rounded-md bg-[var(--surface-page)] border border-[var(--border-subtle)] text-indigo-700 shrink-0">
        <Icon className="w-3 h-3" />
      </span>
      <span className="text-[10px] font-black uppercase tracking-wide text-indigo-700 bg-indigo-50 border border-indigo-200 px-1.5 py-0.5 rounded">
        {label}
      </span>
      <span className="text-xs font-extrabold text-[var(--text-primary)]">{title}</span>
    </div>
  );
}

const STEP_ITEMS = [
  { no: "1", label: "Memilih Bus" },
  { no: "2", label: "Memilih Hotel" },
  { no: "3", label: "Makan, Wisata & Kru" },
  { no: "4", label: "Total Biaya & Harga Jual" },
] as const;

export interface CaseLpMathProps {
  lead: CustomerLeadItem;
}

/**
 * Penjelasan matematis untuk pesanan studi kasus LP NusaTrip
 * (Study Tour Jawa Tengah ke Jakarta & Bandung, 175 peserta, 3 hari 2 malam).
 *
 * Alur utama mengikuti 4 langkah penyelesaian presentasi:
 *   1. Memilih Bus
 *   2. Memilih Hotel
 *   3. Makan, Wisata, dan Kru
 *   4. Hasil Akhir dan Keuntungan (total biaya Z → harga jual)
 *
 * Bagian pendukung (analisis sensitivitas, verifikasi kendala, snapshot LP terkunci,
 * asumsi & aturan bisnis) ditempatkan setelah 4 langkah tersebut.
 */
export function CaseLpMath({ lead }: CaseLpMathProps) {
  const isLockedCase = isNusatripCaseLead(lead) && Boolean(lead.allocatedVendors?.caseMode);
  const anggaran = lead.budget && lead.budget > 0 ? lead.budget : lead.customerBid || 0;
  const pax = lead.pax || 0;

  const unavailable = useMemo(
    () => getCaseUnavailableVendors(lead, []),
    [lead]
  );

  const ctx = useMemo(
    () => buildCaseMathContext(pax, anggaran || NUSATRIP_CASE_PARAMS.budget, unavailable),
    [pax, anggaran, unavailable]
  );
  const result = ctx.result;

  // Simulasi vendor batal: bila bus terpilih tidak tersedia (mis. b1),
  // solver dijalankan ulang tanpa bus tersebut (Bagian 8).
  const busVendorBatal = useMemo(() => {
    if (result.status !== "LAYAK") return null;
    const busKode = result.pilihan.bus.kode;
    return computeCaseLeadSolution(
      {
        ...lead,
        vendorTidakTersedia: Array.from(new Set([...unavailable, busKode])),
      },
      []
    );
  }, [lead, result, unavailable]);

  const locked = useMemo(() => {
    if (!isLockedCase) return null;
    return computeCaseLeadSolution(lead, []);
  }, [isLockedCase, lead]);

  const storedZ =
    isLockedCase && typeof lead.totalModalLP === "number" && lead.totalModalLP > 0
      ? lead.totalModalLP
      : isLockedCase && typeof lead.bottomLineCost === "number" && lead.bottomLineCost > 0
      ? lead.bottomLineCost
      : null;
  const storedPenawaran =
    isLockedCase && typeof lead.hargaPenawaran === "number" && lead.hargaPenawaran > 0
      ? lead.hargaPenawaran
      : storedZ !== null
      ? buildCasePriceSummary(storedZ).penawaran
      : null;
  const storedBatasBawah =
    isLockedCase && typeof lead.hargaBatasBawah === "number" && lead.hargaBatasBawah > 0
      ? lead.hargaBatasBawah
      : storedZ !== null
      ? buildCasePriceSummary(storedZ).batasBawah
      : null;

  const displayZ = storedZ ?? (result.status === "LAYAK" ? result.total_modal : 0);
  const displayPenawaran =
    storedPenawaran ?? (result.status === "LAYAK" ? result.harga_penawaran : 0);
  const displayBatasBawah =
    storedBatasBawah ?? (result.status === "LAYAK" ? result.harga_batas_bawah : 0);

  const sol: NusatripCaseFeasible | null = result.status === "LAYAK" ? result : null;
  const price = sol ? buildCasePriceSummary(sol.total_modal) : null;
  const failReason = result.status === "TIDAK_LAYAK" ? result.alasan : "";

  const constraints = useMemo(() => {
    if (!sol) return [];
    const P = sol.pax;
    const bus = sol.pilihan.bus;
    const rows: { id: string; label: string; expr: string; detail: string; ok: boolean }[] = [
      {
        id: "c1-bus-cap",
        label: "Kursi bus >= P, jumlah unit <= stok",
        expr: `${bus.kapasitas} × ${bus.nBus} = ${bus.kapasitas * bus.nBus} ≥ ${P}; ${bus.nBus} ≤ S`,
        detail: `${bus.nBus} x ${bus.kode.toUpperCase()} (${bus.kapasitas} kursi), sisa ${bus.kapasitas * bus.nBus - P} kursi`,
        ok: bus.kapasitas * bus.nBus >= P && bus.nBus <= (NUSATRIP_CASE_DATA.bus.find((b) => b.kode === bus.kode)?.S ?? bus.nBus),
      },
      {
        id: "c2-bus-seragam",
        label: "Semua bus satu jenis (seragam)",
        expr: "x_bus tunggal per jenis",
        detail: `Hanya memakai ${bus.kode.toUpperCase()} (${bus.nBus} unit)`,
        ok: true,
      },
      {
        id: "c3-hotel-jkt",
        label: "Hotel Jakarta: kamar×K + extra bed ≥ P, kamar ≤ S",
        expr: `${sol.pilihan.hotel.jakarta.kamar}×${sol.pilihan.hotel.jakarta.K} + ${sol.pilihan.hotel.jakarta.extraBed} = ${sol.pilihan.hotel.jakarta.kamar * sol.pilihan.hotel.jakarta.K + sol.pilihan.hotel.jakarta.extraBed} ≥ ${P}`,
        detail: `${sol.pilihan.hotel.jakarta.kode.toUpperCase()} — ${sol.pilihan.hotel.jakarta.kamar} kamar + ${sol.pilihan.hotel.jakarta.extraBed} extra bed (satu hotel)`,
        ok: sol.pilihan.hotel.jakarta.kamar * sol.pilihan.hotel.jakarta.K + sol.pilihan.hotel.jakarta.extraBed >= P,
      },
      {
        id: "c4-hotel-bdg",
        label: "Hotel Bandung: kamar×K + extra bed ≥ P, kamar ≤ S",
        expr: `${sol.pilihan.hotel.bandung.kamar}×${sol.pilihan.hotel.bandung.K} + ${sol.pilihan.hotel.bandung.extraBed} = ${sol.pilihan.hotel.bandung.kamar * sol.pilihan.hotel.bandung.K + sol.pilihan.hotel.bandung.extraBed} ≥ ${P}`,
        detail: `${sol.pilihan.hotel.bandung.kode.toUpperCase()} — ${sol.pilihan.hotel.bandung.kamar} kamar + ${sol.pilihan.hotel.bandung.extraBed} extra bed (satu hotel)`,
        ok: sol.pilihan.hotel.bandung.kamar * sol.pilihan.hotel.bandung.K + sol.pilihan.hotel.bandung.extraBed >= P,
      },
      {
        id: "c5-extra-bed",
        label: "Extra bed ≤ kamar (maks. 1 per kamar)",
        expr: `eb ≤ kamar`,
        detail: `Jakarta ${sol.pilihan.hotel.jakarta.extraBed} ≤ ${sol.pilihan.hotel.jakarta.kamar}; Bandung ${sol.pilihan.hotel.bandung.extraBed} ≤ ${sol.pilihan.hotel.bandung.kamar}`,
        ok: sol.pilihan.hotel.jakarta.extraBed <= sol.pilihan.hotel.jakarta.kamar && sol.pilihan.hotel.bandung.extraBed <= sol.pilihan.hotel.bandung.kamar,
      },
      {
        id: "c6-resto",
        label: "Kapasitas resto ≥ P per zona",
        expr: sol.pilihan.resto.map((r) => `${r.kapasitas} ≥ ${P}`).join("; "),
        detail: sol.pilihan.resto
          .map((r) => `${CASE_LABELS.zona[r.zona] ?? r.zona}: ${r.kode.toUpperCase()} (K=${r.kapasitas})`)
          .join(" · "),
        ok: sol.pilihan.resto.every((r) => r.kapasitas >= P),
      },
      {
        id: "c7-wisata",
        label: "Wisata: semua wajib + 2 tambahan per kota",
        expr: "|wajib|=1, |tambahan|=2 tiap kota",
        detail: sol.pilihan.wisata
          .map((w) => `${w.kode.toUpperCase()}${w.wajib ? "*" : ""}`)
          .join(", "),
        ok: sol.pilihan.wisata.filter((w) => w.wajib).length === 2 && sol.pilihan.wisata.length === 6,
      },
      {
        id: "c8-anggaran",
        label: "Z ≤ anggaran maksimal (A)",
        expr: `${formatRupiah(sol.total_modal)} ≤ ${formatRupiah(sol.anggaran)}`,
        detail: `Sisa plafon ${formatRupiah(sol.anggaran - sol.total_modal)}`,
        ok: sol.total_modal <= sol.anggaran,
      },
      {
        id: "c9-integer",
        label: "Semua jumlah bilangan bulat ≥ 0",
        expr: "xᵢⱼ ∈ ℤ≥0",
        detail: `bus ${bus.nBus}, kamar JKT ${sol.pilihan.hotel.jakarta.kamar}, kamar BDG ${sol.pilihan.hotel.bandung.kamar}, extra bed ${sol.pilihan.hotel.jakarta.extraBed}/${sol.pilihan.hotel.bandung.extraBed}`,
        ok: true,
      },
    ];
    return rows;
  }, [sol]);

  const lockedDelta =
    storedZ !== null && sol && Math.abs(storedZ - sol.total_modal) > 0
      ? sol.total_modal - storedZ
      : 0;

  return (
    <div className="space-y-5">
      {/* Header studi kasus */}
      <div className="p-5 sm:p-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-sm">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-bold text-indigo-600 uppercase tracking-widest">
            Linear Programming &bull; Studi Kasus NusaTrip
          </span>
          <span className="text-[10px] font-bold bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded-full border border-indigo-200">
            Min Z
          </span>
          <span className="text-[10px] font-bold bg-cyan-50 text-cyan-700 px-2 py-0.5 rounded-full border border-cyan-200">
            Smart Rounding
          </span>
        </div>
        <h2 className="text-xl sm:text-2xl font-black text-[var(--text-primary)] mt-1 tracking-tight flex items-center gap-2">
          <Sigma className="w-5 h-5 text-indigo-600" />
          <span>Perhitungan Matematis Studi Kasus LP — Study Tour Jakarta &amp; Bandung</span>
        </h2>
        <p className="text-xs text-[var(--text-secondary)] mt-1 max-w-3xl leading-relaxed">
          Pesanan <strong>{lead.id}</strong> — {lead.name}
          {lead.institution ? ` (${lead.institution})` : ""}. Rute Jakarta–Bandung 3 hari 2 malam,
          peserta {formatNum(pax)} orang, anggaran {formatRupiah(anggaran)}.
        </p>

        {/* Stepper 4 langkah penyelesaian */}
        <div className="mt-4 grid grid-cols-2 lg:grid-cols-4 gap-2">
          {STEP_ITEMS.map((s, idx) => (
            <div
              key={s.no}
              className="flex items-center gap-2.5 p-2.5 rounded-xl border border-indigo-200 bg-indigo-50/50"
            >
              <span className="w-6 h-6 rounded-lg bg-indigo-600 text-white text-[11px] font-black flex items-center justify-center shrink-0">
                {s.no}
              </span>
              <span className="text-[11px] font-bold text-indigo-900 leading-tight">
                {s.label}
              </span>
              {idx < STEP_ITEMS.length - 1 && (
                <span className="ml-auto text-indigo-300 text-xs hidden lg:inline">→</span>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Ringkasan parameter & hasil */}
      <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-6 gap-2.5">
        <ParameterTile symbol="P" label="Peserta" value={`${formatNum(pax)} orang`} />
        <ParameterTile symbol="D" label="Durasi" value={`${lead.days || 3} hari`} />
        <ParameterTile
          symbol="M"
          label="Menginap"
          value={`${lead.days && lead.days > 1 ? lead.days - 1 : NUSATRIP_CASE_PARAMS.nights} malam`}
        />
        <ParameterTile symbol="A" label="Anggaran Maks" value={formatRupiah(anggaran)} />
        <ParameterTile
          symbol="Z"
          label="Total Modal Minimum"
          value={formatRupiah(displayZ)}
          note={storedZ !== null ? "Z tersimpan (LP terkunci)" : "Hasil solver"}
        />
        <ParameterTile
          symbol="LP"
          label="Status Pesanan"
          value={isLockedCase ? "LP Terkunci" : "Belum Terkunci"}
          note={isLockedCase ? "Snapshot tersimpan" : "Dihitung langsung"}
        />
      </div>

      {/* Pesan terkunci */}
      {isLockedCase && storedZ !== null && (
        <div className="p-3.5 rounded-xl border border-emerald-200 bg-emerald-50/60 text-[11px] text-emerald-900 flex items-start gap-2.5">
          <Lock className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
          <div className="space-y-1 leading-relaxed">
            <p>
              <strong>Pesanan ini LP Terkunci.</strong> Z tersimpan {formatRupiah(storedZ)}, harga
              penawaran {formatRupiah(displayPenawaran ?? 0)}, batas bawah{" "}
              {formatRupiah(displayBatasBawah ?? 0)}. Tawaran pelanggan di bawah batas bawah tidak
              boleh disetujui.
            </p>
            {lockedDelta !== 0 && (
              <p className="text-amber-800">
                Hitung ulang dengan ketersediaan vendor saat ini menghasilkan Z{" "}
                {formatRupiah(sol?.total_modal ?? 0)} (selisih {formatRupiah(lockedDelta)}). Angka
                yang berlaku untuk pesanan ini tetap nilai tersimpan; jalankan ulang solver hanya
                bila ada vendor batal.
              </p>
            )}
          </div>
        </div>
      )}

      {/* Cara Kerja LP (slide 3) */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-xs space-y-4">
        <SectionTitle
          icon={Layers}
          title="Cara Kerja Linear Programming"
          subtitle="Empat langkah penyelesaian: saring vendor → hitung LP & smart rounding → total biaya → harga jual."
        />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[11px]">
          <div className="p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-page)]">
            <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-muted)] block">
              Apa yang dicari?
            </span>
            <span className="font-bold text-[var(--text-primary)] block mt-1">
              Jumlah bus, kamar, extra bed, dan pilihan vendor
            </span>
          </div>
          <div className="p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-page)]">
            <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-muted)] block">
              Apa targetnya?
            </span>
            <span className="font-bold text-[var(--text-primary)] block mt-1">
              Total biaya modal (Z) sekecil mungkin
            </span>
          </div>
          <div className="p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-page)]">
            <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-muted)] block">
              Apa syaratnya?
            </span>
            <span className="font-bold text-[var(--text-primary)] block mt-1">
              {formatNum(pax)} orang tertampung, stok cukup, Z ≤ {formatRupiah(anggaran)}
            </span>
          </div>
        </div>
        <div className="space-y-2">
          <Formula className="text-xs sm:text-sm font-bold">
            min Z = C_bus + C_hotel_jakarta + C_hotel_bandung + C_makan + C_wisata + C_oleh + C_kru
          </Formula>
          <details className="text-[11px]">
            <summary className="cursor-pointer font-semibold text-indigo-700">
              Lihat formulasi lengkap &amp; kendala model
            </summary>
            <div className="mt-2 grid grid-cols-1 lg:grid-cols-2 gap-2">
              <Formula>
                C_bus = Σⱼ (nⱼ × tarif_busⱼ) + n_bus × honor_TL
                <br />
                nⱼ = ⌈P / Kⱼ⌉, nⱼ ≤ Sⱼ, hanya satu jenis bus
                <br />
                C_hotel_kota = kamar × tarif_kamar + extra_bed × tarif_extra_bed
                <br />
                kamar × K + extra_bed ≥ P, kamar ≤ S, extra_bed ≤ kamar
                <br />
                C_makan = Σ_zona (tarif_r × P × frekuensi_r)
                <br />
                K_r ≥ P
              </Formula>
              <Formula>
                C_wisata = Σ_kota (Σ_wajib tarif + 2 tambahan termurah) × P
                <br />
                C_oleh = tarif_oleh_terpilih
                <br />
                C_kru = n_bus × 1.500.000 + n_kes × 1.350.000 + 2 × 1.500.000
                <br />
                Z ≤ A (anggaran maksimal)
                <br />
                Harga penawaran = Z × 125/100
                <br />
                Harga batas bawah = Z × 115/100
              </Formula>
            </div>
          </details>
          {lead.days && lead.days !== NUSATRIP_CASE_ASSUMPTIONS.durasiDidukungHari && (
            <div className="p-2.5 rounded-lg border border-amber-200 bg-amber-50/60 text-[11px] text-amber-800 flex items-start gap-2">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>
                [ASUMSI] Tarif bus simulasi berlaku untuk paket 3 hari. Durasi pesanan ini{" "}
                {lead.days} hari; aturan durasi lain belum ditentukan sehingga perhitungan tetap
                memakai tarif paket 3 hari.
              </span>
            </div>
          )}
          {unavailable.length > 0 && (
            <div className="p-2.5 rounded-lg border border-rose-200 bg-rose-50/60 text-[11px] text-rose-800 flex items-start gap-2">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>
                Vendor yang ditandai tidak tersedia (batal):{" "}
                <strong>{unavailable.join(", ")}</strong>. Solver dijalankan ulang tanpa vendor
                tersebut.
              </span>
            </div>
          )}
        </div>
      </section>

      {!sol ? (
        <section className="rounded-2xl border border-rose-200 bg-rose-50/50 p-5 shadow-xs space-y-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600" />
            <h3 className="text-sm font-extrabold text-rose-900">
              Status: TIDAK_LAYAK — {describeCaseInfeasible(failReason)}
            </h3>
          </div>
          <Formula>
            Status = TIDAK_LAYAK
            <br />
            Alasan solver = &quot;{failReason}&quot;
            <br />
            P = {formatNum(pax)} peserta; A = {formatRupiah(anggaran)}
          </Formula>
          <p className="text-[11px] text-rose-800 leading-relaxed">
            {failReason === "Anggaran tidak cukup"
              ? "Total modal minimum Z melebihi anggaran maksimal pelanggan. Perlu penyesuaian anggaran, kelas fasilitas, atau jumlah peserta."
              : "Perlu penyesuaian parameter pesanan atau ketersediaan vendor agar model memiliki solusi layak."}
          </p>
        </section>
      ) : (
        <>
          {/* LANGKAH 1 — BUS */}
          <StepCard
            step="1"
            title="Langkah 1: Memilih Bus"
            subtitle="Saring vendor → hitung LP per jenis bus (harga/kursi & bⱼ = P/K) → smart rounding → pilih yang termurah."
            icon={Bus}
            totalLabel="Z₁ = C_bus"
            totalValue={formatRupiah(sol.rincian.bus)}
          >
            <Formula>
              min Z&apos; = 12,6b₁ + 11,4b₂ + 10,5b₃ + 7,5b₄ (juta rupiah)
              <br />
              Syarat: 59b₁ + 50b₂ + 45b₃ + 31b₄ = {formatNum(sol.pax)}; b₁ ≤ 5, b₂ ≤ 6, b₃ ≤ 5, b₄ ≤ 4;
              semua bⱼ = 0 dan hanya satu jenis bus
            </Formula>
            <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
              <table className="w-full text-[11px]">
                <thead className="bg-[var(--surface-page)] text-[var(--text-muted)]">
                  <tr>
                    <th className="text-left font-semibold px-3 py-2">Jenis Bus</th>
                    <th className="text-right font-semibold px-3 py-2">Kursi (K)</th>
                    <th className="text-right font-semibold px-3 py-2">Sewa 3 Hari</th>
                    <th className="text-right font-semibold px-3 py-2">Harga / Kursi</th>
                    <th className="text-right font-semibold px-3 py-2">bⱼ = P / K</th>
                    <th className="text-right font-semibold px-3 py-2">Smart Rounding ⌈bⱼ⌉</th>
                    <th className="text-right font-semibold px-3 py-2">Stok S</th>
                    <th className="text-right font-semibold px-3 py-2">Total + TL</th>
                    <th className="text-left font-semibold px-3 py-2">Evaluasi</th>
                  </tr>
                </thead>
                <tbody>
                  {ctx.busRows.map((b) => (
                    <tr
                      key={b.kode}
                      className={`border-t border-[var(--border-subtle)] ${
                        b.dipilih ? "bg-indigo-50/60 font-semibold" : ""
                      }`}
                    >
                      <td className="px-3 py-2 text-[var(--text-primary)]">
                        <span className="inline-flex items-center gap-1.5">
                          {b.dipilih && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
                          {b.kode.toUpperCase()} — {b.nama}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-right font-mono">{b.K}</td>
                      <td className="px-3 py-2 text-right font-mono">{formatRupiah(b.tarif)}</td>
                      <td className="px-3 py-2 text-right font-mono">{formatRupiah(Math.round(b.perKursi))}</td>
                      <td className="px-3 py-2 text-right font-mono">{b.bRelaksasi.toFixed(2).replace(".", ",")}</td>
                      <td className="px-3 py-2 text-right font-mono">{b.nBulat}</td>
                      <td className="px-3 py-2 text-right font-mono">{b.S}</td>
                      <td className="px-3 py-2 text-right font-mono">{formatRupiah(b.totalDenganTL)}</td>
                      <td className="px-3 py-2">
                        {b.dipilih ? (
                          <StatusBadge ok okLabel="Terpilih — termurah" />
                        ) : !b.stokCukup ? (
                          <span className="text-[10px] text-rose-700">
                            {b.nBulat} unit &gt; stok {b.S} → dibuang
                          </span>
                        ) : (
                          <span className="text-[10px] text-[var(--text-muted)]">
                            Lolos kendala, total lebih tinggi
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Formula>
              bⱼ = {formatNum(sol.pax)} ÷ {sol.pilihan.bus.kapasitas} ={" "}
              {(sol.pax / sol.pilihan.bus.kapasitas).toFixed(2).replace(".", ",")} → smart rounding
              ⌈{(sol.pax / sol.pilihan.bus.kapasitas).toFixed(2).replace(".", ",")}⌉ ={" "}
              {sol.pilihan.bus.nBus} bus
              <br />
              Z₁ = {sol.pilihan.bus.nBus} × {formatRupiah(sol.pilihan.bus.tarif)} ={" "}
              {formatRupiah(sol.pilihan.bus.nBus * sol.pilihan.bus.tarif)}
              <br />
              Total dengan TL = {sol.pilihan.bus.nBus} × ({formatRupiah(sol.pilihan.bus.tarif)} +{" "}
              {formatRupiah(sol.pilihan.bus.honorTLPerBus)}) ={" "}
              {formatRupiah(sol.pilihan.bus.totalDenganTL)}
            </Formula>
            <div className="p-2.5 rounded-lg border border-indigo-200 bg-indigo-50/50 text-[11px] text-indigo-900">
              Armada terpilih: <strong>{sol.pilihan.bus.nBus} x {sol.pilihan.bus.kode.toUpperCase()}</strong>{" "}
              ({sol.pilihan.bus.nama}, {sol.pilihan.bus.kapasitas} kursi/bus ={" "}
              {formatNum(sol.pilihan.bus.nBus * sol.pilihan.bus.kapasitas)} kursi untuk{" "}
              {formatNum(sol.pax)} peserta, sisa{" "}
              {formatNum(sol.pilihan.bus.nBus * sol.pilihan.bus.kapasitas - sol.pax)} kursi). Honor TL
              mengikuti jumlah bus, sehingga ikut dipertimbangkan saat memilih bus.
            </div>
          </StepCard>

          {/* LANGKAH 2 — HOTEL */}
          <StepCard
            step="2"
            title="Langkah 2: Memilih Hotel"
            subtitle="Satu rombongan menginap di satu hotel per kota → hitung LP kamar + extra bed → smart rounding → pilih termurah."
            icon={Hotel}
            totalLabel="Z₂ = C_hotel"
            totalValue={formatRupiah(sol.rincian.hotelJakarta + sol.rincian.hotelBandung)}
          >
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
              <Formula>
                Jakarta (hJ1): Min 540.000h + 160.000e
                <br />
                Syarat: 4h + e ≥ {formatNum(sol.pax)} → h = {formatNum(sol.pax)} ÷ 4 ={" "}
                {(sol.pax / 4).toFixed(2).replace(".", ",")} kamar
              </Formula>
              <Formula>
                Bandung (hB2): Min 490.000h + 150.000e
                <br />
                Syarat: 4h + e ≥ {formatNum(sol.pax)} → h = {formatNum(sol.pax)} ÷ 4 ={" "}
                {(sol.pax / 4).toFixed(2).replace(".", ",")} kamar
              </Formula>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {(
                [
                  { kota: "jakarta" as const, rows: ctx.hotelRows.jakarta, chosen: sol.pilihan.hotel.jakarta },
                  { kota: "bandung" as const, rows: ctx.hotelRows.bandung, chosen: sol.pilihan.hotel.bandung },
                ]
              ).map(({ kota, rows, chosen }) => (
                <div key={kota} className="rounded-xl border border-[var(--border-subtle)] overflow-hidden">
                  <div className="px-3 py-2 bg-[var(--surface-page)] border-b border-[var(--border-subtle)]">
                    <span className="text-[11px] font-extrabold text-[var(--text-primary)]">
                      Pilihan {CASE_LABELS.kota[kota]} — {chosen.kode.toUpperCase()} ({chosen.nama})
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-[11px]">
                      <thead className="bg-[var(--surface-page)] text-[var(--text-muted)]">
                        <tr>
                          <th className="text-left font-semibold px-3 py-1.5">Pilihan (per malam)</th>
                          <th className="text-right font-semibold px-3 py-1.5">Kamar</th>
                          <th className="text-right font-semibold px-3 py-1.5">Extra Bed</th>
                          <th className="text-right font-semibold px-3 py-1.5">Biaya</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((r) => {
                          const isChosen =
                            r.kamar === chosen.kamar && r.extraBed === chosen.extraBed;
                          return (
                            <tr
                              key={`${kota}-${r.kamar}`}
                              className={`border-t border-[var(--border-subtle)] ${
                                isChosen ? "bg-indigo-50/60 font-semibold" : ""
                              }`}
                            >
                              <td className="px-3 py-1.5 text-[var(--text-primary)]">
                                {r.kamar} kamar{r.extraBed > 0 ? ` + ${r.extraBed} extra bed` : ""}
                                {isChosen && (
                                  <CheckCircle2 className="inline w-3 h-3 text-emerald-600 ml-1.5" />
                                )}
                              </td>
                              <td className="px-3 py-1.5 text-right font-mono">{r.kamar}</td>
                              <td className="px-3 py-1.5 text-right font-mono">{r.extraBed}</td>
                              <td className="px-3 py-1.5 text-right font-mono">{formatRupiah(r.biaya)}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </div>

            <Formula>
              Jakarta = {sol.pilihan.hotel.jakarta.kamar} × {formatRupiah(sol.pilihan.hotel.jakarta.tarif)} +{" "}
              {sol.pilihan.hotel.jakarta.extraBed} × {formatRupiah(sol.pilihan.hotel.jakarta.extraBedTarif)} ={" "}
              {formatRupiah(sol.pilihan.hotel.jakarta.biaya)}
              <br />
              Bandung = {sol.pilihan.hotel.bandung.kamar} × {formatRupiah(sol.pilihan.hotel.bandung.tarif)} +{" "}
              {sol.pilihan.hotel.bandung.extraBed} × {formatRupiah(sol.pilihan.hotel.bandung.extraBedTarif)} ={" "}
              {formatRupiah(sol.pilihan.hotel.bandung.biaya)}
              <br />
              Z₂ = {formatRupiah(sol.pilihan.hotel.jakarta.biaya)} +{" "}
              {formatRupiah(sol.pilihan.hotel.bandung.biaya)} ={" "}
              {formatRupiah(sol.rincian.hotelJakarta + sol.rincian.hotelBandung)}
            </Formula>
            <div className="p-2.5 rounded-lg border border-cyan-200 bg-cyan-50/50 text-[11px] text-cyan-900 space-y-1">
              <p>
                <strong>Aturan satu hotel per kota:</strong> Hotel Jakarta{" "}
                {sol.pilihan.hotel.jakarta.kode.toUpperCase()} ({sol.pilihan.hotel.jakarta.kamar} kamar +{" "}
                {sol.pilihan.hotel.jakarta.extraBed} extra bed) dan Hotel Bandung{" "}
                {sol.pilihan.hotel.bandung.kode.toUpperCase()} ({sol.pilihan.hotel.bandung.kamar} kamar +{" "}
                {sol.pilihan.hotel.bandung.extraBed} extra bed). Aturan ini mencegah campuran hotel
                yang sempat tampak lebih murah (43 kamar hJ1 + 1 kamar hJ3) sebelum koreksi spesifikasi.
              </p>
              <p>
                Extra bed wajib masuk fungsi tujuan dan kendala, maksimal 1 extra bed per kamar
                (extra bed ≤ kamar). Setiap hotel 1 malam; tarif tidak dikalikan jumlah malam.
              </p>
            </div>
          </StepCard>

          {/* LANGKAH 3 — MAKAN, WISATA, KRU */}
          <StepCard
            step="3"
            title="Langkah 3: Makan, Wisata, dan Kru"
            subtitle="Saring vendor per komponen → pilih yang termurah yang lolos kendala → jumlahkan Z₃."
            icon={Utensils}
            totalLabel="Z₃ = C_makan + C_wisata + C_oleh + C_kru"
            totalValue={formatRupiah(
              sol.rincian.makan +
                sol.rincian.wisata +
                sol.rincian.olehOleh +
                sol.rincian.kru
            )}
          >
            {/* 3A. Makan */}
            <SubHeading label="A" title="Makan 6 kali (per zona, kapasitas ≥ P)" icon={Utensils} />
            <Formula>
              C_makan = Σ_zona (tarif termurah × P × frekuensi)
              <br />
              = ({sol.pilihan.resto.map((r) => `${formatNum(r.tarif)}×${r.frekuensi}`).join(" + ")}) ×{" "}
              {formatNum(sol.pax)}
              <br />
              = {formatRupiah(sol.pilihan.resto.reduce((a, r) => a + r.tarif * r.frekuensi, 0))} ×{" "}
              {formatNum(sol.pax)} = {formatRupiah(sol.rincian.makan)}
            </Formula>
            <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
              <table className="w-full text-[11px]">
                <thead className="bg-[var(--surface-page)] text-[var(--text-muted)]">
                  <tr>
                    <th className="text-left font-semibold px-3 py-2">Zona</th>
                    <th className="text-left font-semibold px-3 py-2">Resto</th>
                    <th className="text-right font-semibold px-3 py-2">Kapasitas</th>
                    <th className="text-right font-semibold px-3 py-2">Tarif / Porsi</th>
                    <th className="text-right font-semibold px-3 py-2">Frekuensi</th>
                    <th className="text-right font-semibold px-3 py-2">Total Porsi</th>
                    <th className="text-right font-semibold px-3 py-2">Biaya</th>
                  </tr>
                </thead>
                <tbody>
                  {sol.pilihan.resto.map((r) => (
                    <tr key={r.kode} className="border-t border-[var(--border-subtle)]">
                      <td className="px-3 py-2 font-semibold text-[var(--text-primary)]">
                        {CASE_LABELS.zona[r.zona] ?? r.zona}
                      </td>
                      <td className="px-3 py-2 text-[var(--text-secondary)]">
                        {r.kode.toUpperCase()} — {r.nama}
                      </td>
                      <td className="px-3 py-2 text-right font-mono">{r.kapasitas} ≥ {sol.pax}</td>
                      <td className="px-3 py-2 text-right font-mono">{formatRupiah(r.tarif)}</td>
                      <td className="px-3 py-2 text-right font-mono">{r.frekuensi}×</td>
                      <td className="px-3 py-2 text-right font-mono">{formatNum(r.porsi)}</td>
                      <td className="px-3 py-2 text-right font-mono font-semibold">{formatRupiah(r.biaya)}</td>
                    </tr>
                  ))}
                  <tr className="border-t-2 border-indigo-200 bg-indigo-50/50">
                    <td colSpan={6} className="px-3 py-2 text-right font-black text-indigo-900">
                      Total C_makan (6 kali makan)
                    </td>
                    <td className="px-3 py-2 text-right font-mono font-black text-indigo-700">
                      {formatRupiah(sol.rincian.makan)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <details className="text-[11px] text-[var(--text-secondary)]">
              <summary className="cursor-pointer font-semibold text-indigo-700">
                Lihat evaluasi seluruh kandidat resto per zona
              </summary>
              <div className="mt-2 overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
                <table className="w-full text-[11px]">
                  <thead className="bg-[var(--surface-page)] text-[var(--text-muted)]">
                    <tr>
                      <th className="text-left font-semibold px-3 py-1.5">Zona</th>
                      <th className="text-left font-semibold px-3 py-1.5">Resto</th>
                      <th className="text-right font-semibold px-3 py-1.5">Kapasitas</th>
                      <th className="text-right font-semibold px-3 py-1.5">Tarif</th>
                      <th className="text-left font-semibold px-3 py-1.5">Evaluasi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ctx.restoRows.map((r) => (
                      <tr key={`${r.zona}-${r.kode}`} className="border-t border-[var(--border-subtle)]">
                        <td className="px-3 py-1.5">{CASE_LABELS.zona[r.zona] ?? r.zona}</td>
                        <td className="px-3 py-1.5">{r.kode.toUpperCase()} — {r.nama}</td>
                        <td className="px-3 py-1.5 text-right font-mono">{r.K}</td>
                        <td className="px-3 py-1.5 text-right font-mono">{formatRupiah(r.tarif)}</td>
                        <td className="px-3 py-1.5">
                          {r.dipilih ? (
                            <StatusBadge ok okLabel="Terpilih — termurah & muat" />
                          ) : !r.kapasitasCukup ? (
                            <span className="text-[10px] text-rose-700">Kapasitas &lt; P → dibuang</span>
                          ) : (
                            <span className="text-[10px] text-[var(--text-muted)]">Muat, tarif lebih tinggi</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>

            {/* 3B. Wisata */}
            <SubHeading label="B" title="Wisata 6 objek (tiap kota: 1 wajib + 2 tambahan termurah)" icon={Compass} />
            <Formula>
              C_wisata = Σ_kota (Σ_wajib tarif + 2 tambahan termurah) × P
              <br />
              = ({sol.pilihan.wisata.filter((w) => w.wajib).map((w) => formatNum(w.tarif)).join(" + ")} +{" "}
              {sol.pilihan.wisata
                .filter((w) => !w.wajib)
                .map((w) => formatNum(w.tarif))
                .join(" + ")}) × {formatNum(sol.pax)}
              <br />
              = {formatRupiah(sol.pilihan.wisata.reduce((a, w) => a + w.tarif, 0))} ×{" "}
              {formatNum(sol.pax)} = {formatRupiah(sol.rincian.wisata)}
            </Formula>
            <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
              <table className="w-full text-[11px]">
                <thead className="bg-[var(--surface-page)] text-[var(--text-muted)]">
                  <tr>
                    <th className="text-left font-semibold px-3 py-2">Kota</th>
                    <th className="text-left font-semibold px-3 py-2">Objek Wisata</th>
                    <th className="text-center font-semibold px-3 py-2">Status</th>
                    <th className="text-right font-semibold px-3 py-2">Jarak (km)</th>
                    <th className="text-right font-semibold px-3 py-2">Tarif / Orang</th>
                    <th className="text-right font-semibold px-3 py-2">Biaya (× P)</th>
                  </tr>
                </thead>
                <tbody>
                  {sol.pilihan.wisata.map((w) => (
                    <tr key={w.kode} className="border-t border-[var(--border-subtle)]">
                      <td className="px-3 py-2 font-semibold text-[var(--text-primary)]">
                        {CASE_LABELS.kota[w.kota] ?? w.kota}
                      </td>
                      <td className="px-3 py-2 text-[var(--text-secondary)]">
                        {w.kode.toUpperCase()} — {w.nama}
                      </td>
                      <td className="px-3 py-2 text-center">
                        <span
                          className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${
                            w.wajib
                              ? "text-indigo-700 bg-indigo-50 border-indigo-200"
                              : "text-emerald-700 bg-emerald-50 border-emerald-200"
                          }`}
                        >
                          {w.wajib ? "Wajib *" : "Tambahan termurah"}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-right font-mono">{w.km.toFixed(1).replace(".", ",")}</td>
                      <td className="px-3 py-2 text-right font-mono">{formatRupiah(w.tarif)}</td>
                      <td className="px-3 py-2 text-right font-mono font-semibold">{formatRupiah(w.biaya)}</td>
                    </tr>
                  ))}
                  <tr className="border-t-2 border-indigo-200 bg-indigo-50/50">
                    <td colSpan={5} className="px-3 py-2 text-right font-black text-indigo-900">
                      Total C_wisata (6 objek × {formatNum(sol.pax)} peserta)
                    </td>
                    <td className="px-3 py-2 text-right font-mono font-black text-indigo-700">
                      {formatRupiah(sol.rincian.wisata)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <details className="text-[11px] text-[var(--text-secondary)]">
              <summary className="cursor-pointer font-semibold text-indigo-700">
                Lihat evaluasi seluruh objek wisata per kota
              </summary>
              <div className="mt-2 overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
                <table className="w-full text-[11px]">
                  <thead className="bg-[var(--surface-page)] text-[var(--text-muted)]">
                    <tr>
                      <th className="text-left font-semibold px-3 py-1.5">Kota</th>
                      <th className="text-left font-semibold px-3 py-1.5">Objek</th>
                      <th className="text-center font-semibold px-3 py-1.5">Jenis</th>
                      <th className="text-right font-semibold px-3 py-1.5">Jarak</th>
                      <th className="text-right font-semibold px-3 py-1.5">Tarif</th>
                      <th className="text-left font-semibold px-3 py-1.5">Evaluasi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ctx.wisataRows.map((w) => (
                      <tr key={w.kode} className="border-t border-[var(--border-subtle)]">
                        <td className="px-3 py-1.5">{CASE_LABELS.kota[w.kota] ?? w.kota}</td>
                        <td className="px-3 py-1.5">{w.kode.toUpperCase()} — {w.nama}</td>
                        <td className="px-3 py-1.5 text-center">{w.wajib ? "Wajib" : "Tambahan"}</td>
                        <td className="px-3 py-1.5 text-right font-mono">{w.km.toFixed(1).replace(".", ",")} km</td>
                        <td className="px-3 py-1.5 text-right font-mono">{formatRupiah(w.tarif)}</td>
                        <td className="px-3 py-1.5">
                          {w.dipilih ? (
                            <StatusBadge ok okLabel="Terpilih" />
                          ) : w.wajib ? (
                            <span className="text-[10px] text-rose-700">Wajib tidak tersedia</span>
                          ) : (
                            <span className="text-[10px] text-[var(--text-muted)]">Tarif lebih tinggi</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
            <p className="text-[10px] text-[var(--text-muted)] leading-relaxed">
              * Wisata wajib. Objek lainnya dipilih yang termurah. [ASUMSI] Belum ada batas radius
              wisata tambahan (termasuk Monas 7,8 km).
            </p>

            {/* 3C. Oleh-oleh & 3D. Kru */}
            <SubHeading label="C" title="Oleh-oleh & Kru" icon={Gift} />
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
              <Formula>
                Oleh-oleh: pilih tarif termurah; jika sama, urutan kode pertama
                <br />
                Terpilih: {sol.pilihan.olehOleh.kode.toUpperCase()} — {sol.pilihan.olehOleh.nama}
                <br />
                C_oleh = {formatRupiah(sol.pilihan.olehOleh.tarif)}
              </Formula>
              <Formula>
                TL = jumlah bus = {sol.pilihan.kru.tourLeader} → {sol.pilihan.kru.tourLeader} ×{" "}
                {formatRupiah(NUSATRIP_CASE_DATA.kru.tour_leader)} ={" "}
                {formatRupiah(sol.pilihan.kru.biayaTourLeader)}
                <br />
                Kesehatan: P = {formatNum(sol.pax)} &gt; 150 → {sol.pilihan.kru.kesehatan} tim ={" "}
                {formatRupiah(sol.pilihan.kru.biayaKesehatan)}
                <br />
                Dokumentasi: {sol.pilihan.kru.dokumentasi} tim ={" "}
                {formatRupiah(sol.pilihan.kru.biayaDokumentasi)}
              </Formula>
            </div>
            <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
              <table className="w-full text-[11px]">
                <thead className="bg-[var(--surface-page)] text-[var(--text-muted)]">
                  <tr>
                    <th className="text-left font-semibold px-3 py-2">Komponen</th>
                    <th className="text-left font-semibold px-3 py-2">Vendor / Rincian</th>
                    <th className="text-right font-semibold px-3 py-2">Jumlah</th>
                    <th className="text-right font-semibold px-3 py-2">Biaya</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-t border-[var(--border-subtle)]">
                    <td className="px-3 py-2 font-semibold text-[var(--text-primary)]">Oleh-oleh</td>
                    <td className="px-3 py-2 text-[var(--text-secondary)]">
                      {sol.pilihan.olehOleh.kode.toUpperCase()} — {sol.pilihan.olehOleh.nama}
                    </td>
                    <td className="px-3 py-2 text-right font-mono">1</td>
                    <td className="px-3 py-2 text-right font-mono">{formatRupiah(sol.rincian.olehOleh)}</td>
                  </tr>
                  <tr className="border-t border-[var(--border-subtle)]">
                    <td className="px-3 py-2 font-semibold text-[var(--text-primary)]">Tour Leader</td>
                    <td className="px-3 py-2 text-[var(--text-secondary)]">
                      1 per bus × {sol.pilihan.kru.tourLeader} bus
                    </td>
                    <td className="px-3 py-2 text-right font-mono">{sol.pilihan.kru.tourLeader}</td>
                    <td className="px-3 py-2 text-right font-mono">{formatRupiah(sol.pilihan.kru.biayaTourLeader)}</td>
                  </tr>
                  <tr className="border-t border-[var(--border-subtle)]">
                    <td className="px-3 py-2 font-semibold text-[var(--text-primary)]">Tim Kesehatan</td>
                    <td className="px-3 py-2 text-[var(--text-secondary)]">
                      P &gt; 150 → 2 tim
                    </td>
                    <td className="px-3 py-2 text-right font-mono">{sol.pilihan.kru.kesehatan}</td>
                    <td className="px-3 py-2 text-right font-mono">{formatRupiah(sol.pilihan.kru.biayaKesehatan)}</td>
                  </tr>
                  <tr className="border-t border-[var(--border-subtle)]">
                    <td className="px-3 py-2 font-semibold text-[var(--text-primary)]">Tim Dokumentasi</td>
                    <td className="px-3 py-2 text-[var(--text-secondary)]">2 tim</td>
                    <td className="px-3 py-2 text-right font-mono">{sol.pilihan.kru.dokumentasi}</td>
                    <td className="px-3 py-2 text-right font-mono">{formatRupiah(sol.pilihan.kru.biayaDokumentasi)}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <Formula className="font-bold">
              Z₃ = (C_makan + C_wisata) + C_oleh + C_kru
              <br />
              = ({formatRupiah(sol.rincian.makan)} + {formatRupiah(sol.rincian.wisata)}) +{" "}
              {formatRupiah(sol.rincian.olehOleh)} + {formatRupiah(sol.rincian.kru)} ={" "}
              {formatRupiah(
                sol.rincian.makan +
                  sol.rincian.wisata +
                  sol.rincian.olehOleh +
                  sol.rincian.kru
              )}
            </Formula>
            <p className="text-[10px] text-[var(--text-muted)] leading-relaxed">
              Catatan presentasi: kamar kru belum dihitung; kru diasumsikan tanpa kursi tambahan.
              Jika P ≤ 150, jumlah tim kesehatan belum ditentukan (solver mengembalikan TIDAK_LAYAK
              dan menunggu keputusan pemilik proyek).
            </p>
          </StepCard>

          {/* LANGKAH 4 — HASIL AKHIR & KEUNTUNGAN */}
          <StepCard
            step="4"
            title="Langkah 4: Hasil Akhir dan Keuntungan"
            subtitle="Total biaya modal Z = Z₁ + Z₂ + Z₃ → cek Z ≤ A → harga penawaran (Z × 1,25) dan batas terendah nego (Z × 1,15)."
            icon={Calculator}
            totalLabel="Total Modal (Z)"
            totalValue={formatRupiah(sol.total_modal)}
          >
            <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
              <table className="w-full text-[11px]">
                <thead className="bg-[var(--surface-page)] text-[var(--text-muted)]">
                  <tr>
                    <th className="text-left font-semibold px-3 py-2">Biaya Modal</th>
                    <th className="text-left font-semibold px-3 py-2">Rincian Pilihan</th>
                    <th className="text-right font-semibold px-3 py-2">Jumlah (Rp)</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    {
                      label: "Bus (Z₁)",
                      detail: `${sol.pilihan.bus.nBus} × ${sol.pilihan.bus.kode.toUpperCase()} (${sol.pilihan.bus.nama})`,
                      value: sol.rincian.bus,
                    },
                    {
                      label: "Hotel (Z₂)",
                      detail: `JKT ${sol.pilihan.hotel.jakarta.kode.toUpperCase()} ${sol.pilihan.hotel.jakarta.kamar} kamar + ${sol.pilihan.hotel.jakarta.extraBed} EB · BDG ${sol.pilihan.hotel.bandung.kode.toUpperCase()} ${sol.pilihan.hotel.bandung.kamar} kamar + ${sol.pilihan.hotel.bandung.extraBed} EB`,
                      value: sol.rincian.hotelJakarta + sol.rincian.hotelBandung,
                    },
                    {
                      label: "Makan",
                      detail: sol.pilihan.resto
                        .map((r) => `${CASE_LABELS.zona[r.zona] ?? r.zona}: ${r.kode.toUpperCase()} ${r.frekuensi}×`)
                        .join(" · "),
                      value: sol.rincian.makan,
                    },
                    {
                      label: "Wisata",
                      detail: sol.pilihan.wisata
                        .map((w) => `${w.kode.toUpperCase()}${w.wajib ? "*" : ""}`)
                        .join(", "),
                      value: sol.rincian.wisata,
                    },
                    {
                      label: "Oleh-oleh",
                      detail: `${sol.pilihan.olehOleh.kode.toUpperCase()} — ${sol.pilihan.olehOleh.nama}`,
                      value: sol.rincian.olehOleh,
                    },
                    {
                      label: "Kru",
                      detail: `${sol.pilihan.kru.tourLeader} Tour Leader, ${sol.pilihan.kru.kesehatan} tim kesehatan, ${sol.pilihan.kru.dokumentasi} dokumentasi`,
                      value: sol.rincian.kru,
                    },
                  ].map((row) => (
                    <tr key={row.label} className="border-t border-[var(--border-subtle)]">
                      <td className="px-3 py-2 font-semibold text-[var(--text-primary)]">{row.label}</td>
                      <td className="px-3 py-2 text-[var(--text-secondary)]">{row.detail}</td>
                      <td className="px-3 py-2 text-right font-mono">{formatRupiah(row.value)}</td>
                    </tr>
                  ))}
                  <tr className="border-t-2 border-indigo-200 bg-indigo-50/50">
                    <td className="px-3 py-2.5 font-black text-indigo-900">Total (Z)</td>
                    <td className="px-3 py-2.5 font-mono text-indigo-800">
                      Z₁ {formatRupiah(sol.rincian.bus)} + Z₂{" "}
                      {formatRupiah(sol.rincian.hotelJakarta + sol.rincian.hotelBandung)} + Z₃{" "}
                      {formatRupiah(
                        sol.rincian.makan +
                          sol.rincian.wisata +
                          sol.rincian.olehOleh +
                          sol.rincian.kru
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-black text-indigo-700">
                      {formatRupiah(sol.total_modal)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <Formula className="text-xs sm:text-sm font-bold">
              Z = Z₁ + Z₂ + Z₃ = {formatRupiah(sol.rincian.bus)} +{" "}
              {formatRupiah(sol.rincian.hotelJakarta + sol.rincian.hotelBandung)} +{" "}
              {formatRupiah(
                sol.rincian.makan +
                  sol.rincian.wisata +
                  sol.rincian.olehOleh +
                  sol.rincian.kru
              )}{" "}
              = {formatRupiah(sol.total_modal)}{" "}
              {sol.total_modal <= sol.anggaran ? "≤" : ">"} {formatRupiah(sol.anggaran)}{" "}
              {sol.total_modal <= sol.anggaran ? "✓" : "✗"}
            </Formula>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              <div className="p-3.5 rounded-xl border border-indigo-200 bg-indigo-50/40 space-y-2">
                <span className="text-[11px] font-bold text-indigo-900 block flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5" />
                  Harga Jual &amp; Keuntungan
                </span>
                <Formula>
                  Harga penawaran (modal + 25%) = Z × 1,25
                  <br />= {formatRupiah(sol.total_modal)} × 1,25 ={" "}
                  <strong>{formatRupiah(sol.harga_penawaran)}</strong>
                  <br />
                  untung kotor = {formatRupiah(sol.harga_penawaran - sol.total_modal)} · harga jual{" "}
                  {formatRupiah(Math.round(sol.harga_penawaran / Math.max(1, sol.pax)))} / orang
                  <br />
                  <br />
                  Batas terendah nego (modal + 15%) = Z × 1,15
                  <br />= {formatRupiah(sol.total_modal)} × 1,15 ={" "}
                  <strong>{formatRupiah(sol.harga_batas_bawah)}</strong>
                  <br />
                  untung kotor = {formatRupiah(sol.harga_batas_bawah - sol.total_modal)} · harga jual{" "}
                  {formatRupiah(Math.round(sol.harga_batas_bawah / Math.max(1, sol.pax)))} / orang
                </Formula>
                <p className="text-[10px] text-indigo-800 leading-relaxed">
                  Markup 25% setara margin 20% terhadap harga jual; markup 15% setara margin sekitar
                  13% terhadap harga jual. Tawaran pelanggan di bawah{" "}
                  {formatRupiah(sol.harga_batas_bawah)} tidak boleh disetujui.
                </p>
              </div>
              <div className="p-3.5 rounded-xl border border-emerald-200 bg-emerald-50/40 space-y-2">
                <span className="text-[11px] font-bold text-emerald-900 block flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Kelayakan Anggaran (Z ≤ A)
                </span>
                <Formula>
                  Z = {formatRupiah(sol.total_modal)}
                  <br />
                  A = {formatRupiah(sol.anggaran)}
                  <br />
                  Z ≤ A → {formatRupiah(sol.total_modal)} ≤ {formatRupiah(sol.anggaran)}{" "}
                  {sol.total_modal <= sol.anggaran ? "✓" : "✗"}
                  <br />
                  sisa plafon = {formatRupiah(sol.anggaran - sol.total_modal)}
                  <br />
                  harga penawaran ≤ A?{" "}
                  {sol.harga_penawaran <= sol.anggaran
                    ? "YA ✓"
                    : `TIDAK — selisih ${formatRupiah(sol.harga_penawaran - sol.anggaran)}`}
                </Formula>
                {sol.harga_penawaran > sol.anggaran && (
                  <p className="text-[10px] text-amber-800 leading-relaxed">
                    [ASUMSI] Harga penawaran di atas anggaran pelanggan: hasil tetap dihitung dan
                    ditandai, lalu admin menegosiasikan penyesuaian harga/fasilitas.
                  </p>
                )}
                {sol.catatan.length > 0 && (
                  <ul className="text-[10px] text-emerald-900 space-y-1 list-disc pl-4">
                    {sol.catatan.map((c, i) => (
                      <li key={i}>{c}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <div className="p-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-page)] text-[11px] text-[var(--text-secondary)] leading-relaxed">
              <strong className="text-[var(--text-primary)]">Tambahan peserta (biaya marjinal):</strong>{" "}
              P+1 ={" "}
              {ctx.marginal[0]?.tambahan !== null && ctx.marginal[0]?.tambahan !== undefined
                ? formatRupiah(ctx.marginal[0].tambahan)
                : "—"}
              , P+2 ={" "}
              {ctx.marginal[1]?.tambahan !== null && ctx.marginal[1]?.tambahan !== undefined
                ? formatRupiah(ctx.marginal[1].tambahan)
                : "—"}
              , P+3 ={" "}
              {ctx.marginal[2]?.tambahan !== null && ctx.marginal[2]?.tambahan !== undefined
                ? formatRupiah(ctx.marginal[2].tambahan)
                : "—"}
              . [KOREKSI] Makalah menyebut Rp926.000 untuk peserta ke-176 dan ke-177; untuk
              peserta ke-176, 44 kamar lebih murah daripada 43 kamar + 4 extra bed sehingga
              tambahannya Rp716.000. Rincian lengkap ada di bagian Analisis Sensitivitas.
            </div>
            {price && (
              <div className="text-[11px] text-[var(--text-muted)] font-mono">
                Verifikasi: Z × 125% = {formatRupiah(price.penawaran)} (markup{" "}
                {formatRupiah(price.markupPenawaran)}); Z × 115% = {formatRupiah(price.batasBawah)}{" "}
                (markup {formatRupiah(price.markupBatasBawah)}); margin penawaran terhadap harga jual{" "}
                {price.marginPenawaranPct.toFixed(1).replace(".", ",")}%.
              </div>
            )}
          </StepCard>

          {/* ── BAGIAN PENDUKUNG ─────────────────────────────────────────── */}
          <div className="flex items-center gap-2 pt-1">
            <span className="text-[10px] font-black uppercase tracking-widest text-[var(--text-muted)]">
              Bagian Pendukung
            </span>
            <div className="flex-1 h-px bg-[var(--border-subtle)]" />
          </div>

          {/* Analisis Sensitivitas */}
          <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-xs space-y-4">
            <SectionTitle
              icon={Sigma}
              title="Analisis Sensitivitas — Biaya Marjinal dan Skenario Vendor Batal"
              subtitle="biaya_marjinal = Z(P+1) − Z(P), dihitung dengan menjalankan ulang solver untuk setiap tambahan peserta."
            />
            <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
              <table className="w-full text-[11px]">
                <thead className="bg-[var(--surface-page)] text-[var(--text-muted)]">
                  <tr>
                    <th className="text-left font-semibold px-3 py-2">Peserta</th>
                    <th className="text-right font-semibold px-3 py-2">Z (Total Modal)</th>
                    <th className="text-right font-semibold px-3 py-2">biaya_marjinal</th>
                    <th className="text-left font-semibold px-3 py-2">Perubahan Solusi</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-t border-[var(--border-subtle)] bg-[var(--surface-page)]">
                    <td className="px-3 py-2 font-semibold text-[var(--text-primary)]">
                      P = {formatNum(sol.pax)} (dasar)
                    </td>
                    <td className="px-3 py-2 text-right font-mono">{formatRupiah(sol.total_modal)}</td>
                    <td className="px-3 py-2 text-right font-mono">—</td>
                    <td className="px-3 py-2 text-[var(--text-secondary)]">
                      {sol.pilihan.bus.nBus} x {sol.pilihan.bus.kode.toUpperCase()}, kamar{" "}
                      {sol.pilihan.hotel.jakarta.kamar}/{sol.pilihan.hotel.bandung.kamar}, TL{" "}
                      {sol.pilihan.kru.tourLeader}
                    </td>
                  </tr>
                  {ctx.marginal.map((m) => (
                    <tr key={m.peserta} className="border-t border-[var(--border-subtle)]">
                      <td className="px-3 py-2 font-semibold text-[var(--text-primary)]">
                        P = {m.peserta}
                      </td>
                      <td className="px-3 py-2 text-right font-mono">
                        {m.totalModal !== null ? formatRupiah(m.totalModal) : "—"}
                      </td>
                      <td className="px-3 py-2 text-right font-mono font-black text-indigo-700">
                        {m.tambahan !== null ? formatRupiah(m.tambahan) : "—"}
                      </td>
                      <td className="px-3 py-2 text-[var(--text-secondary)]">{m.keterangan}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Formula>
              Biaya marjinal peserta ke-{sol.pax + 1} = Z({sol.pax + 1}) − Z({sol.pax}) ={" "}
              {ctx.marginal[0]?.tambahan !== null && ctx.marginal[0]?.tambahan !== undefined
                ? `${formatRupiah(ctx.marginal[0].totalModal ?? 0)} − ${formatRupiah(sol.total_modal)} = ${formatRupiah(ctx.marginal[0].tambahan)}`
                : "tidak tersedia"}
            </Formula>
            <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
              [KOREKSI] Makalah menyebut Rp926.000 untuk peserta ke-176 dan ke-177. Untuk peserta
              ke-176, 44 kamar lebih murah daripada 43 kamar + 4 extra bed (extra bed maksimal 1 per
              kamar), sehingga tambahannya Rp716.000; peserta ke-177 menambah Rp926.000; peserta
              ke-178 memicu armada 4 × b3 dan tambahan melonjak.
            </p>

            {busVendorBatal && busVendorBatal.result.status === "LAYAK" && (
              <div className="p-3 rounded-xl border border-amber-200 bg-amber-50/50 text-[11px] text-amber-900 space-y-1">
                <p className="font-bold">
                  Simulasi vendor batal (aturan Bagian 8): {sol.pilihan.bus.kode.toUpperCase()}{" "}
                  ditandai tidak tersedia → solver dijalankan ulang
                </p>
                <Formula>
                  Z&apos; = {formatRupiah(busVendorBatal.result.total_modal)} (naik{" "}
                  {formatRupiah(busVendorBatal.result.total_modal - sol.total_modal)}) · armada{" "}
                  {busVendorBatal.result.pilihan.bus.nBus} x{" "}
                  {busVendorBatal.result.pilihan.bus.kode.toUpperCase()} · harga penawaran{" "}
                  {formatRupiah(busVendorBatal.result.harga_penawaran)} · batas bawah{" "}
                  {formatRupiah(busVendorBatal.result.harga_batas_bawah)}
                </Formula>
              </div>
            )}
            {busVendorBatal && busVendorBatal.result.status !== "LAYAK" && (
              <div className="p-3 rounded-xl border border-rose-200 bg-rose-50/50 text-[11px] text-rose-900">
                Simulasi vendor batal: tanpa {sol.pilihan.bus.kode.toUpperCase()} solver menjadi
                TIDAK_LAYAK — {busVendorBatal.result.alasan}.
              </div>
            )}
          </section>

          {/* Verifikasi Kendala */}
          <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-indigo-600" />
                <h3 className="text-sm font-extrabold text-[var(--text-primary)]">
                  Verifikasi Kendala Model (Substitusi Nilai Solusi)
                </h3>
              </div>
              <StatusBadge
                ok={constraints.every((c) => c.ok)}
                okLabel="Semua Terpenuhi"
                failLabel={`${constraints.filter((c) => !c.ok).length} Tidak Terpenuhi`}
              />
            </div>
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
                  {constraints.map((c) => (
                    <tr key={c.id} className="border-t border-[var(--border-subtle)]">
                      <td className="px-3 py-2 font-semibold text-[var(--text-primary)]">{c.label}</td>
                      <td className="px-3 py-2 font-mono text-[var(--text-secondary)]">{c.expr}</td>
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

          {/* Snapshot LP Terkunci */}
          {isLockedCase && lead.allocatedVendors?.caseMode && (
            <section className="rounded-2xl border border-emerald-200 bg-emerald-50/30 p-5 shadow-xs space-y-3">
              <SectionTitle
                icon={Lock}
                title="Snapshot LP Terkunci (Nilai Tersimpan pada Pesanan)"
                subtitle="Angka ini yang dipakai untuk penagihan dan negosiasi pesanan; identitas vendor baru dibuka ke pelanggan pada H-7 setelah pembayaran lunas."
              />
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 text-[11px]">
                <div className="p-3 rounded-xl bg-[var(--surface-card)] border border-[var(--border-subtle)]">
                  <span className="text-[10px] font-semibold uppercase text-[var(--text-muted)] block">
                    Z tersimpan
                  </span>
                  <span className="font-mono font-black text-sm text-[var(--text-primary)]">
                    {storedZ !== null ? formatRupiah(storedZ) : "—"}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-[var(--surface-card)] border border-[var(--border-subtle)]">
                  <span className="text-[10px] font-semibold uppercase text-[var(--text-muted)] block">
                    Harga penawaran
                  </span>
                  <span className="font-mono font-black text-sm text-[var(--text-primary)]">
                    {storedPenawaran !== null ? formatRupiah(storedPenawaran) : "—"}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-[var(--surface-card)] border border-[var(--border-subtle)]">
                  <span className="text-[10px] font-semibold uppercase text-[var(--text-muted)] block">
                    Harga batas bawah
                  </span>
                  <span className="font-mono font-black text-sm text-[var(--text-primary)]">
                    {storedBatasBawah !== null ? formatRupiah(storedBatasBawah) : "—"}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-[var(--surface-card)] border border-[var(--border-subtle)]">
                  <span className="text-[10px] font-semibold uppercase text-[var(--text-muted)] block">
                    Tawaran pelanggan
                  </span>
                  <span className="font-mono font-black text-sm text-[var(--text-primary)]">
                    {formatRupiah(lead.customerBid || lead.budget || 0)}
                  </span>
                </div>
              </div>
              {lead.customerBid && storedBatasBawah !== null && (
                <div
                  className={`p-3 rounded-xl border text-[11px] ${
                    lead.customerBid >= storedBatasBawah
                      ? "border-emerald-200 bg-emerald-50/60 text-emerald-900"
                      : "border-rose-200 bg-rose-50/60 text-rose-900"
                  }`}
                >
                  {lead.customerBid >= storedBatasBawah ? (
                    <span className="inline-flex items-center gap-1.5 font-bold">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Tawaran {formatRupiah(lead.customerBid)} ≥ batas bawah{" "}
                      {formatRupiah(storedBatasBawah)} → boleh dinegosiasikan ke harga penawaran{" "}
                      {storedPenawaran !== null ? formatRupiah(storedPenawaran) : "—"}.
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 font-bold">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      Tawaran {formatRupiah(lead.customerBid)} di bawah batas bawah{" "}
                      {formatRupiah(storedBatasBawah)} → tidak boleh disetujui; ajukan counter-offer.
                    </span>
                  )}
                </div>
              )}
              <Formula>
                Hotel terkunci: {lead.allocatedVendors.hotel.name} — {lead.allocatedVendors.hotel.roomType}
                <br />
                Restoran terkunci: {lead.allocatedVendors.restaurant.name}
                <br />
                Armada terkunci: {lead.allocatedVendors.transport.name} (
                {lead.allocatedVendors.transport.capacity} kursi)
                <br />
                Oleh-oleh terkunci: {lead.allocatedVendors.souvenir.name}
              </Formula>
              {locked && locked.result.status === "LAYAK" && (
                <p className="text-[11px] text-emerald-900 leading-relaxed">
                  Rekonsiliasi: hitung ulang dengan ketersediaan vendor saat ini menghasilkan Z ={" "}
                  {formatRupiah(locked.result.total_modal)}
                  {storedZ !== null && Math.abs(locked.result.total_modal - storedZ) > 0
                    ? ` (selisih ${formatRupiah(locked.result.total_modal - storedZ)}; angka tersimpan tetap dipakai sampai vendor batal memicu solver ulang).`
                    : " — cocok dengan Z tersimpan."}
                </p>
              )}
            </section>
          )}

          {/* Catatan asumsi & aturan bisnis */}
          <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-xs space-y-3">
            <SectionTitle
              icon={Gift}
              title="Asumsi yang Mudah Diubah & Aturan Bisnis"
              subtitle="Bagian bertanda [ASUMSI] pada spesifikasi dan aturan sensitif yang menyentuh perhitungan."
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
              <Formula>
                [ASUMSI] extra_bed ≤ kamar (1 extra bed per kamar)
                <br />
                [ASUMSI] radius wisata tambahan: {NUSATRIP_CASE_ASSUMPTIONS.batasRadiusWisataKm === null ? "tidak dibatasi (pilih termurah)" : `${NUSATRIP_CASE_ASSUMPTIONS.batasRadiusWisataKm} km`}
                <br />
                [ASUMSI] kamar tidak dipisah gender/guru-siswa
              </Formula>
              <Formula>
                [ASUMSI] P ≤ 150: jumlah tim kesehatan belum ditentukan → TIDAK_LAYAK
                <br />
                [ASUMSI] harga penawaran &gt; anggaran: tetap dihitung + catatan admin
                <br />
                [ASUMSI] rombongan tidak dipecah ke beberapa resto
              </Formula>
            </div>
            <ul className="text-[11px] text-[var(--text-secondary)] space-y-1 list-disc pl-4 leading-relaxed">
              <li>
                <strong>Admin saja:</strong> total_modal, tarif vendor, harga_batas_bawah, dan
                biaya_marjinal tidak boleh dikirim ke pelanggan (disaring di server).
              </li>
              <li>
                <strong>Batas bawah:</strong> tawaran pelanggan di bawah harga_batas_bawah tidak
                boleh disetujui.
              </li>
              <li>
                <strong>Vendor batal:</strong> tandai tidak tersedia lalu jalankan ulang solver
                tanpa vendor tersebut.
              </li>
              <li>
                <strong>Blind vendor:</strong> identitas vendor baru dibuka ke pelanggan pada H-7
                setelah pembayaran lunas.
              </li>
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
