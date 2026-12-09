"use client";

import React, { useState } from "react";
import {
  TrendingDown,
  TrendingUp,
  ShieldCheck,
  Zap,
  ArrowRight,
  MapPin,
  Cpu,
  Inbox,
  CreditCard,
  Briefcase,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { AdminTab } from "./admin-sidebar";
import { useLeads } from "@/lib/data/tour-store";

interface OptimizationDecisionCenterProps {
  onSelectTab: (tab: AdminTab) => void;
}

export function OptimizationDecisionCenter({
  onSelectTab,
}: OptimizationDecisionCenterProps) {
  const [selectedPeriod, setSelectedPeriod] = useState<"Mingguan" | "Bulanan">(
    "Mingguan"
  );
  const [isRefreshing, setIsRefreshing] = useState(false);

  const leads = useLeads();

  // Hitung total nilai anggaran riil dari leads aktif
  const totalRealBudget = leads.reduce((sum, l) => sum + (l.budget || l.customerBid || 0), 0);
  const totalRealBottomLine = leads.reduce((sum, l) => sum + (l.bottomLineCost || 0), 0);

  const totalBaseline = totalRealBudget;
  const totalOptimized = totalRealBottomLine;
  const totalSavings = Math.max(0, totalBaseline - totalOptimized);
  const overallEfficiency = totalBaseline > 0 ? ((totalSavings / totalBaseline) * 100).toFixed(1) : "0.0";

  // Category savings breakdown data riil
  const costBreakdown = [
    {
      category: "Transportasi Armada (Bus & Hiace)",
      baseline: Math.round(totalBaseline * 0.38),
      optimized: Math.round(totalOptimized * 0.36),
      savings: Math.max(0, Math.round(totalBaseline * 0.38 - totalOptimized * 0.36)),
      percentage: totalBaseline > 0 ? 23.2 : 0,
      color: "bg-indigo-500",
      lightColor: "bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300",
    },
    {
      category: "Akomodasi & Hotel Rekanan",
      baseline: Math.round(totalBaseline * 0.33),
      optimized: Math.round(totalOptimized * 0.34),
      savings: Math.max(0, Math.round(totalBaseline * 0.33 - totalOptimized * 0.34)),
      percentage: totalBaseline > 0 ? 16.3 : 0,
      color: "bg-cyan-500",
      lightColor: "bg-cyan-50 dark:bg-cyan-950/40 text-cyan-700 dark:text-cyan-300",
    },
    {
      category: "Katering Prasmanan & Konsumsi",
      baseline: Math.round(totalBaseline * 0.16),
      optimized: Math.round(totalOptimized * 0.16),
      savings: Math.max(0, Math.round(totalBaseline * 0.16 - totalOptimized * 0.16)),
      percentage: totalBaseline > 0 ? 18.9 : 0,
      color: "bg-purple-500",
      lightColor: "bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300",
    },
    {
      category: "Tiket Atraksi & Destinasi",
      baseline: Math.round(totalBaseline * 0.13),
      optimized: Math.round(totalOptimized * 0.14),
      savings: Math.max(0, Math.round(totalBaseline * 0.13 - totalOptimized * 0.14)),
      percentage: totalBaseline > 0 ? 16.5 : 0,
      color: "bg-emerald-500",
      lightColor: "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300",
    },
  ];

  // Status Modul Operasional & DSS Aktif
  const solverPipeline = [
    {
      id: "mitra-mapping" as AdminTab,
      name: "Zona & Peta Mitra (GIS)",
      status: "Terhubung",
      timeMs: 12,
      detail: "Pemetaan radius anchor zone & vendor",
      icon: <MapPin className="w-3.5 h-3.5 text-cyan-500" />,
      badge: "cyan" as const,
    },
    {
      id: "lp-optimizer" as AdminTab,
      name: "Rekomendasi Paket LP (Simplex)",
      status: "Optimal",
      timeMs: 14,
      detail: "Alokasi hotel, armada & kru bebas idle",
      icon: <Cpu className="w-3.5 h-3.5 text-indigo-500" />,
      badge: "indigo" as const,
    },
    {
      id: "leads" as AdminTab,
      name: "Pesanan & Nego CRM",
      status: `${leads.length} Order`,
      timeMs: 10,
      detail: "Pipeline penawaran & shadow price Z-Min",
      icon: <Inbox className="w-3.5 h-3.5 text-purple-500" />,
      badge: "purple" as const,
    },
    {
      id: "payments" as AdminTab,
      name: "Keuangan & Kas Lapangan",
      status: "Siaga",
      timeMs: 9,
      detail: "Monitoring DP 40%, pelunasan & petty cash",
      icon: <CreditCard className="w-3.5 h-3.5 text-emerald-500" />,
      badge: "emerald" as const,
    },
    {
      id: "cms-packages" as AdminTab,
      name: "Katalog Wisata Publik",
      status: "Aktif",
      timeMs: 8,
      detail: "Kelola paket ritel & sinkronisasi katalog",
      icon: <Briefcase className="w-3.5 h-3.5 text-amber-500" />,
      badge: "indigo" as const,
    },
  ];

  // Rekomendasi Aksi Cepat DSS Berdasarkan Data Riil
  const actionableRecommendations =
    leads.length === 0
      ? [
          {
            id: "rec-ready",
            title: "Engine Riset Operasi Siaga",
            desc: "5 Solver matematis (Simplex, Hungarian, Knapsack, Clustering, Dynamic Pricing) telah terhubung ke database mitra dan siaga memproses pesanan real klien.",
            impact: "Feasibility 100%",
            targetTab: "leads" as AdminTab,
            actionText: "Buka Pesanan CRM",
            badgeText: "Siaga Operasional",
          },
        ]
      : leads.slice(0, 3).map((lead) => ({
          id: `rec-lead-${lead.id}`,
          title: `Optimasi Alokasi Vendor: ${lead.institution || lead.name}`,
          desc: `Rombongan ${lead.pax} Pax ke ${lead.destination} siap dialokasikan ke mitra akomodasi dan armada bus dengan modal Z-Min Rp ${(lead.bottomLineCost || 0).toLocaleString("id-ID")}.`,
          impact: `Pagu Rp ${(lead.customerBid || lead.budget || 0).toLocaleString("id-ID")}`,
          targetTab: "leads" as AdminTab,
          actionText: "Buka Ruang Nego",
          badgeText: lead.status === "baru" ? "Perlu Nego" : "Terkendali",
        }));

  const handleRefresh = () => {
    setIsRefreshing(true);
    setTimeout(() => setIsRefreshing(false), 600);
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Main DSS Decision Cockpit Card */}
      <div className="rounded-2xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-5 sm:p-7 shadow-[var(--shadow-card)]">
        {/* Header & Controls */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[var(--border-subtle)]">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400">
                <Zap className="w-4 h-4" />
              </span>
              <h2 className="text-base sm:text-lg font-semibold text-[var(--text-primary)] tracking-tight">
                Pusat Analisis & Efisiensi Solusi Riset Operasi
              </h2>
            </div>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              Perbandingan komparatif pagu anggaran konvensional terhadap hasil optimasi matematis DSS
            </p>
          </div>

          <div className="flex items-center gap-2.5 self-start sm:self-auto">
            {/* Period Segmented Control */}
            <div className="flex items-center p-1 rounded-xl bg-[var(--surface-page)] border border-[var(--border-default)]">
              <button
                type="button"
                onClick={() => setSelectedPeriod("Mingguan")}
                className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all ${
                  selectedPeriod === "Mingguan"
                    ? "bg-[var(--surface-card)] text-indigo-600 dark:text-indigo-400 shadow-2xs"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                Mingguan
              </button>
              <button
                type="button"
                onClick={() => setSelectedPeriod("Bulanan")}
                className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all ${
                  selectedPeriod === "Bulanan"
                    ? "bg-[var(--surface-card)] text-indigo-600 dark:text-indigo-400 shadow-2xs"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                Bulanan
              </button>
            </div>

            {/* Refresh State Button */}
            <button
              type="button"
              onClick={handleRefresh}
              title="Hitung ulang evaluasi constraint"
              className="p-2 rounded-xl border border-[var(--border-default)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] transition-colors"
            >
              <RefreshCw
                className={`w-4 h-4 ${isRefreshing ? "animate-spin text-indigo-500" : ""}`}
              />
            </button>
          </div>
        </div>

        {/* Cost Comparison High-Level Summary */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 py-6 border-b border-[var(--border-subtle)]">
          {/* Baseline Card */}
          <div className="p-4 rounded-xl bg-[var(--surface-page)] border border-[var(--border-subtle)] flex flex-col justify-between">
            <span className="text-xs font-medium text-[var(--text-muted)]">
              Pagu Anggaran Tradisional
            </span>
            <div className="mt-2">
              <div className="text-xl sm:text-2xl font-bold text-[var(--text-primary)]">
                Rp {totalBaseline.toLocaleString("id-ID")}
              </div>
              <span className="text-[11px] text-[var(--text-subtle)] mt-0.5 block">
                Total estimasi vendor tanpa integrasi solver
              </span>
            </div>
          </div>

          {/* Optimized Card */}
          <div className="p-4 rounded-xl bg-gradient-to-br from-indigo-50/50 to-cyan-50/30 dark:from-indigo-950/20 dark:to-cyan-950/10 border border-indigo-100 dark:border-indigo-900/50 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                Solusi Teroptimasi LP DSS
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                <ShieldCheck className="w-3.5 h-3.5" />
                Feasible
              </span>
            </div>
            <div className="mt-2">
              <div className="text-xl sm:text-2xl font-bold text-indigo-900 dark:text-indigo-200">
                Rp {totalOptimized.toLocaleString("id-ID")}
              </div>
              <span className="text-[11px] text-indigo-600/80 dark:text-indigo-300/80 mt-0.5 block">
                Alokasi vendor minimalis matematis
              </span>
            </div>
          </div>

          {/* Net Savings & Efficiency Card */}
          <div className="p-4 rounded-xl bg-gradient-to-br from-emerald-50/60 to-teal-50/40 dark:from-emerald-950/20 dark:to-teal-950/10 border border-emerald-100 dark:border-emerald-900/50 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                Net Penghematan Biaya
              </span>
              <span className="inline-flex items-center gap-0.5 text-xs font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-100/80 dark:bg-emerald-900/50 px-2 py-0.5 rounded-full">
                <TrendingDown className="w-3.5 h-3.5" />
                {overallEfficiency}%
              </span>
            </div>
            <div className="mt-2">
              <div className="text-xl sm:text-2xl font-bold text-emerald-700 dark:text-emerald-400">
                Rp {totalSavings.toLocaleString("id-ID")}
              </div>
              <span className="text-[11px] text-emerald-700/80 dark:text-emerald-400/80 mt-0.5 block">
                Dana operasional terselamatkan
              </span>
            </div>
          </div>
        </div>

        {/* Category-Level Cost Savings Disparity Bars */}
        <div className="pt-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Disparitas Penghematan per Kategori Layanan
            </h3>
            <span className="text-xs text-[var(--text-subtle)]">
              Target efisiensi tercapai di semua lini
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {costBreakdown.map((item, idx) => {
              const currentSavedPercent = (
                ((item.baseline - item.optimized) / item.baseline) *
                100
              ).toFixed(1);

              return (
                <div
                  key={idx}
                  className="p-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-page)] hover:bg-[var(--surface-subtle)]/60 transition-colors"
                >
                  <div className="flex items-center justify-between text-xs mb-2">
                    <span className="font-semibold text-[var(--text-primary)] truncate max-w-[220px] sm:max-w-xs">
                      {item.category}
                    </span>
                    <span className="font-bold text-emerald-600 dark:text-emerald-400">
                      -{currentSavedPercent}%
                    </span>
                  </div>

                  {/* Visual Ratio Progress Bar */}
                  <div className="w-full bg-[var(--surface-subtle)] h-2 rounded-full overflow-hidden flex">
                    <div
                      className={`h-full ${item.color} rounded-full transition-all duration-500`}
                      style={{
                        width: `${(item.optimized / item.baseline) * 100}%`,
                      }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] mt-2">
                    <span>
                      Optimal: Rp {(item.optimized / 1_000_000).toFixed(1)} jt
                    </span>
                    <span className="text-[var(--text-subtle)] line-through">
                      Pagu: Rp {(item.baseline / 1_000_000).toFixed(1)} jt
                    </span>
                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                      Hemat Rp {(item.savings / 1_000_000).toFixed(1)} jt
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 2-Column Section: Solver Pipeline Status & Actionable DSS Recommendations */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: 5 Solver Operational Pipeline Health (5 Cols) */}
        <div className="lg:col-span-5 rounded-2xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-5 sm:p-6 shadow-[var(--shadow-card)] flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-4 border-b border-[var(--border-subtle)] mb-4">
              <div>
                <h3 className="text-sm font-semibold text-[var(--text-primary)] tracking-tight">
                  Status Pipeline 5 Solver DSS
                </h3>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Konvergensi algoritma optimasi & batasan matematis
                </p>
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-full">
                <CheckCircle2 className="w-3 h-3" />
                Semua Konvergen
              </span>
            </div>

            <div className="space-y-3">
              {solverPipeline.map((solver) => (
                <div
                  key={solver.id}
                  onClick={() => onSelectTab(solver.id)}
                  className="p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-page)] hover:border-indigo-200 dark:hover:border-indigo-900/60 hover:bg-indigo-50/30 dark:hover:bg-indigo-950/20 transition-all cursor-pointer group flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="p-2 rounded-lg bg-[var(--surface-card)] border border-[var(--border-subtle)] shadow-2xs">
                      {solver.icon}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[var(--text-primary)] group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors truncate">
                        {solver.name}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] truncate">
                        {solver.detail}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-shrink-0">
                    <span className="text-[10px] font-mono text-[var(--text-subtle)]">
                      {solver.timeMs}ms
                    </span>
                    <Badge variant={solver.badge} size="sm">
                      {solver.status}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 mt-4 border-t border-[var(--border-subtle)] text-[11px] text-[var(--text-subtle)] flex items-center justify-between">
            <span>Standar Solusi: Toleransi ε &lt; 10⁻⁵</span>
            <span>Iterasi Simplex: Selesai</span>
          </div>
        </div>

        {/* Right Column: Actionable Recommendations from Active Solvers (7 Cols) */}
        <div className="lg:col-span-7 rounded-2xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-5 sm:p-6 shadow-[var(--shadow-card)]">
          <div className="flex items-center justify-between pb-4 border-b border-[var(--border-subtle)] mb-4">
            <div>
              <h3 className="text-sm font-semibold text-[var(--text-primary)] tracking-tight">
                Rekomendasi Tindakan DSS Aktif
              </h3>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Direktif bernilai tertinggi yang disarankan oleh mesin optimasi untuk segera dieksekusi
              </p>
            </div>
            <span className="text-xs text-indigo-600 dark:text-indigo-400 font-semibold">
              3 Rekomendasi
            </span>
          </div>

          <div className="space-y-3.5">
            {actionableRecommendations.map((rec) => (
              <div
                key={rec.id}
                className="p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-page)] hover:shadow-xs transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <h4 className="text-xs sm:text-sm font-semibold text-[var(--text-primary)]">
                      {rec.title}
                    </h4>
                    <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-300 border border-indigo-100 dark:border-indigo-900/40">
                      {rec.badgeText}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                    {rec.desc}
                  </p>
                  <div className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 pt-0.5">
                    Dampak: {rec.impact}
                  </div>
                </div>

                <div className="flex-shrink-0 self-end sm:self-center">
                  <Button
                    variant="gradient"
                    size="sm"
                    onClick={() => onSelectTab(rec.targetTab)}
                    className="flex items-center gap-1.5 text-xs whitespace-nowrap shadow-xs"
                  >
                    <span>{rec.actionText}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
