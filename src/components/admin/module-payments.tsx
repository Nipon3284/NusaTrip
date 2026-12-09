"use client";

import React, { useMemo, useState } from "react";
import {
  CreditCard,
  ShieldCheck,
  CheckCircle2,
  Building2,
  Wallet,
  Search,
  Clock,
  TrendingUp,
  AlertTriangle,
  Receipt,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  useLeads,
  updateLeadStatus,
  updateRepaymentStatus,
  type CustomerLeadItem,
} from "@/lib/data/tour-store";

function formatRupiah(n: number): string {
  const prefix = n < 0 ? "-" : "";
  return (
    prefix +
    new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(Math.abs(n))
  );
}

const STATUS_META: Record<
  CustomerLeadItem["status"],
  { label: string; variant: "danger" | "warning" | "brand" | "success" | "neutral" }
> = {
  baru: { label: "Baru Masuk", variant: "danger" },
  negosiasi: { label: "Ruang Nego", variant: "warning" },
  menunggu_dp: { label: "Menunggu DP", variant: "warning" },
  proses_dss: { label: "Proses DSS", variant: "brand" },
  final_h7: { label: "Siap H-7", variant: "success" },
  selesai: { label: "Selesai", variant: "neutral" },
};

const isDpConfirmed = (lead: CustomerLeadItem) =>
  lead.status === "proses_dss" || lead.status === "final_h7" || lead.status === "selesai";

const isDpIssued = (lead: CustomerLeadItem) =>
  lead.status === "menunggu_dp" || isDpConfirmed(lead);

export function ModulePayments() {
  const leads = useLeads();
  const [searchQuery, setSearchQuery] = useState("");
  const [filterMode, setFilterMode] = useState<
    "semua" | "menunggu_dp" | "dp_lunas" | "lunas_penuh" | "sudah_lp"
  >("semua");
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);

  // Agregasi keuangan keseluruhan dari seluruh pesanan riil
  const summary = useMemo(() => {
    let totalKontrak = 0;
    let totalDpTerverifikasi = 0;
    let totalDpMenunggu = 0;
    let totalPelunasanLunas = 0;
    let totalPiutangPelunasan = 0;
    let totalModalVendorLp = 0;
    let totalMarginLp = 0;
    let lpLockedCount = 0;

    leads.forEach((l) => {
      const kontrak = l.customerBid || l.budget || 0;
      const dp = l.dpAmount ?? Math.round(kontrak * 0.4);
      const pelunasan = l.repaymentAmount ?? Math.max(0, kontrak - dp);

      totalKontrak += kontrak;

      if (isDpConfirmed(l)) {
        totalDpTerverifikasi += dp;
        if (l.isRepaymentPaid || l.status === "selesai") {
          totalPelunasanLunas += pelunasan;
        } else {
          totalPiutangPelunasan += pelunasan;
        }
      } else if (l.status === "menunggu_dp") {
        totalDpMenunggu += dp;
        totalPiutangPelunasan += pelunasan;
      }

      if (l.allocatedVendors && typeof l.bottomLineCost === "number") {
        lpLockedCount += 1;
        totalModalVendorLp += l.bottomLineCost;
        totalMarginLp += kontrak - l.bottomLineCost;
      }
    });

    const totalDanaMasuk = totalDpTerverifikasi + totalPelunasanLunas;
    const totalPiutang = totalDpMenunggu + totalPiutangPelunasan;

    return {
      totalKontrak,
      totalDpTerverifikasi,
      totalDpMenunggu,
      totalPelunasanLunas,
      totalPiutangPelunasan,
      totalDanaMasuk,
      totalPiutang,
      totalModalVendorLp,
      totalMarginLp,
      lpLockedCount,
    };
  }, [leads]);

  // Breakdown keuangan per status pipeline
  const pipelineBreakdown = useMemo(() => {
    const order: CustomerLeadItem["status"][] = [
      "baru",
      "negosiasi",
      "menunggu_dp",
      "proses_dss",
      "final_h7",
      "selesai",
    ];
    return order.map((st) => {
      const matched = leads.filter((l) => l.status === st);
      const nilai = matched.reduce((acc, l) => acc + (l.customerBid || l.budget || 0), 0);
      return {
        status: st,
        meta: STATUS_META[st],
        count: matched.length,
        totalValue: nilai,
      };
    });
  }, [leads]);

  const filteredLeads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return leads.filter((l) => {
      if (filterMode === "menunggu_dp" && l.status !== "menunggu_dp") return false;
      if (filterMode === "dp_lunas" && !isDpConfirmed(l)) return false;
      if (filterMode === "lunas_penuh" && !(l.isRepaymentPaid || l.status === "selesai")) return false;
      if (filterMode === "sudah_lp" && !l.allocatedVendors) return false;
      if (!q) return true;
      return (
        l.id.toLowerCase().includes(q) ||
        l.name.toLowerCase().includes(q) ||
        (l.institution || "").toLowerCase().includes(q) ||
        l.destination.toLowerCase().includes(q)
      );
    });
  }, [leads, searchQuery, filterMode]);

  const filteredTotals = useMemo(() => {
    return filteredLeads.reduce(
      (acc, l) => {
        const kontrak = l.customerBid || l.budget || 0;
        const dp = l.dpAmount ?? Math.round(kontrak * 0.4);
        const pelunasan = l.repaymentAmount ?? Math.max(0, kontrak - dp);
        const hasLp = Boolean(l.allocatedVendors && typeof l.bottomLineCost === "number");
        const modal = hasLp ? l.bottomLineCost || 0 : 0;
        const margin = hasLp ? kontrak - modal : 0;
        return {
          kontrak: acc.kontrak + kontrak,
          dp: acc.dp + (isDpIssued(l) ? dp : 0),
          pelunasan: acc.pelunasan + (isDpIssued(l) ? pelunasan : 0),
          modal: acc.modal + modal,
          margin: acc.margin + margin,
        };
      },
      { kontrak: 0, dp: 0, pelunasan: 0, modal: 0, margin: 0 }
    );
  }, [filteredLeads]);

  const handleConfirmDp = async (leadId: string) => {
    setBusyOrderId(leadId);
    try {
      await updateLeadStatus(leadId, "proses_dss");
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleMarkRepaymentPaid = async (leadId: string) => {
    setBusyOrderId(leadId);
    try {
      await updateRepaymentStatus(leadId, true);
    } finally {
      setBusyOrderId(null);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Header Banner */}
      <div className="bg-[var(--surface-card)] p-5 sm:p-6 rounded-2xl border border-[var(--border-subtle)] shadow-[var(--shadow-card)] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
            <CreditCard className="w-4 h-4" />
            <span>Keuangan &amp; Rekonsiliasi Escrow</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-[var(--text-primary)] mt-1">
            Ringkasan Keuangan &amp; Arus Pembayaran Keseluruhan
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-1 max-w-2xl leading-relaxed">
            Menyajikan posisi nilai kontrak, dana masuk (DP 40% dan pelunasan 60%), piutang berjalan, kewajiban modal vendor LP, serta proyeksi laba bersih dari seluruh pesanan aktif.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Badge variant="brand" size="md">
            {leads.length} Total Pesanan
          </Badge>
          <Badge variant="success" size="md">
            {summary.lpLockedCount} Terkunci LP
          </Badge>
        </div>
      </div>

      {/* 4 High-Impact Financial Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-[var(--surface-card)] border border-[var(--border-subtle)] shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
              Total Nilai Kontrak
            </span>
            <div className="p-2 rounded-lg bg-[var(--surface-subtle)] text-indigo-600">
              <Receipt className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-xl sm:text-2xl font-bold text-[var(--text-primary)]">
              {formatRupiah(summary.totalKontrak)}
            </div>
            <p className="text-[11px] text-[var(--text-muted)] mt-1">
              Akumulasi seluruh nilai pesanan masuk ({leads.length} order)
            </p>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-[var(--surface-card)] border border-emerald-200 dark:border-emerald-800/60 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 uppercase tracking-wider">
              Dana Masuk Terverifikasi
            </span>
            <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-xl sm:text-2xl font-bold text-emerald-700 dark:text-emerald-300">
              {formatRupiah(summary.totalDanaMasuk)}
            </div>
            <p className="text-[11px] text-[var(--text-muted)] mt-1">
              DP Lunas: {formatRupiah(summary.totalDpTerverifikasi)} &bull; Pelunasan: {formatRupiah(summary.totalPelunasanLunas)}
            </p>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-[var(--surface-card)] border border-amber-200 dark:border-amber-800/60 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-300 uppercase tracking-wider">
              Piutang &amp; Tagihan Berjalan
            </span>
            <div className="p-2 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-xl sm:text-2xl font-bold text-amber-700 dark:text-amber-300">
              {formatRupiah(summary.totalPiutang)}
            </div>
            <p className="text-[11px] text-[var(--text-muted)] mt-1">
              Menunggu DP: {formatRupiah(summary.totalDpMenunggu)} &bull; Sisa 60%: {formatRupiah(summary.totalPiutangPelunasan)}
            </p>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-[var(--surface-card)] border border-indigo-200 dark:border-indigo-800/60 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 uppercase tracking-wider">
              Modal &amp; Laba (Terkunci LP)
            </span>
            <div className="p-2 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <div
              className={`text-xl sm:text-2xl font-bold ${
                summary.totalMarginLp >= 0
                  ? "text-indigo-700 dark:text-indigo-300"
                  : "text-rose-600 dark:text-rose-400"
              }`}
            >
              {formatRupiah(summary.totalMarginLp)}
            </div>
            <p className="text-[11px] text-[var(--text-muted)] mt-1">
              Kewajiban Vendor LP: {formatRupiah(summary.totalModalVendorLp)} ({summary.lpLockedCount} order)
            </p>
          </div>
        </div>
      </div>

      {/* Distribusi Nilai Keuangan per Tahap Pipeline */}
      <div className="rounded-2xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-5 shadow-xs space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[var(--text-primary)]">
              Distribusi Nilai Pesanan per Tahap Pipeline
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              Sebaran total nilai kontrak berdasarkan status pemrosesan pesanan saat ini
            </p>
          </div>
          <span className="text-[11px] text-[var(--text-muted)] font-medium">
            {leads.length - summary.lpLockedCount} pesanan belum dikunci LP
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {pipelineBreakdown.map((item) => (
            <div
              key={item.status}
              className="p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-page)] space-y-1.5"
            >
              <div className="flex items-center justify-between gap-1">
                <Badge variant={item.meta.variant} size="sm">
                  {item.meta.label}
                </Badge>
                <span className="text-[11px] font-bold text-[var(--text-primary)]">
                  {item.count}
                </span>
              </div>
              <div className="text-xs font-extrabold text-[var(--text-primary)]">
                {formatRupiah(item.totalValue)}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Buku Besar Keuangan & Status Pembayaran Seluruh Pesanan */}
      <Card padding="none">
        <div className="p-5 border-b border-[var(--border-subtle)] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-[var(--text-primary)] flex items-center gap-2">
              <Building2 className="w-4 h-4 text-indigo-600" />
              <span>Buku Besar Keuangan &amp; Status Pembayaran per Pesanan</span>
            </h3>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Rincian kontrak, termin DP 40%, pelunasan 60%, modal vendor LP, serta proyeksi margin seluruh data pesanan
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari ID, klien, atau kota..."
                aria-label="Cari pesanan di buku besar keuangan"
                className="h-9 pl-8 pr-3 rounded-xl border border-[var(--border-default)] bg-[var(--surface-page)] text-xs text-[var(--text-primary)] outline-none focus:ring-2 focus:ring-indigo-500 w-full sm:w-56"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: "semua", label: "Semua" },
                  { id: "menunggu_dp", label: "Menunggu DP" },
                  { id: "dp_lunas", label: "DP Terverifikasi" },
                  { id: "lunas_penuh", label: "Lunas 100%" },
                  { id: "sudah_lp", label: "Sudah LP" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterMode(tab.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors ${
                    filterMode === tab.id
                      ? "bg-indigo-600 text-white border-indigo-600"
                      : "bg-[var(--surface-page)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:border-indigo-300"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-subtle)] text-[var(--text-muted)] font-semibold uppercase tracking-wider text-[11px]">
                <th className="py-3 px-4">Order &amp; Klien</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Nilai Kontrak</th>
                <th className="py-3 px-4 text-right">Termin DP (40%)</th>
                <th className="py-3 px-4 text-right">Pelunasan (60%)</th>
                <th className="py-3 px-4 text-right">Modal Vendor (LP)</th>
                <th className="py-3 px-4 text-right">Proyeksi Margin</th>
                <th className="py-3 px-4 text-center">Verifikasi Pembayaran</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {filteredLeads.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-xs text-[var(--text-muted)]">
                    Tidak ada data pesanan keuangan yang sesuai filter.
                  </td>
                </tr>
              ) : (
                filteredLeads.map((lead) => {
                  const kontrak = lead.customerBid || lead.budget || 0;
                  const dp = lead.dpAmount ?? Math.round(kontrak * 0.4);
                  const pelunasan = lead.repaymentAmount ?? Math.max(0, kontrak - dp);
                  const dpVerified = isDpConfirmed(lead);
                  const dpIssued = isDpIssued(lead);
                  const fullPaid = Boolean(lead.isRepaymentPaid || lead.status === "selesai");
                  const hasLp = Boolean(lead.allocatedVendors && typeof lead.bottomLineCost === "number");
                  const modalLp = hasLp ? lead.bottomLineCost || 0 : 0;
                  const marginLp = hasLp ? kontrak - modalLp : 0;
                  const statusMeta = STATUS_META[lead.status] || {
                    label: lead.status,
                    variant: "neutral" as const,
                  };

                  return (
                    <tr key={lead.id} className="hover:bg-[var(--surface-subtle)]/60">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono font-bold text-[11px] text-indigo-700 dark:text-indigo-300">
                            {lead.id}
                          </span>
                          <span className="text-[10px] text-[var(--text-muted)]">
                            {lead.destination} &bull; {lead.pax} Pax
                          </span>
                        </div>
                        <div className="font-semibold text-[var(--text-primary)] mt-0.5">
                          {lead.institution || lead.name}
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <Badge variant={statusMeta.variant} size="sm">
                          {statusMeta.label}
                        </Badge>
                      </td>

                      <td className="py-3 px-4 text-right font-bold text-[var(--text-primary)]">
                        {formatRupiah(kontrak)}
                      </td>

                      <td className="py-3 px-4 text-right">
                        {dpIssued ? (
                          <div>
                            <span className="font-semibold text-[var(--text-primary)] block">
                              {formatRupiah(dp)}
                            </span>
                            <span
                              className={`text-[10px] font-semibold ${
                                dpVerified ? "text-emerald-600" : "text-amber-600"
                              }`}
                            >
                              {dpVerified ? "Terverifikasi" : "Menunggu Bayar"}
                            </span>
                          </div>
                        ) : (
                          <span className="text-[11px] text-[var(--text-muted)]">Belum Terbit</span>
                        )}
                      </td>

                      <td className="py-3 px-4 text-right">
                        {dpIssued ? (
                          <div>
                            <span className="font-semibold text-[var(--text-primary)] block">
                              {formatRupiah(pelunasan)}
                            </span>
                            <span
                              className={`text-[10px] font-semibold ${
                                fullPaid ? "text-emerald-600" : "text-[var(--text-muted)]"
                              }`}
                            >
                              {fullPaid ? "Lunas 100%" : "Belum Lunas"}
                            </span>
                          </div>
                        ) : (
                          <span className="text-[11px] text-[var(--text-muted)]">-</span>
                        )}
                      </td>

                      <td className="py-3 px-4 text-right">
                        {hasLp ? (
                          <span className="font-semibold text-[var(--text-secondary)]">
                            {formatRupiah(modalLp)}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] text-amber-600 font-medium">
                            <AlertTriangle className="w-3 h-3" />
                            <span>Belum LP</span>
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-4 text-right">
                        {hasLp ? (
                          <span
                            className={`font-bold ${
                              marginLp >= 0
                                ? "text-emerald-600 dark:text-emerald-400"
                                : "text-rose-600 dark:text-rose-400"
                            }`}
                          >
                            {formatRupiah(marginLp)}
                          </span>
                        ) : (
                          <span className="text-[11px] text-[var(--text-muted)]">-</span>
                        )}
                      </td>

                      <td className="py-3 px-4 text-center">
                        {lead.status === "menunggu_dp" ? (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busyOrderId === lead.id}
                            onClick={() => handleConfirmDp(lead.id)}
                            className="h-7 text-[11px] font-semibold"
                          >
                            {busyOrderId === lead.id ? "Menyimpan..." : "Konfirmasi DP"}
                          </Button>
                        ) : (lead.status === "proses_dss" || lead.status === "final_h7") && !fullPaid ? (
                          <Button
                            size="sm"
                            variant="gradient"
                            disabled={busyOrderId === lead.id}
                            onClick={() => handleMarkRepaymentPaid(lead.id)}
                            className="h-7 text-[11px] font-semibold"
                          >
                            {busyOrderId === lead.id ? "Menyimpan..." : "Tandai Lunas 60%"}
                          </Button>
                        ) : fullPaid ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Lunas</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>Tahap Nego</span>
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            {filteredLeads.length > 0 && (
              <tfoot>
                <tr className="border-t-2 border-[var(--border-default)] bg-[var(--surface-subtle)] font-bold text-xs">
                  <td colSpan={2} className="py-3 px-4 text-[var(--text-primary)]">
                    Total ({filteredLeads.length} Pesanan)
                  </td>
                  <td className="py-3 px-4 text-right text-[var(--text-primary)]">
                    {formatRupiah(filteredTotals.kontrak)}
                  </td>
                  <td className="py-3 px-4 text-right text-[var(--text-primary)]">
                    {formatRupiah(filteredTotals.dp)}
                  </td>
                  <td className="py-3 px-4 text-right text-[var(--text-primary)]">
                    {formatRupiah(filteredTotals.pelunasan)}
                  </td>
                  <td className="py-3 px-4 text-right text-[var(--text-secondary)]">
                    {formatRupiah(filteredTotals.modal)}
                  </td>
                  <td
                    className={`py-3 px-4 text-right ${
                      filteredTotals.margin >= 0
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-rose-600 dark:text-rose-400"
                    }`}
                  >
                    {formatRupiah(filteredTotals.margin)}
                  </td>
                  <td className="py-3 px-4" />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </Card>
    </div>
  );
}
