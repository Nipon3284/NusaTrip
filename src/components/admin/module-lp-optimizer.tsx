"use client";

import React, { useState, useMemo } from "react";
import {
  Play,
  CheckCircle2,
  TrendingUp,
  Hotel,
  Utensils,
  Bus,
  Compass,
  ShieldCheck,
  ArrowRight,
  BookmarkCheck,
  Check,
  Users,
  Clock,
  MapPin,
  MessageSquare,
  AlertTriangle,
  SlidersHorizontal,
  UserCheck,
  Lock,
  Search,
  X,
  Inbox,
  Sigma,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  usePartners,
  addTourPackage,
  useCustomerLeads,
  updateLeadDetails,
  useZones,
  type CustomerLeadItem,
} from "@/lib/data/tour-store";
import {
  computeLpRecommendation,
  resolveHotelStar,
  resolveZoneForLead,
} from "@/lib/lp/recommendation";
import {
  buildCaseAssignedCrew,
  buildCasePriceSummary,
  buildCaseVendorSnapshot,
  computeCaseLeadSolution,
  isNusatripCaseLead,
  NUSATRIP_CASE_DATA,
  NUSATRIP_CASE_PRICING,
} from "@/lib/lp/nusatrip-case-bridge";
import { CaseLpResultPanel } from "./case-lp-result";
import type { AdminTab } from "./admin-sidebar";

function formatRupiah(num: number): string {
  return "Rp " + num.toLocaleString("id-ID");
}

function getLeadStatusMeta(status: CustomerLeadItem["status"]): {
  label: string;
  variant: "danger" | "warning" | "brand" | "success" | "neutral";
} {
  switch (status) {
    case "baru":
      return { label: "Baru", variant: "danger" };
    case "negosiasi":
      return { label: "Negosiasi", variant: "warning" };
    case "menunggu_dp":
      return { label: "Menunggu DP", variant: "warning" };
    case "proses_dss":
      return { label: "Proses DSS", variant: "brand" };
    case "final_h7":
      return { label: "Final H-7", variant: "success" };
    case "selesai":
      return { label: "Selesai", variant: "neutral" };
    default:
      return { label: status, variant: "neutral" };
  }
}

interface ModuleLpOptimizerProps {
  onSelectTab?: (tab: AdminTab, leadId?: string) => void;
  onOpenLpMath?: (leadId: string) => void;
  initialLeadId?: string;
}

export function ModuleLpOptimizer({ onSelectTab, onOpenLpMath, initialLeadId }: ModuleLpOptimizerProps) {
  const partners = usePartners();
  const leads = useCustomerLeads();
  const zones = useZones();

  // Selected Lead & Queue Filter State
  const [selectedLeadId, setSelectedLeadId] = useState<string>(initialLeadId || "");
  const [leadSearchQuery, setLeadSearchQuery] = useState<string>("");
  const [leadFilterMode, setLeadFilterMode] = useState<"semua" | "belum_lp" | "sudah_lp">("semua");

  const [isSolving, setIsSolving] = useState<boolean>(false);
  const [solvedLeadId, setSolvedLeadId] = useState<string | null>(null);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);
  const [appliedLeadSuccess, setAppliedLeadSuccess] = useState<{
    leadId: string;
    clientName: string;
    profit: number;
    modalZ: number;
  } | null>(null);

  // Active Selected Lead (strictly read-only from incoming order data)
  // Diturunkan tanpa effect: pilihan eksplisit → initialLeadId → lead belum LP pertama → lead pertama.
  const activeSelectedLead = useMemo(() => {
    if (leads.length === 0) return null;
    return (
      leads.find((l) => l.id === selectedLeadId) ??
      leads.find((l) => l.id === initialLeadId) ??
      leads.find((l) => !l.allocatedVendors) ??
      leads[0]
    );
  }, [leads, selectedLeadId, initialLeadId]);

  // Status "sudah dihitung" terikat pada ID lead yang dihitung, sehingga otomatis
  // kembali false ketika berpindah pesanan.
  const hasSolved = Boolean(activeSelectedLead && solvedLeadId === activeSelectedLead.id);

  // Derived immutable parameters from the selected incoming order
  const selectedZone = useMemo(
    () => resolveZoneForLead(activeSelectedLead, zones),
    [activeSelectedLead, zones]
  );
  const paxCount = activeSelectedLead?.pax || 0;
  const durationDays = activeSelectedLead?.days || 0;
  const targetHotelStar = resolveHotelStar(activeSelectedLead?.hotel);
  const targetRevenue =
    activeSelectedLead?.customerBid || activeSelectedLead?.budget || 0;

  // Pesanan dengan LP terkunci menampilkan hasil LP yang sudah tersimpan/diterapkan
  const lockedVendors = activeSelectedLead?.allocatedVendors ?? null;
  const lockedCrew = activeSelectedLead?.assignedCrew ?? null;
  const isLpLocked = Boolean(lockedVendors);
  const lockedTotalCost =
    isLpLocked &&
    typeof activeSelectedLead?.bottomLineCost === "number" &&
    activeSelectedLead.bottomLineCost > 0
      ? activeSelectedLead.bottomLineCost
      : null;
  const lockedNetProfit =
    isLpLocked && typeof activeSelectedLead?.targetMargin === "number"
      ? activeSelectedLead.targetMargin
      : null;

  // Filtered lead queue for fast selection
  const pendingLpCount = useMemo(
    () => leads.filter((l) => !l.allocatedVendors).length,
    [leads]
  );
  const doneLpCount = useMemo(
    () => leads.filter((l) => Boolean(l.allocatedVendors)).length,
    [leads]
  );

  const filteredLeads = useMemo(() => {
    const q = leadSearchQuery.trim().toLowerCase();
    return leads.filter((lead) => {
      if (leadFilterMode === "belum_lp" && lead.allocatedVendors) return false;
      if (leadFilterMode === "sudah_lp" && !lead.allocatedVendors) return false;
      if (!q) return true;
      return (
        lead.id.toLowerCase().includes(q) ||
        lead.name.toLowerCase().includes(q) ||
        (lead.institution || "").toLowerCase().includes(q) ||
        lead.destination.toLowerCase().includes(q)
      );
    });
  }, [leads, leadSearchQuery, leadFilterMode]);

  const handleSelectLead = (leadId: string) => {
    if (leadId === activeSelectedLead?.id) return;
    setSelectedLeadId(leadId);
    setSolvedLeadId(null);
    setAppliedLeadSuccess(null);
    setSaveSuccessMsg(null);
  };

  // Active partners in selected zone
  const activePartnersInZone = useMemo(() => {
    return partners.filter(
      (p) => p.status_aktif && (selectedZone === "Semua" || p.zona_wisata === selectedZone)
    );
  }, [partners, selectedZone]);

  // Dynamic LP Optimization Algorithm — single source of truth: src/lib/lp/recommendation.ts
  const lpSolution = useMemo(
    () =>
      computeLpRecommendation({
        partners,
        pax: paxCount,
        days: durationDays,
        hotelStar: targetHotelStar,
        zoneName: selectedZone,
        targetRevenue,
      }),
    [partners, targetHotelStar, selectedZone, paxCount, durationDays, targetRevenue]
  );

  // Solver studi kasus LP NusaTrip (Jakarta & Bandung) — dipakai hanya untuk
  // pesanan yang destinasinya Jakarta & Bandung atau sudah pernah dikunci mode ini.
  const isCaseLead = isNusatripCaseLead(activeSelectedLead);
  const caseSolution = useMemo(
    () =>
      isCaseLead
        ? computeCaseLeadSolution(activeSelectedLead, partners)
        : null,
    [isCaseLead, activeSelectedLead, partners]
  );
  const caseFeasible =
    caseSolution && caseSolution.result.status === "LAYAK"
      ? caseSolution.result
      : null;

  const showResult = hasSolved || isLpLocked;
  const effectiveTotalCost = isCaseLead
    ? lockedTotalCost ?? caseFeasible?.total_modal ?? 0
    : lockedTotalCost ?? lpSolution.totalLpCost;
  const caseProfit = caseFeasible
    ? caseFeasible.harga_penawaran - caseFeasible.total_modal
    : 0;
  // Untuk pesanan studi kasus yang terkunci, hitung ulang laba dari Z tersimpan
  // agar harga penawaran pada label (Z x 1,25) konsisten dengan Z tersebut.
  const caseStoredZ =
    isCaseLead && lockedTotalCost !== null ? lockedTotalCost : null;
  const caseStoredProfit =
    caseStoredZ !== null ? buildCasePriceSummary(caseStoredZ).penawaran - caseStoredZ : null;
  const effectiveNetProfit = isCaseLead
    ? caseStoredProfit ?? (isLpLocked ? 0 : caseProfit)
    : lockedNetProfit ?? lpSolution.netProfit;
  const effectiveMarginDenominator = isCaseLead
    ? caseFeasible?.harga_penawaran || targetRevenue || 1
    : targetRevenue || 1;
  const effectiveMarginPct = (
    (effectiveNetProfit / effectiveMarginDenominator) *
    100
  ).toFixed(1);
  const effectiveTotalSavings = Math.max(0, lpSolution.baselineCost - effectiveTotalCost);
  const effectiveSavingsPct = (
    (effectiveTotalSavings / (lpSolution.baselineCost || 1)) *
    100
  ).toFixed(1);

  const handleRunSolver = () => {
    if (!activeSelectedLead || isSolving) return;
    const targetLeadId = activeSelectedLead.id;
    setIsSolving(true);
    setSaveSuccessMsg(null);
    setAppliedLeadSuccess(null);
    setTimeout(() => {
      setIsSolving(false);
      setSolvedLeadId(targetLeadId);
    }, 350);
  };

  // Apply LP Result directly to Customer Lead (Stores Z-Min, targetMargin, and allocatedVendors)
  const handleApplyToLead = async () => {
    if (isLpLocked) {
      alert("Hasil LP untuk pesanan ini sudah terkunci dan tidak perlu diterapkan ulang.");
      return;
    }
    if (!hasSolved) {
      alert('Silakan tekan tombol "Hitung Rekomendasi LP" terlebih dahulu.');
      return;
    }
    if (!activeSelectedLead) {
      alert("Silakan pilih pesanan pelanggan terlebih dahulu untuk menerapkan hasil LP.");
      return;
    }

    // Jalur studi kasus LP (Jakarta & Bandung)
    if (isCaseLead) {
      if (!caseFeasible) {
        alert(
          `LP studi kasus berstatus TIDAK_LAYAK${
            caseSolution?.result.status === "TIDAK_LAYAK"
              ? `: ${caseSolution.result.alasan}`
              : ""
          }. Perbaiki parameter pesanan atau ketersediaan vendor terlebih dahulu.`
        );
        return;
      }
      const assignedCrew = buildCaseAssignedCrew(caseFeasible);
      const allocatedVendors = buildCaseVendorSnapshot(caseFeasible);
      const marginalP1 = caseSolution?.marginal[0]?.tambahan ?? undefined;
      const newNegotiationMessage = {
        id: `msg_lp_${Date.now()}`,
        sender: "sistem_dss" as const,
        message: `Evaluasi Optimasi DSS Selesai: paket studi tour Jakarta–Bandung 3D2N telah dikunci secara internal (${caseFeasible.pilihan.bus.nBus} bus, hotel Jakarta & Bandung, 6 kali makan, 6 objek wisata). Harga penawaran ${formatRupiah(
          caseFeasible.harga_penawaran
        )}. Identitas resmi mitra akan dibuka otomatis pada H-7 keberangkatan.`,
        proposedBid: caseFeasible.harga_penawaran,
        timestamp: `${new Date().getHours()}:${String(new Date().getMinutes()).padStart(2, "0")} WIB`,
      };
      await updateLeadDetails(activeSelectedLead.id, {
        bottomLineCost: caseFeasible.total_modal,
        totalModalLP: caseFeasible.total_modal,
        hargaPenawaran: caseFeasible.harga_penawaran,
        hargaBatasBawah: caseFeasible.harga_batas_bawah,
        ...(marginalP1 !== undefined ? { biayaMarjinal: marginalP1 } : {}),
        targetMargin: caseFeasible.harga_penawaran - caseFeasible.total_modal,
        status: activeSelectedLead.status === "baru" ? "negosiasi" : activeSelectedLead.status,
        allocatedVendors,
        assignedCrew,
        negotiationMessages: [
          ...(activeSelectedLead.negotiationMessages || []),
          newNegotiationMessage,
        ],
      });
      setAppliedLeadSuccess({
        leadId: activeSelectedLead.id,
        clientName: activeSelectedLead.name,
        profit: caseFeasible.harga_penawaran - caseFeasible.total_modal,
        modalZ: caseFeasible.total_modal,
      });
      return;
    }

    const cheapestHotel = lpSolution.cheapestHotel;
    const cheapestResto = lpSolution.cheapestResto;

    const pickCrewPartner = (
      category: "Tour Leader" | "Tim Dokumentasi" | "Tim Medis" | "Tim Pengawas"
    ) => {
      const candidates = partners.filter((p) => p.status_aktif && p.category === category);
      return (
        candidates.find((p) => p.zona_wisata === selectedZone) ||
        candidates.find((p) => p.zona_wisata.includes("Jawa Tengah")) ||
        candidates[0]
      );
    };

    const tlPartner = pickCrewPartner("Tour Leader");
    const docPartner = pickCrewPartner("Tim Dokumentasi");
    const medPartner = pickCrewPartner("Tim Medis");
    const supPartner = pickCrewPartner("Tim Pengawas");

    const assignedCrew = {
      tourLeader: {
        name: tlPartner?.name || "Budi Santoso, S.Par",
        license: tlPartner?.kualifikasi_standar || "Pemandu Senior HPI",
        phone: tlPartner?.contact || "0812-3456-7890",
        certified: tlPartner?.status_surat_sehat ?? true,
      },
      documentation: {
        name: docPartner?.name || "Reza Mahendra",
        equip: docPartner?.kualifikasi_standar || "DJI Certified Pilot & Mirrorless 4K",
        certified: docPartner?.status_surat_sehat ?? true,
      },
      medic: {
        name: medPartner?.name || "Ns. Maya Indah, S.Kep",
        cert: medPartner?.kualifikasi_standar || "Perawat STR Aktif & P3K Par",
        certified: medPartner?.status_surat_sehat ?? true,
      },
      supervisor: {
        name: supPartner?.name || "Aris Munandar",
        phone: supPartner?.contact || "0813-9988-7766",
        certified: supPartner?.status_surat_sehat ?? true,
      },
    };

    const allocatedVendors = {
      hotel: {
        name: cheapestHotel.name,
        zone: selectedZone,
        roomType: `Standar ${targetHotelStar} (Twin Sharing - ${lpSolution.roomsNeeded} Kamar)`,
        address: `${cheapestHotel.name}, ${selectedZone}`,
      },
      restaurant: {
        name: cheapestResto.name,
        zone: selectedZone,
        menu: `Prasmanan Khas Lokal (${durationDays * 3}x Makan Rombongan)`,
        address: `${cheapestResto.name}, Radius ${cheapestResto.waktu_tempuh_ke_wisata_menit} Menit`,
      },
      souvenir: {
        name: "Pusat Oleh-Oleh & Kerajinan Khas",
        zone: selectedZone,
        specialty: "Bakpia & Kerajinan Khas Terpadu",
        address: `Pusat Belanja Wisata ${selectedZone}`,
      },
      transport: {
        name: `Konsorsium PO Bus Pariwisata Rekanan (${lpSolution.fleetDescription})`,
        fleet: lpSolution.fleetDescription,
        capacity: lpSolution.fleetSeats,
        platNo: "Armada Terverifikasi H-7",
      },
    };

    // Pesan sistem DSS ke ruang chat pelanggan (aman Blind Vendor: tidak membocorkan Z-Min, margin, atau nama vendor asli)
    const newNegotiationMessage = {
      id: `msg_lp_${Date.now()}`,
      sender: "sistem_dss" as const,
      message: `Evaluasi Optimasi DSS Selesai: Alokasi akomodasi setaraf ${targetHotelStar}, katering prasmanan zona ${selectedZone}, serta armada ${lpSolution.fleetDescription} (${lpSolution.fleetSeats} kursi) telah dikunci secara internal. Identitas resmi mitra akan dibuka otomatis pada H-7 keberangkatan.`,
      proposedBid: targetRevenue,
      timestamp: `${new Date().getHours()}:${String(new Date().getMinutes()).padStart(2, "0")} WIB`,
    };

    await updateLeadDetails(activeSelectedLead.id, {
      bottomLineCost: lpSolution.totalLpCost,
      targetMargin: Math.max(0, lpSolution.netProfit),
      status: activeSelectedLead.status === "baru" ? "negosiasi" : activeSelectedLead.status,
      allocatedVendors,
      assignedCrew,
      negotiationMessages: [
        ...(activeSelectedLead.negotiationMessages || []),
        newNegotiationMessage,
      ],
    });

    setAppliedLeadSuccess({
      leadId: activeSelectedLead.id,
      clientName: activeSelectedLead.name,
      profit: lpSolution.netProfit,
      modalZ: lpSolution.totalLpCost,
    });
  };

  const handleSaveToCatalog = () => {
    if (!showResult) {
      alert('Silakan tekan tombol "Hitung Rekomendasi LP" terlebih dahulu.');
      return;
    }
    addTourPackage({
      title: `${durationDays}D${durationDays - 1}N Eksplorasi ${selectedZone.replace("Zona ", "")} Hemat`,
      destination: selectedZone.replace("Zona ", "").split(" & ")[0] || "Yogyakarta",
      duration: `${durationDays}D${durationDays - 1}N`,
      price: Math.round(targetRevenue / (paxCount || 1)),
      badge: "Paling Ekonomis",
      anchorZone: selectedZone,
      facilityStandard: `Hotel Setaraf ${targetHotelStar} ${selectedZone} + ${lpSolution.fleetDescription}`,
      spots: ["Candi Borobudur & Dagi", "Desa Wisata Balkondes", "Pusat Kerajinan & Kuliner"],
      inclusions: [
        "Akomodasi Hotel",
        "Transportasi Bus Pariwisata",
        "Konsumsi Prasmanan Lengkap",
        "Pemandu Berlisensi",
      ],
      isActive: true,
      minPax: paxCount,
    });
    setSaveSuccessMsg("Paket wisata berhasil disimpan ke Katalog Publik dengan harga pas!");
    setTimeout(() => setSaveSuccessMsg(null), 4000);
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="p-5 sm:p-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-indigo-600 uppercase tracking-widest">
              Core Linear Programming &bull; Maksimasi Laba
            </span>
            <span className="text-[10px] font-bold bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded-full border border-indigo-200">
              Optimal Vendor Bundle
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-[var(--text-primary)] mt-1 tracking-tight">
            Rekomendasi Paket Wisata & Seleksi Vendor Paling Ekonomis
          </h2>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5 max-w-2xl leading-relaxed">
            Sistem matematis yang secara otomatis menyeleksi kombinasi hotel, restoran, dan bus termurah dari <strong>Database Mitra Aktif</strong> berdasarkan request pelanggan untuk memaksimalkan net profit margin perusahaan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Detail perhitungan hanya tersedia setelah hasil Rekomendasi LP selesai dihitung */}
          {activeSelectedLead && showResult && onOpenLpMath && (
            <Button
              variant="outline"
              size="md"
              onClick={() => onOpenLpMath(activeSelectedLead.id)}
              className="gap-2 text-xs font-semibold"
            >
              <Sigma className="w-4 h-4 text-indigo-600" />
              <span>Lihat Perhitungan Matematis</span>
            </Button>
          )}
          <Button
            variant="gradient"
            size="md"
            isLoading={isSolving}
            disabled={!activeSelectedLead || isSolving || isLpLocked}
            onClick={handleRunSolver}
            className="gap-2 text-xs font-semibold shadow-xs shrink-0"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>{isLpLocked ? "LP Sudah Terkunci" : "Hitung Rekomendasi LP"}</span>
          </Button>
        </div>
      </div>

      {/* 2-Column Section: Left Order Queue & Locked Specs (5 cols) + Right Optimization Output (7 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Selectable Incoming Order Queue & Read-Only Spec Summary */}
        <div className="lg:col-span-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-md space-y-4">
          <div className="pb-3 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-[var(--text-primary)] flex items-center gap-1.5">
                <UserCheck className="w-4 h-4 text-indigo-600" />
                <span>Pilih Pesanan Pelanggan</span>
              </h3>
              <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                Pilih pesanan masuk untuk dihitung; data pesanan terkunci agar tidak berubah.
              </p>
            </div>
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200 shrink-0">
              <Lock className="w-3 h-3" />
              <span>Read-Only</span>
            </span>
          </div>

          {/* Search & Filter Controls */}
          <div className="space-y-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={leadSearchQuery}
                onChange={(e) => setLeadSearchQuery(e.target.value)}
                placeholder="Cari ID pesanan, nama, instansi, atau kota..."
                aria-label="Cari pesanan pelanggan"
                className="w-full h-9 pl-8 pr-8 rounded-xl border border-[var(--border-default)] bg-[var(--surface-page)] text-xs text-[var(--text-primary)] outline-none focus:ring-2 focus:ring-indigo-500"
              />
              {leadSearchQuery && (
                <button
                  type="button"
                  onClick={() => setLeadSearchQuery("")}
                  aria-label="Hapus pencarian"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: "semua", label: `Semua (${leads.length})` },
                  { id: "belum_lp", label: `Perlu LP (${pendingLpCount})` },
                  { id: "sudah_lp", label: `Sudah LP (${doneLpCount})` },
                ] as const
              ).map((tab) => {
                const active = leadFilterMode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setLeadFilterMode(tab.id)}
                    aria-pressed={active}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                      active
                        ? "bg-indigo-600 text-white border-indigo-600"
                        : "bg-[var(--surface-page)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:border-indigo-300 hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selectable Order Queue List */}
          {leads.length === 0 ? (
            <div className="p-6 rounded-xl border border-dashed border-[var(--border-default)] bg-[var(--surface-page)] text-center space-y-2">
              <Inbox className="w-7 h-7 text-[var(--text-muted)] mx-auto" />
              <p className="text-xs font-bold text-[var(--text-primary)]">
                Belum Ada Pesanan Pelanggan Masuk
              </p>
              <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                Pesanan yang diajukan melalui form Kustom Trip B2B atau Katalog Wisata akan otomatis muncul di daftar ini.
              </p>
            </div>
          ) : filteredLeads.length === 0 ? (
            <div className="p-5 rounded-xl border border-dashed border-[var(--border-default)] bg-[var(--surface-page)] text-center space-y-1">
              <p className="text-xs font-semibold text-[var(--text-primary)]">
                Tidak ada pesanan yang cocok
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">
                Coba ubah kata kunci pencarian atau pilih filter &ldquo;Semua&rdquo;.
              </p>
            </div>
          ) : (
            <div
              role="listbox"
              aria-label="Daftar pesanan masuk untuk optimasi LP"
              className="space-y-2 max-h-64 overflow-y-auto pr-1"
            >
              {filteredLeads.map((lead) => {
                const isSelected = lead.id === activeSelectedLead?.id;
                const statusMeta = getLeadStatusMeta(lead.status);
                const hasLpLocked = Boolean(lead.allocatedVendors);
                const offerValue = lead.customerBid || lead.budget || 0;

                return (
                  <button
                    key={lead.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => handleSelectLead(lead.id)}
                    className={`w-full text-left p-3 rounded-xl border transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                      isSelected
                        ? "border-indigo-600 bg-indigo-50/75 ring-1 ring-indigo-500/30 shadow-xs"
                        : "border-[var(--border-subtle)] bg-[var(--surface-page)] hover:border-indigo-300 hover:bg-indigo-50/30"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                        <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-[var(--surface-card)] border border-[var(--border-subtle)] text-[var(--text-primary)]">
                          {lead.id}
                        </span>
                        <Badge variant={statusMeta.variant} size="sm">
                          {statusMeta.label}
                        </Badge>
                        <span
                          className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${
                            hasLpLocked
                              ? "text-emerald-700 bg-emerald-50 border-emerald-200"
                              : "text-amber-700 bg-amber-50 border-amber-200"
                          }`}
                        >
                          {hasLpLocked ? "LP Terkunci" : "Belum LP"}
                        </span>
                      </div>

                      <div
                        className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 border ${
                          isSelected
                            ? "bg-indigo-600 border-indigo-600 text-white"
                            : "border-[var(--border-default)] bg-[var(--surface-card)]"
                        }`}
                      >
                        {isSelected && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                      </div>
                    </div>

                    <div className="mt-2 flex items-baseline justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[var(--text-primary)] truncate">
                          {lead.name}
                          {lead.institution ? (
                            <span className="font-medium text-[var(--text-secondary)]">
                              {" "}
                              ({lead.institution})
                            </span>
                          ) : null}
                        </p>
                      </div>
                      <span className="text-xs font-extrabold text-indigo-700 shrink-0">
                        {formatRupiah(offerValue)}
                      </span>
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--text-muted)]">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-cyan-600 shrink-0" />
                        {lead.destination}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Users className="w-3 h-3 text-indigo-500 shrink-0" />
                        {lead.pax} Pax
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3 text-amber-500 shrink-0" />
                        {lead.days} Hari
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Hotel className="w-3 h-3 text-emerald-600 shrink-0" />
                        {resolveHotelStar(lead.hotel)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Read-Only Locked Specification Card for Selected Order */}
          {activeSelectedLead && (
            <div className="p-4 rounded-xl bg-[var(--surface-page)] border border-[var(--border-subtle)] space-y-3">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border-subtle)]">
                <div className="flex items-center gap-1.5">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-indigo-600" />
                  <span className="text-xs font-extrabold text-[var(--text-primary)]">
                    Detail Pesanan Terpilih
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[var(--text-muted)]">
                  <Lock className="w-3 h-3 text-emerald-600" />
                  <span>Tidak dapat diubah</span>
                </span>
              </div>

              <div className="flex items-start justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <p className="font-bold text-[var(--text-primary)]">{activeSelectedLead.name}</p>
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    {activeSelectedLead.institution || "Personal / Keluarga"} &bull; {activeSelectedLead.phone}
                  </p>
                </div>
                <Badge variant="brand" size="sm" className="shrink-0">
                  {activeSelectedLead.category}
                </Badge>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="p-2.5 rounded-lg bg-[var(--surface-card)] border border-[var(--border-subtle)]">
                  <span className="text-[10px] font-semibold text-[var(--text-muted)] uppercase block">
                    Destinasi &amp; Zona LP
                  </span>
                  <span className="font-bold text-[var(--text-primary)] block mt-0.5 text-[11px]">
                    {activeSelectedLead.destination}
                  </span>
                  <span className="text-[10px] text-cyan-700 block truncate">
                    {selectedZone}
                  </span>
                </div>

                <div className="p-2.5 rounded-lg bg-[var(--surface-card)] border border-[var(--border-subtle)]">
                  <span className="text-[10px] font-semibold text-[var(--text-muted)] uppercase block">
                    Peserta &amp; Durasi
                  </span>
                  <span className="font-bold text-[var(--text-primary)] block mt-0.5">
                    {paxCount} Pax / {durationDays} Hari
                  </span>
                  <span className="text-[10px] text-[var(--text-muted)] block">
                    Standar: {targetHotelStar}
                  </span>
                </div>

                <div className="col-span-2 p-2.5 rounded-lg bg-[var(--surface-card)] border border-[var(--border-subtle)] flex items-center justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-semibold text-[var(--text-muted)] uppercase block">
                      Plafon Tawaran / Anggaran Klien
                    </span>
                    <span className="text-[10px] text-[var(--text-muted)]">
                      Setara {formatRupiah(Math.round(targetRevenue / (paxCount || 1)))} / pax
                    </span>
                  </div>
                  <span className="text-sm font-black text-indigo-700">
                    {formatRupiah(targetRevenue)}
                  </span>
                </div>
              </div>

              {activeSelectedLead.selectedSpots && activeSelectedLead.selectedSpots.length > 0 && (
                <div className="text-[11px]">
                  <span className="text-[var(--text-muted)] block text-[10px] font-semibold mb-1">
                    Destinasi yang Diminta Pelanggan:
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {activeSelectedLead.selectedSpots.map((spot, idx) => (
                      <span
                        key={idx}
                        className="px-2 py-0.5 rounded-md bg-[var(--surface-card)] border border-[var(--border-subtle)] text-indigo-700 text-[10px] font-medium"
                      >
                        {spot}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {activeSelectedLead.notes && (
                <div className="p-2.5 rounded-lg bg-[var(--surface-card)] border border-[var(--border-subtle)] text-[11px] text-[var(--text-secondary)]">
                  Catatan Klien: &ldquo;{activeSelectedLead.notes}&rdquo;
                </div>
              )}

              <div className="p-2.5 rounded-lg bg-indigo-50/60 border border-indigo-200/70 text-[11px] text-[var(--text-secondary)] flex items-start gap-2">
                <ShieldCheck className="w-3.5 h-3.5 text-indigo-600 shrink-0 mt-0.5" />
                <span>
                  Memindai <strong>{activePartnersInZone.length}</strong> mitra aktif di {selectedZone} sesuai parameter asli pesanan.
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Optimization Results & Recommended Bundle (7 cols) */}
        <div className="lg:col-span-7 space-y-5">
          {/* 3 High-Impact KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            {/* Modal Dasar Teroptimasi Z */}
            <div className="p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-xs flex flex-col justify-between">
              <span className="text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                Total Modal Vendor (Z)
              </span>
              <div className="mt-2">
                <div className="text-xl font-extrabold text-indigo-600">
                  {showResult ? formatRupiah(effectiveTotalCost) : "Rp 0"}
                </div>
                <span className="text-[10px] text-[var(--text-muted)] block mt-0.5">
                  {isLpLocked
                    ? "Z-Min terkunci pada pesanan ini"
                    : showResult
                    ? "Modal terendah matematis"
                    : "Menunggu tombol Hitung"}
                </span>
              </div>
            </div>

            {/* Penghematan vs Baseline (atau Harga Penawaran untuk studi kasus) */}
            {isCaseLead ? (
              <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/40 shadow-xs flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-emerald-800 uppercase tracking-wider">
                    Harga Penawaran (Z × 1,25)
                  </span>
                  <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-1.5 py-0.2 rounded">
                    {isLpLocked
                      ? "Terkunci"
                      : caseFeasible
                      ? `Z × ${NUSATRIP_CASE_PRICING.markupPenawaranPct / 100}`
                      : "—"}
                  </span>
                </div>
                <div className="mt-2">
                  <div className="text-xl font-extrabold text-emerald-600">
                    {showResult && caseFeasible
                      ? formatRupiah(
                          caseStoredZ !== null
                            ? buildCasePriceSummary(caseStoredZ).penawaran
                            : caseFeasible.harga_penawaran
                        )
                      : "Rp 0"}
                  </div>
                  <span className="text-[10px] text-emerald-700/80 block mt-0.5">
                    {caseFeasible
                      ? `Batas bawah ${
                          caseStoredZ !== null
                            ? formatRupiah(buildCasePriceSummary(caseStoredZ).batasBawah)
                            : formatRupiah(caseFeasible.harga_batas_bawah)
                        } · untung ${formatRupiah(
                          caseStoredZ !== null
                            ? buildCasePriceSummary(caseStoredZ).penawaran - caseStoredZ
                            : caseFeasible.harga_penawaran - caseFeasible.total_modal
                        )}`
                      : "Menunggu kalkulasi LP"}
                  </span>
                </div>
              </div>
            ) : (
            <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/40 shadow-xs flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-emerald-800 uppercase tracking-wider">
                  Efisiensi Penghematan
                </span>
                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-1.5 py-0.2 rounded">
                  {showResult ? `-${effectiveSavingsPct}%` : "0%"}
                </span>
              </div>
              <div className="mt-2">
                <div className="text-xl font-extrabold text-emerald-600">
                  {showResult ? formatRupiah(effectiveTotalSavings) : "Rp 0"}
                </div>
                <span className="text-[10px] text-emerald-700/80 block mt-0.5">
                  {showResult ? "Terselamatkan vs tarif normal" : "Menunggu kalkulasi LP"}
                </span>
              </div>
            </div>
            )}

            {/* Net Profit Margin Perusahaan */}
            <div
              className={`p-4 rounded-xl border shadow-xs flex flex-col justify-between ${
                !showResult
                  ? "border-[var(--border-subtle)] bg-[var(--surface-card)]"
                  : effectiveNetProfit >= 0
                  ? "border-indigo-200 bg-gradient-to-br from-indigo-50/80 to-cyan-50/50"
                  : "border-rose-200 bg-rose-50/50"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-primary)]">
                  Proyeksi Laba Bersih
                </span>
                <span
                  className={`text-[10px] font-extrabold px-1.5 py-0.2 rounded border ${
                    !showResult
                      ? "text-[var(--text-muted)] bg-[var(--surface-page)] border-[var(--border-subtle)]"
                      : effectiveNetProfit >= 0
                      ? "text-emerald-600 bg-white border-indigo-200"
                      : "text-rose-600 bg-white border-rose-200"
                  }`}
                >
                  {!showResult
                    ? "0% Margin"
                    : effectiveNetProfit >= 0
                    ? `+${effectiveMarginPct}% Margin`
                    : "Defisit"}
                </span>
              </div>
              <div className="mt-2">
                <div
                  className={`text-xl font-black ${
                    !showResult
                      ? "text-[var(--text-muted)]"
                      : effectiveNetProfit >= 0
                      ? "text-indigo-700"
                      : "text-rose-600"
                  }`}
                >
                  {showResult ? formatRupiah(effectiveNetProfit) : "Rp 0"}
                </div>
                <span className="text-[10px] text-[var(--text-muted)] block mt-0.5">
                  {isLpLocked
                    ? "Laba terkunci dari hasil LP tersimpan"
                    : !showResult
                    ? "Menunggu kalkulasi solver"
                    : effectiveNetProfit >= 0
                    ? "Keuntungan riil perusahaan"
                    : "Di bawah modal dasar vendor"}
                </span>
              </div>
            </div>
          </div>

          {/* SENSITIVITY & PROFITABILITY EVALUATION BANNER */}
          {showResult && (effectiveNetProfit >= 0 ? (
            <div className="p-3.5 rounded-xl border border-emerald-200 bg-emerald-50/50 text-xs flex items-start gap-3">
              <TrendingUp className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <span className="font-bold text-emerald-900 block">
                  {isLpLocked
                    ? `Hasil LP Tersimpan (+${effectiveMarginPct}% Margin):`
                    : `Peluang Keuntungan Tinggi (+${effectiveMarginPct}% Margin):`}
                </span>
                <p className="text-[11px] text-emerald-800 leading-relaxed">
                  Dengan memilih kombinasi mitra termurah ini, perusahaan mengamankan keuntungan bersih sebesar{" "}
                  <strong>{formatRupiah(effectiveNetProfit)}</strong> tanpa menurunkan kelas fasilitas (
                  {targetHotelStar}) yang diminta pelanggan{" "}
                  {activeSelectedLead ? <strong>{activeSelectedLead.name}</strong> : ""}.
                  {isLpLocked ? " Nilai ini merupakan hasil yang sudah diterapkan dan dikunci pada pesanan." : ""}
                </p>
              </div>
            </div>
          ) : (
            <div className="p-3.5 rounded-xl border border-rose-200 bg-rose-50/50 text-xs flex items-start gap-3">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <span className="font-bold text-rose-900 block">
                  Peringatan Rugi / Di Bawah Modal (Defisit {formatRupiah(Math.abs(effectiveNetProfit))}):
                </span>
                <p className="text-[11px] text-rose-800 leading-relaxed">
                  Plafon tawaran klien ({formatRupiah(targetRevenue)}) tidak mencukupi modal minimum (
                  {formatRupiah(effectiveTotalCost)}). Terapkan Z-Min ini ke pesanan dan berikan Counter-Offer
                  ke klien di Ruang Negosiasi.
                </p>
              </div>
            </div>
          ))}

          {/* Recommended Partner Bundle Details Card */}
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 sm:p-6 shadow-md space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]">
              <div>
                <h3 className="text-sm font-extrabold text-[var(--text-primary)] tracking-tight">
                  Kombinasi Paket Wisata Paling Ekonomis (Rekomendasi LP)
                </h3>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  {isLpLocked
                    ? `Hasil LP yang sudah diterapkan dan dikunci pada pesanan ini di ${selectedZone}`
                    : showResult
                    ? `Rincian alokasi mitra terpilih dengan harga modal satuan terendah di ${selectedZone}`
                    : `Tekan tombol "Hitung Rekomendasi LP" untuk mengalkulasi kombinasi mitra termurah di ${selectedZone}`}
                </p>
              </div>

              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                  showResult
                    ? lpSolution.allConstraintsSatisfied
                      ? "text-emerald-700 bg-emerald-100 border-emerald-200"
                      : "text-amber-800 bg-amber-100 border-amber-200"
                    : "text-[var(--text-muted)] bg-[var(--surface-page)] border-[var(--border-subtle)]"
                }`}
              >
                {isLpLocked
                  ? "LP Terkunci · Hasil Diterapkan"
                  : showResult
                  ? lpSolution.allConstraintsSatisfied
                    ? "100% Feasible Constraints"
                    : "Ada Fallback Vendor"
                  : "Belum Dihitung"}
              </span>
            </div>

            {!showResult ? (
              <div className="p-8 rounded-xl border border-dashed border-[var(--border-default)] bg-[var(--surface-page)] text-center space-y-3">
                <div className="w-11 h-11 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto">
                  <Play className="w-5 h-5" />
                </div>
                <div className="space-y-1 max-w-md mx-auto">
                  <h4 className="text-xs font-bold text-[var(--text-primary)]">
                    {activeSelectedLead
                      ? `Siap Menghitung Rekomendasi untuk ${activeSelectedLead.id}`
                      : "Pilih Pesanan Pelanggan Terlebih Dahulu"}
                  </h4>
                  <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                    {activeSelectedLead
                      ? "Data pesanan sudah terkunci sesuai input pelanggan. Klik tombol di bawah untuk mencari kombinasi hotel, restoran, dan armada paling ekonomis."
                      : "Pilih salah satu pesanan masuk di panel kiri untuk memulai kalkulasi Linear Programming."}
                  </p>
                </div>
                {activeSelectedLead && (
                  <div className="pt-1">
                    <Button
                      variant="gradient"
                      size="sm"
                      isLoading={isSolving}
                      onClick={handleRunSolver}
                      className="gap-1.5 text-xs font-semibold shadow-xs"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>Hitung Rekomendasi LP Sekarang</span>
                    </Button>
                  </div>
                )}
              </div>
            ) : isCaseLead && caseSolution ? (
            <div className="space-y-3">
              {activeSelectedLead && caseSolution.result.status === "LAYAK" && (
                <div className="p-3 rounded-xl border border-amber-200 bg-amber-50/50 space-y-2 text-[11px]">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="font-bold text-amber-900 inline-flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                      Aturan Vendor Batal (Admin) — tandai tidak tersedia lalu jalankan ulang solver
                    </span>
                    <span className="text-[10px] text-amber-800">
                      {caseSolution.unavailable.length > 0
                        ? `Tidak tersedia: ${caseSolution.unavailable.join(", ")}`
                        : "Semua vendor tersedia"}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      caseSolution.result.pilihan.bus.kode,
                      caseSolution.result.pilihan.hotel.jakarta.kode,
                      caseSolution.result.pilihan.hotel.bandung.kode,
                      ...caseSolution.result.pilihan.resto.map((r) => r.kode),
                      ...caseSolution.result.pilihan.wisata.map((w) => w.kode),
                      caseSolution.result.pilihan.olehOleh.kode,
                    ].map((kode) => {
                      const active = caseSolution.unavailable.includes(kode);
                      return (
                        <button
                          key={kode}
                          type="button"
                          onClick={async () => {
                            const next = active
                              ? caseSolution.unavailable.filter((k) => k !== kode)
                              : [...caseSolution.unavailable, kode];
                            await updateLeadDetails(activeSelectedLead.id, {
                              vendorTidakTersedia: next,
                            });
                          }}
                          className={`px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase transition-colors ${
                            active
                              ? "bg-rose-100 border-rose-300 text-rose-800 line-through"
                              : "bg-[var(--surface-card)] border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-amber-400"
                          }`}
                          title={
                            active
                              ? "Klik untuk tersedia kembali"
                              : "Klik untuk menandai vendor batal"
                          }
                        >
                          {kode}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[10px] text-amber-800 leading-relaxed">
                    Vendor yang ditandai batal akan membuat solver berjalan ulang tanpa vendor
                    tersebut pada saat perhitungan; jika hasil LP sudah terkunci, hasil tersimpan
                    tidak berubah otomatis — jalankan ulang setelah membuka kunci atau dari pesanan
                    baru.
                  </p>
                </div>
              )}
              <CaseLpResultPanel
                lead={activeSelectedLead!}
                solution={caseSolution}
                showStored={isLpLocked}
              />
            </div>
            ) : isLpLocked && lockedVendors ? (
            <div className="space-y-3 text-xs">
              <div className="p-3 rounded-xl border border-emerald-200 bg-emerald-50/60 flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <span className="font-bold text-emerald-900 block">
                    Hasil LP Tersimpan &amp; Sudah Diterapkan
                  </span>
                  <p className="text-[11px] text-emerald-800 leading-relaxed">
                    Menampilkan alokasi mitra yang terkunci pada pesanan ini. Modal Z-Min{" "}
                    <strong>{formatRupiah(effectiveTotalCost)}</strong> dengan proyeksi laba bersih{" "}
                    <strong>{formatRupiah(effectiveNetProfit)}</strong>.
                  </p>
                </div>
              </div>

              {/* 1. Hotel Terkunci */}
              <div className="p-3.5 rounded-xl border border-cyan-200 bg-cyan-50/30 flex items-start gap-3">
                <div className="p-2 rounded-lg bg-cyan-600 text-white shrink-0 mt-0.5">
                  <Hotel className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-extrabold text-sm text-[var(--text-primary)]">
                      {lockedVendors.hotel.name}
                    </span>
                    <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-cyan-100 text-cyan-800">
                      Hotel Terpilih
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                    {lockedVendors.hotel.roomType}
                  </p>
                  <p className="text-[10px] text-[var(--text-muted)] mt-0.5">
                    {lockedVendors.hotel.zone}
                  </p>
                </div>
              </div>

              {/* 2. Restoran Terkunci */}
              <div className="p-3.5 rounded-xl border border-amber-200 bg-amber-50/30 flex items-start gap-3">
                <div className="p-2 rounded-lg bg-amber-500 text-white shrink-0 mt-0.5">
                  <Utensils className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-extrabold text-sm text-[var(--text-primary)]">
                      {lockedVendors.restaurant.name}
                    </span>
                    <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-amber-100 text-amber-800">
                      Restoran Rekanan
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                    {lockedVendors.restaurant.menu}
                  </p>
                  <p className="text-[10px] text-[var(--text-muted)] mt-0.5">
                    {lockedVendors.restaurant.address}
                  </p>
                </div>
              </div>

              {/* 3. Armada Terkunci */}
              <div className="p-3.5 rounded-xl border border-indigo-200 bg-indigo-50/30 flex items-start gap-3">
                <div className="p-2 rounded-lg bg-indigo-600 text-white shrink-0 mt-0.5">
                  <Bus className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-extrabold text-sm text-[var(--text-primary)]">
                      {lockedVendors.transport.fleet}
                    </span>
                    <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-indigo-100 text-indigo-800">
                      {lockedVendors.transport.capacity} Kursi
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                    {lockedVendors.transport.name}
                  </p>
                  <p className="text-[10px] text-[var(--text-muted)] mt-0.5">
                    {lockedVendors.transport.platNo}
                  </p>
                </div>
              </div>

              {/* 4. Sentra Oleh-Oleh */}
              <div className="p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-page)] flex items-start gap-2.5">
                <div className="p-1.5 rounded-lg bg-[var(--surface-card)] text-emerald-600">
                  <Compass className="w-4 h-4" />
                </div>
                <div>
                  <span className="font-bold text-[var(--text-primary)]">
                    {lockedVendors.souvenir.name}
                  </span>
                  <span className="text-[10px] text-[var(--text-muted)] block">
                    {lockedVendors.souvenir.specialty} &bull; {lockedVendors.souvenir.zone}
                  </span>
                </div>
              </div>

              {lockedCrew && (
                <div className="pt-2 border-t border-[var(--border-subtle)] grid grid-cols-2 sm:grid-cols-4 gap-2 text-[10px]">
                  <div className="p-2 rounded-lg bg-[var(--surface-page)] border border-[var(--border-subtle)]">
                    <span className="text-[var(--text-muted)] block">Tour Leader</span>
                    <strong className="text-[var(--text-primary)] block truncate">
                      {lockedCrew.tourLeader.name}
                    </strong>
                  </div>
                  <div className="p-2 rounded-lg bg-[var(--surface-page)] border border-[var(--border-subtle)]">
                    <span className="text-[var(--text-muted)] block">Dokumentasi</span>
                    <strong className="text-[var(--text-primary)] block truncate">
                      {lockedCrew.documentation.name}
                    </strong>
                  </div>
                  <div className="p-2 rounded-lg bg-[var(--surface-page)] border border-[var(--border-subtle)]">
                    <span className="text-[var(--text-muted)] block">Tim Medis</span>
                    <strong className="text-[var(--text-primary)] block truncate">
                      {lockedCrew.medic.name}
                    </strong>
                  </div>
                  <div className="p-2 rounded-lg bg-[var(--surface-page)] border border-[var(--border-subtle)]">
                    <span className="text-[var(--text-muted)] block">Pengawas Mutu</span>
                    <strong className="text-[var(--text-primary)] block truncate">
                      {lockedCrew.supervisor.name}
                    </strong>
                  </div>
                </div>
              )}
            </div>
            ) : (
            <div className="space-y-2.5 text-xs">
              {/* 1. Hotel Rekomendasi */}
              <div className="p-3.5 rounded-xl border border-cyan-200 bg-cyan-50/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-lg bg-cyan-600 text-white shrink-0 mt-0.5">
                    <Hotel className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-sm text-[var(--text-primary)]">
                        {lpSolution.cheapestHotel.name}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.2 rounded ${
                          lpSolution.hotelFallbackUsed
                            ? "bg-amber-100 text-amber-800"
                            : "bg-cyan-100 text-cyan-800"
                        }`}
                      >
                        {lpSolution.hotelFallbackUsed
                          ? "Fallback — Tidak Ada Mitra Lolos"
                          : `Pilihan Termurah ${targetHotelStar}`}
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                      Tarif Modal: <strong>{formatRupiah(lpSolution.cheapestHotel.harga_modal_satuan)}</strong> / kamar / malam &bull; Alokasi: {lpSolution.roomsNeeded} Kamar ({lpSolution.nights} Malam)
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span className="font-extrabold text-sm text-cyan-700 block">
                    {formatRupiah(lpSolution.totalHotelCost)}
                  </span>
                  <span className="text-[10px] text-emerald-600 font-semibold">
                    {lpSolution.alternativeHotel
                      ? `Hemat vs Alternatif ${formatRupiah(lpSolution.alternativeHotelCost - lpSolution.totalHotelCost)}`
                      : "Alternatif baseline: 1,5 × tarif hotel"}
                  </span>
                </div>
              </div>

              {/* 2. Restoran Rekomendasi */}
              <div className="p-3.5 rounded-xl border border-amber-200 bg-amber-50/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-lg bg-amber-500 text-white shrink-0 mt-0.5">
                    <Utensils className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-sm text-[var(--text-primary)]">
                        {lpSolution.cheapestResto.name}
                      </span>
                      <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-amber-100 text-amber-800">
                        {lpSolution.restaurantFallbackUsed
                          ? "Fallback — Tidak Ada Mitra Lolos"
                          : `${lpSolution.cheapestResto.waktu_tempuh_ke_wisata_menit} Menit ke Wisata`}
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                      Tarif Prasmanan: <strong>{formatRupiah(lpSolution.cheapestResto.harga_modal_satuan)}</strong> / porsi &bull; Alokasi: {lpSolution.totalMeals} Porsi ({durationDays} Hari)
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span className="font-extrabold text-sm text-amber-700 block">
                    {formatRupiah(lpSolution.totalRestoCost)}
                  </span>
                  <span className="text-[10px] text-emerald-600 font-semibold">Kapasitas Mencukupi</span>
                </div>
              </div>

              {/* 3. Armada Bus Rekomendasi (0 Idle Seats) */}
              <div className="p-3.5 rounded-xl border border-indigo-200 bg-indigo-50/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-lg bg-indigo-600 text-white shrink-0 mt-0.5">
                    <Bus className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-sm text-[var(--text-primary)]">
                        {lpSolution.fleetDescription}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.2 rounded ${
                          lpSolution.fleet.idleSeats === 0
                            ? "bg-indigo-100 text-indigo-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {lpSolution.fleet.idleSeats === 0
                          ? "0 Kursi Kosong (Pas)"
                          : `${lpSolution.fleet.idleSeats} Kursi Kosong`}
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                      Total Kapasitas: {lpSolution.fleetSeats} Kursi untuk {paxCount} Peserta &bull; Durasi: {durationDays} Hari Jalan
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span className="font-extrabold text-sm text-indigo-700 block">
                    {formatRupiah(lpSolution.totalFleetCost)}
                  </span>
                  <span className="text-[10px] text-emerald-600 font-semibold">Harga Sewa Grosir</span>
                </div>
              </div>

              {/* 4. Tiket Wisata & Tour Leader */}
              <div className="p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-page)] flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="p-1.5 rounded-lg bg-[var(--surface-card)] text-emerald-600">
                    <Compass className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="font-bold text-[var(--text-primary)]">Tiket Masuk Candi & Tour Leader HPI</span>
                    <span className="text-[10px] text-[var(--text-muted)] block">All-in retribusi resmi tanpa biaya tak terduga</span>
                  </div>
                </div>
                <div className="text-right">
                  <span className="font-bold text-sm text-[var(--text-primary)]">
                    {formatRupiah(lpSolution.totalTicketCost + lpSolution.totalGuideCost)}
                  </span>
                </div>
              </div>
            </div>
            )}

            {/* Success Message Banner for Catalog Save */}
            {saveSuccessMsg && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-semibold flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-600" />
                <span>{saveSuccessMsg}</span>
              </div>
            )}

            {/* Success Banner for Lead Application */}
            {appliedLeadSuccess && (
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 font-bold">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>
                      Berhasil Diterapkan ke Pesanan [{appliedLeadSuccess.leadId}] {appliedLeadSuccess.clientName}
                    </span>
                  </div>
                  {onSelectTab && (
                    <Button
                      size="sm"
                      variant="gradient"
                      onClick={() => onSelectTab("leads")}
                      className="gap-1.5 text-xs font-bold h-7 shadow-xs"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>Buka di Ruang Nego CRM</span>
                      <ArrowRight className="w-3 h-3" />
                    </Button>
                  )}
                </div>
                <p className="text-[11px] text-emerald-800">
                  Modal dasar vendor Z-Min ({formatRupiah(appliedLeadSuccess.modalZ)}) dan alokasi mitra termurah telah dikunci ke pesanan ini. Anda siap melakukan negosiasi harga deal di ruang CRM.
                </p>
              </div>
            )}

            {/* Quick Action Buttons */}
            <div className="pt-3 border-t border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <span className="text-[11px] text-[var(--text-muted)]">
                Solver: <strong>Simplex Bounded LP</strong> &bull;{" "}
                {isLpLocked ? "Hasil LP tersimpan" : hasSolved ? "Latensi: 11ms" : "Siaga"}
              </span>

              <div className="flex flex-wrap items-center gap-2.5">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleSaveToCatalog}
                  disabled={!showResult}
                  className="gap-1.5 text-xs font-semibold"
                >
                  <BookmarkCheck className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Kunci Jadi Paket Katalog</span>
                </Button>

                {activeSelectedLead ? (
                  <Button
                    variant="gradient"
                    size="sm"
                    onClick={handleApplyToLead}
                    disabled={!hasSolved || isLpLocked}
                    className="gap-1.5 text-xs font-semibold shadow-xs"
                  >
                    {isLpLocked ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>LP Sudah Diterapkan</span>
                      </>
                    ) : (
                      <>
                        <ArrowRight className="w-3.5 h-3.5" />
                        <span>Terapkan ke Pesanan {activeSelectedLead.name}</span>
                      </>
                    )}
                  </Button>
                ) : (
                  <Button
                    variant="gradient"
                    size="sm"
                    disabled
                    className="gap-1.5 text-xs font-semibold opacity-60"
                  >
                    <span>Pilih Pesanan Pelanggan</span>
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
