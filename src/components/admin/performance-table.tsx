"use client";

import React, { useState } from "react";
import { Search, SlidersHorizontal, ArrowUpRight, CheckCircle2, Receipt, AlertTriangle } from "lucide-react";
import { Badge, type BadgeVariant } from "@/components/ui/badge";
import { useLeads } from "@/lib/data/tour-store";

export interface EventPerformanceItem {
  id: string;
  name: string;
  client: string;
  category: string;
  categoryBadge: BadgeVariant;
  eventDate: string;
  totalPax: number;
  contractRevenue: number;
  vendorCostLP: number;
  hasLpCost: boolean;
  fieldExpenses: number;
  netProfit: number;
  optimizationScheme: string;
  statusText: string;
}

function formatRupiah(num: number): string {
  const prefix = num < 0 ? "-" : "";
  return prefix + "Rp " + Math.abs(num).toLocaleString("id-ID");
}

const STATUS_LABEL_MAP: Record<string, string> = {
  baru: "Baru Masuk",
  negosiasi: "Negosiasi",
  menunggu_dp: "Menunggu DP",
  proses_dss: "Proses DSS",
  final_h7: "Final H-7",
  selesai: "Selesai",
};

export function PerformanceTable() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const leads = useLeads();

  // Map seluruh pesanan riil dari database tanpa angka estimasi palsu
  const dynamicLeadEvents: EventPerformanceItem[] = leads.map((l) => {
    const revenue = l.customerBid || l.budget || 0;
    const hasLpCost = Boolean(l.allocatedVendors) || (typeof l.bottomLineCost === "number" && l.bottomLineCost > 0);
    const vendorCost = l.bottomLineCost || 0;
    const incidentalTotal = (l.fieldExpenses || []).reduce((acc, curr) => acc + curr.amount, 0);
    const net = revenue - vendorCost - incidentalTotal;

    let badge: BadgeVariant = "indigo";
    if (l.category.toLowerCase().includes("gathering")) badge = "indigo";
    else if (l.category.toLowerCase().includes("study")) badge = "purple";
    else if (l.category.toLowerCase().includes("family")) badge = "emerald";

    return {
      id: l.id,
      name: `${l.destination} - ${l.category}`,
      client: l.institution ? `${l.name} (${l.institution})` : l.name,
      category: l.category.split(" ")[0] || "Umum",
      categoryBadge: badge,
      eventDate: l.departureDate || l.createdAt || "Menunggu Jadwal",
      totalPax: l.pax || 0,
      contractRevenue: revenue,
      vendorCostLP: vendorCost,
      hasLpCost,
      fieldExpenses: incidentalTotal,
      netProfit: net,
      optimizationScheme: l.allocatedVendors ? "LP Terkunci" : "Belum LP",
      statusText: STATUS_LABEL_MAP[l.status] || l.status.toUpperCase(),
    };
  });

  const allItems = dynamicLeadEvents;

  const filteredItems = allItems.filter((item) => {
    const matchesSearch =
      item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.client.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.optimizationScheme.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory =
      selectedCategory === "All" || item.category.toLowerCase().includes(selectedCategory.toLowerCase());
    return matchesSearch && matchesCategory;
  });

  return (
    <div className="rounded-2xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-5 sm:p-6 shadow-[var(--shadow-card)]">
      {/* Table Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[var(--border-subtle)]">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-semibold text-[var(--text-primary)] tracking-tight">
              Tabel Kinerja Event Aktif & Real-Time P&L
            </h2>
            <span className="text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800">
              Live Margin Tracking
            </span>
          </div>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Laporan finansial seluruh pesanan riil: Nilai Kontrak, Modal Z-Min/LP, Nota Insidental, dan Margin Bersih Aktual
          </p>
        </div>

        <div className="flex items-center gap-3">
          {/* Search Box */}
          <div className="relative">
            <Search className="w-4 h-4 text-[var(--text-subtle)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Cari event, klien, atau skema..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-9 pl-9 pr-3.5 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--surface-page)] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:outline-none focus:ring-2 focus:ring-indigo-500 w-52 sm:w-64 transition-all"
            />
          </div>

          {/* Filter Dropdown Pill */}
          <button
            type="button"
            onClick={() => {
              const categories = ["All", "Company", "Study", "Family", "Outbound", "Private", "Katalog"];
              const nextIndex =
                (categories.indexOf(selectedCategory) + 1) % categories.length;
              setSelectedCategory(categories[nextIndex]);
            }}
            className="h-9 px-3.5 rounded-xl border border-[var(--border-default)] bg-[var(--surface-card)] text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] flex items-center gap-1.5 transition-colors shadow-2xs"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--text-muted)]" />
            <span>{selectedCategory === "All" ? "Filter Kategori" : selectedCategory}</span>
          </button>
        </div>
      </div>

      {/* Table Container */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[var(--border-subtle)] text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
              <th className="py-3.5 px-3">Nama Event & Pemesan</th>
              <th className="py-3.5 px-3">Jadwal & Pax</th>
              <th className="py-3.5 px-3 text-right">Nilai Kontrak (Revenue)</th>
              <th className="py-3.5 px-3 text-right">Batas Modal (Z-Min / LP)</th>
              <th className="py-3.5 px-3 text-right">Pengeluaran Insidental</th>
              <th className="py-3.5 px-3 text-right font-bold text-emerald-700 dark:text-emerald-300">Selisih Margin</th>
              <th className="py-3.5 px-3 text-center">Alokasi LP &amp; Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)] text-xs">
            {filteredItems.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-8 text-center text-[var(--text-muted)]">
                  Tidak ada event aktif yang sesuai dengan kriteria pencarian.
                </td>
              </tr>
            ) : (
              filteredItems.map((item) => {
                const marginPercent =
                  item.contractRevenue > 0
                    ? Math.round((item.netProfit / item.contractRevenue) * 100)
                    : 0;
                return (
                  <tr
                    key={item.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors group cursor-default"
                  >
                    <td className="py-3.5 px-3 font-medium text-[var(--text-primary)]">
                      <div className="flex flex-col gap-0.5">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-[var(--text-primary)]">{item.name}</span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--surface-subtle)] font-mono text-[var(--text-muted)] border border-[var(--border-subtle)]">
                            {item.id}
                          </span>
                        </div>
                        <span className="text-[11px] text-[var(--text-muted)] truncate max-w-xs">{item.client}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-[var(--text-muted)]">
                      <div className="flex flex-col">
                        <span className="font-medium text-[var(--text-secondary)]">{item.eventDate}</span>
                        <span className="text-[11px] text-[var(--text-subtle)]">{item.totalPax} Peserta</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-right font-semibold text-[var(--text-primary)]">
                      {formatRupiah(item.contractRevenue)}
                    </td>
                    <td className="py-3.5 px-3 text-right font-medium text-[var(--text-secondary)]">
                      {item.hasLpCost ? formatRupiah(item.vendorCostLP) : "Belum dihitung"}
                    </td>
                    <td className="py-3.5 px-3 text-right">
                      {item.fieldExpenses > 0 ? (
                        <div className="flex items-center justify-end gap-1 font-medium text-amber-600 dark:text-amber-400">
                          <Receipt className="w-3 h-3" />
                          <span>{formatRupiah(item.fieldExpenses)}</span>
                        </div>
                      ) : (
                        <span className="text-[var(--text-subtle)]">Rp 0</span>
                      )}
                    </td>
                    <td className="py-3.5 px-3 text-right">
                      <div className="flex flex-col items-end">
                        <span
                          className={`font-bold ${
                            item.netProfit >= 0
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-rose-600 dark:text-rose-400"
                          }`}
                        >
                          {formatRupiah(item.netProfit)}
                        </span>
                        <span className="text-[10px] text-[var(--text-muted)] font-medium">
                          ({marginPercent}% Margin)
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <span
                          className={`inline-flex items-center gap-1 font-bold text-[11px] px-2 py-0.5 rounded-full ${
                            item.optimizationScheme === "LP Terkunci"
                              ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300"
                              : "bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300"
                          }`}
                        >
                          {item.optimizationScheme === "LP Terkunci" ? (
                            <CheckCircle2 className="w-3 h-3" />
                          ) : (
                            <AlertTriangle className="w-3 h-3" />
                          )}
                          {item.optimizationScheme}
                        </span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--surface-subtle)] text-[var(--text-muted)] border border-[var(--border-subtle)]">
                          {item.statusText}
                        </span>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}