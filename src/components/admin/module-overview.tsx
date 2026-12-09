"use client";

import React, { useState } from "react";
import {
  MapPin,
  Inbox,
  Briefcase,
  ArrowRight,
  Cpu,
  AlertTriangle,
  Clock,
  ShieldCheck,
  FileCheck2,
  Wallet,
  CheckCircle2,
  ExternalLink,
} from "lucide-react";
import { StatCard } from "@/components/ui/stat-card";
import { PerformanceTable } from "./performance-table";
import type { AdminTab } from "./admin-sidebar";
import { useLeads } from "@/lib/data/tour-store";

export function ModuleOverview({
  onSelectTab,
}: {
  onSelectTab: (tab: AdminTab) => void;
}) {
  const leads = useLeads();

  const isWithinH7Window = (departureDate?: string) => {
    if (!departureDate) return false;
    const dep = new Date(departureDate);
    if (Number.isNaN(dep.getTime())) return false;
    const diffDays = Math.ceil((dep.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
    return diffDays <= 7;
  };

  // Pesanan aktif yang masuk jendela H-7, sudah final_h7/proses_dss, atau ditandai h7Alert
  const h7Leads = leads.filter(
    (l) =>
      l.status !== "selesai" &&
      (l.h7Alert ||
        l.status === "final_h7" ||
        l.status === "proses_dss" ||
        isWithinH7Window(l.departureDate))
  );

  const urgentH7Count = h7Leads.filter((l) => l.status !== "final_h7").length;

  // Agregasi KPI riil dari data pesanan
  const totalContractValue = leads.reduce(
    (sum, l) => sum + (l.customerBid || l.budget || 0),
    0
  );
  const totalPaxCount = leads.reduce((sum, l) => sum + (l.pax || 0), 0);
  const lpLockedLeads = leads.filter((l) => Boolean(l.allocatedVendors));
  const crewAssignedCount = leads.filter((l) => Boolean(l.assignedCrew)).length;
  const totalLpMargin = lpLockedLeads.reduce((sum, l) => {
    const rev = l.customerBid || l.budget || 0;
    const cost = l.bottomLineCost || 0;
    const expenses = (l.fieldExpenses || []).reduce((acc, e) => acc + e.amount, 0);
    return sum + (rev - cost - expenses);
  }, 0);
  const lpCoveragePercent =
    leads.length > 0 ? Math.round((lpLockedLeads.length / leads.length) * 100) : 0;

  const formatShortStatus = (status: string) => {
    const map: Record<string, string> = {
      baru: "Baru Masuk",
      negosiasi: "Negosiasi",
      menunggu_dp: "Menunggu DP",
      proses_dss: "Proses DSS",
      final_h7: "Final H-7",
      selesai: "Selesai",
    };
    return map[status] || status.toUpperCase();
  };

  const solverShortcuts = [
    {
      id: "mitra-mapping" as AdminTab,
      title: "Peta Mitra GIS",
      sub: "Kelola Zona & Vendor",
      icon: <MapPin className="w-4 h-4 text-cyan-500" />,
      tag: "Live GIS",
    },
    {
      id: "lp-optimizer" as AdminTab,
      title: "Rekomendasi LP",
      sub: "Paket Wisata Ekonomis",
      icon: <Cpu className="w-4 h-4 text-indigo-500" />,
      tag: "Simplex Min Z",
    },
    {
      id: "leads" as AdminTab,
      title: "Pesanan & Nego CRM",
      sub: "Inbox Lead & Deal DP",
      icon: <Inbox className="w-4 h-4 text-rose-500" />,
      tag: "CRM Real",
    },
    {
      id: "payments" as AdminTab,
      title: "Keuangan & Escrow",
      sub: "Kontrak, DP & Pelunasan",
      icon: <Wallet className="w-4 h-4 text-emerald-500" />,
      tag: "Keuangan",
    },
    {
      id: "cms-packages" as AdminTab,
      title: "Katalog Wisata",
      sub: "Paket Publik Ritel",
      icon: <Briefcase className="w-4 h-4 text-amber-500" />,
      tag: "CMS",
    },
  ];

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto">
      {/* Widget Radar Peringatan H-7 (H-7 Action Alerts) */}
      <div className="rounded-2xl bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-indigo-500/10 border border-amber-300 dark:border-amber-700/60 p-5 sm:p-6 shadow-sm relative overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-start gap-4">
            <div className="p-3 rounded-xl bg-amber-500 text-white shadow-md flex-shrink-0 animate-pulse">
              <Clock className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400 bg-amber-100 dark:bg-amber-950/60 px-2.5 py-0.5 rounded-full border border-amber-200 dark:border-amber-800">
                  Radar Operasional H-7 Keberangkatan
                </span>
                {urgentH7Count > 0 ? (
                  <span className="text-xs font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/60 px-2 py-0.5 rounded-full border border-rose-200 dark:border-rose-800 flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    {urgentH7Count} Event Perlu Aksi Cepat
                  </span>
                ) : (
                  <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-950/60 px-2 py-0.5 rounded-full flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Protokol H-7 Terkendali
                  </span>
                )}
              </div>
              <h2 className="text-base sm:text-lg font-bold text-[var(--text-primary)] mt-1.5">
                Pusat Kendali Eksekusi H-7: Penguncian Vendor, SPK Kru & Uang Jalan
              </h2>
              <p className="text-xs text-[var(--text-secondary)] mt-1 max-w-2xl leading-relaxed">
                Event yang memasuki jendela H-7 wajib menyelesaikan 3 parameter kritis: Kunci identitas vendor mitra, terbitkan Surat Perintah Kerja (SPK) 4 kru lapangan tersertifikasi, dan transfer kas kecil (Petty Cash H-2).
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 sm:self-end lg:self-center">
            <button
              type="button"
              onClick={() => onSelectTab("mitra-mapping")}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-cyan-600 hover:bg-cyan-700 text-white shadow-sm flex items-center gap-1.5 transition-colors"
            >
              <MapPin className="w-4 h-4" />
              <span>Buka Peta Mitra (GIS)</span>
            </button>
            <button
              type="button"
              onClick={() => onSelectTab("lp-optimizer")}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm flex items-center gap-1.5 transition-colors"
            >
              <Cpu className="w-4 h-4" />
              <span>Rekomendasi Paket LP</span>
            </button>
          </div>
        </div>

        {/* Highlighted H-7 Event Cards */}
        {h7Leads.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 mt-4 pt-4 border-t border-amber-200/60 dark:border-amber-800/40">
            {h7Leads.map((item) => (
              <div
                key={item.id}
                className="p-3.5 rounded-xl bg-[var(--surface-card)] border border-[var(--border-subtle)] shadow-2xs flex flex-col justify-between gap-3 text-xs"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-mono text-[10px] text-[var(--text-muted)] font-semibold px-1.5 py-0.5 rounded bg-[var(--surface-page)] border border-[var(--border-subtle)]">
                      {item.id}
                    </span>
                    <span className="text-[11px] font-bold text-amber-700 dark:text-amber-400">
                      Jadwal: {item.departureDate || "Segera"}
                    </span>
                  </div>
                  <h4 className="font-semibold text-[var(--text-primary)] truncate">
                    {item.institution || item.name}
                  </h4>
                  <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                    {item.destination} - {item.pax} Peserta ({item.days} Hari)
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-1.5 py-2 border-y border-[var(--border-subtle)] text-[10px]">
                  <div className="flex flex-col items-center text-center p-1 rounded bg-[var(--surface-page)]">
                    <span className="text-[var(--text-subtle)]">Mitra</span>
                    <span
                      className={`font-bold ${
                        item.allocatedVendors
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-amber-600 dark:text-amber-400"
                      }`}
                    >
                      {item.allocatedVendors ? "Terkunci" : "Belum LP"}
                    </span>
                  </div>
                  <div className="flex flex-col items-center text-center p-1 rounded bg-[var(--surface-page)]">
                    <span className="text-[var(--text-subtle)]">SPK Kru</span>
                    <span
                      className={`font-bold ${
                        item.assignedCrew
                          ? "text-indigo-600 dark:text-indigo-400"
                          : "text-[var(--text-muted)]"
                      }`}
                    >
                      {item.assignedCrew ? "4 Kru Siap" : "Belum"}
                    </span>
                  </div>
                  <div className="flex flex-col items-center text-center p-1 rounded bg-[var(--surface-page)]">
                    <span className="text-[var(--text-subtle)]">Kas H-2</span>
                    <span
                      className={`font-bold ${
                        item.status === "final_h7" ||
                        (item.fieldExpenses && item.fieldExpenses.length > 0)
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-[var(--text-muted)]"
                      }`}
                    >
                      {item.status === "final_h7" ||
                      (item.fieldExpenses && item.fieldExpenses.length > 0)
                        ? "Disalurkan"
                        : "Belum"}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-[var(--text-subtle)]">
                    Status: <strong className="text-[var(--text-secondary)]">{formatShortStatus(item.status)}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectTab("leads")}
                    className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1"
                  >
                    <span>Kelola di CRM</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="mt-4 pt-4 border-t border-amber-200/60 dark:border-amber-800/40 text-center py-4 bg-[var(--surface-card)] rounded-xl border border-[var(--border-subtle)]">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 mx-auto mb-1" />
            <p className="text-xs font-semibold text-[var(--text-primary)]">
              Tidak Ada Keberangkatan Kritis H-7 Saat Ini
            </p>
            <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
              Seluruh jadwal rombongan riil terpantau aman dan terkendali. Pesanan nyata yang memasuki rentang H-7 akan otomatis muncul di sini.
            </p>
          </div>
        )}
      </div>

      {/* 4-Up Operational KPIs (100% dihitung dari data pesanan riil) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        <StatCard
          label="Total Nilai Kontrak Klien"
          value={`Rp ${totalContractValue.toLocaleString("id-ID")}`}
          delta={{
            value:
              leads.length > 0
                ? `${leads.filter((l) => l.status === "menunggu_dp" || l.isDealApproved).length} Pesanan Deal/DP`
                : "0 Pesanan",
            trend: "up",
          }}
          tooltip="Akumulasi total nilai tawaran/kontrak dari seluruh pesanan pelanggan yang masuk."
        />

        <StatCard
          label="Kapasitas Terkonsolidasi"
          value={`${totalPaxCount} Pax`}
          delta={{
            value: leads.length > 0 ? `${leads.length} Event Terdaftar` : "0 Event Riil",
            trend: "up",
          }}
          tooltip="Jumlah peserta rombongan nyata yang terdaftar pada sistem biro perjalanan NusaTrip."
        />

        <StatCard
          label="Margin Bersih (Pesanan LP)"
          value={
            lpLockedLeads.length > 0
              ? `${totalLpMargin < 0 ? "-" : ""}Rp ${Math.abs(totalLpMargin).toLocaleString("id-ID")}`
              : "Rp 0"
          }
          delta={{
            value:
              lpLockedLeads.length > 0
                ? `${lpLockedLeads.length} Pesanan Teroptimasi LP`
                : "Belum Ada LP Terkunci",
            trend: totalLpMargin < 0 ? "down" : "up",
          }}
          tooltip="Total selisih nilai kontrak dikurangi modal vendor LP dan pengeluaran insidental hanya pada pesanan yang sudah dikunci LP."
        />

        <StatCard
          label="Kesiapan LP & Kru"
          value={`${lpCoveragePercent}%`}
          delta={{
            value: `${lpLockedLeads.length}/${leads.length} LP • ${crewAssignedCount} Kru Siap`,
            trend: "up",
          }}
          tooltip="Persentase pesanan yang sudah memiliki alokasi vendor dari Rekomendasi Paket LP dan penugasan 4 kru lapangan."
        />
      </div>

      {/* Tour & Travel Package Optimization Table (100% Real Leads) */}
      <PerformanceTable />

      {/* Minimalist Operations Research Solver Quick-Launchpad */}
      <div className="rounded-2xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-5 sm:p-6 shadow-[var(--shadow-card)]">
        <div className="flex items-center justify-between pb-4 border-b border-[var(--border-subtle)] mb-4">
          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)] tracking-tight">
              Akses Cepat Modul Operasional & Optimasi LP
            </h3>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Buka langsung modul operasional utama berbasis data real NusaTrip
            </p>
          </div>
          <span className="hidden sm:inline-flex items-center gap-1.5 text-xs text-indigo-600 dark:text-indigo-400 font-semibold bg-indigo-50 dark:bg-indigo-950/50 px-2.5 py-1 rounded-lg">
            <Cpu className="w-3.5 h-3.5" />
            <span>5 Modul Aktif</span>
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {solverShortcuts.map((solver) => (
            <button
              key={solver.id}
              type="button"
              onClick={() => onSelectTab(solver.id)}
              className="p-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-page)] hover:border-indigo-200 hover:bg-indigo-50/40 dark:hover:bg-indigo-950/20 text-left transition-all duration-150 group flex flex-col justify-between gap-3"
            >
              <div className="flex items-center justify-between w-full">
                <div className="p-2 rounded-lg bg-[var(--surface-card)] shadow-2xs border border-[var(--border-subtle)]">
                  {solver.icon}
                </div>
                <span className="text-[10px] font-medium text-[var(--text-subtle)] px-1.5 py-0.5 rounded bg-[var(--surface-card)] border border-[var(--border-subtle)]">
                  {solver.tag}
                </span>
              </div>

              <div>
                <div className="text-xs font-semibold text-[var(--text-primary)] group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors flex items-center justify-between">
                  <span>{solver.title}</span>
                  <ArrowRight className="w-3 h-3 text-[var(--text-subtle)] group-hover:translate-x-0.5 transition-transform" />
                </div>
                <p className="text-[11px] text-[var(--text-muted)] mt-0.5 truncate">
                  {solver.sub}
                </p>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}