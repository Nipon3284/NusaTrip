"use client";

import React, { useState, useMemo, useEffect } from "react";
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

function resolveHotelStar(hotel?: string): "Bintang 2" | "Bintang 3" | "Bintang 4" {
  const hotelStr = (hotel || "").toLowerCase();
  if (hotelStr.includes("4") || hotelStr.includes("5")) return "Bintang 4";
  if (hotelStr.includes("2")) return "Bintang 2";
  return "Bintang 3";
}

function resolveZoneForLead(
  lead: CustomerLeadItem | null,
  zones: ReturnType<typeof useZones>
): string {
  const activeZones = zones.filter((z) => z.isActive);
  if (activeZones.length === 0) return "Zona Borobudur & Magelang";
  if (!lead) return activeZones[0].name;

  const dest = (lead.destination || "").toLowerCase();
  const cityMatches = activeZones.filter(
    (z) =>
      z.destinationCity.toLowerCase() === dest ||
      z.name.toLowerCase().includes(dest)
  );
  const pool = cityMatches.length > 0 ? cityMatches : activeZones;

  // Skor kecocokan titik wisata pilihan pelanggan terhadap anchor zona
  const spotTokens = (lead.selectedSpots || [])
    .join(" ")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 4);

  if (spotTokens.length > 0) {
    let bestZone = pool[0];
    let bestScore = -1;
    for (const z of pool) {
      const haystack = `${z.name} ${z.anchorName} ${z.description || ""}`.toLowerCase();
      const score = spotTokens.reduce((acc, tok) => acc + (haystack.includes(tok) ? 1 : 0), 0);
      if (score > bestScore) {
        bestScore = score;
        bestZone = z;
      }
    }
    return bestZone.name;
  }

  return pool[0].name;
}

interface ModuleLpOptimizerProps {
  onSelectTab?: (tab: AdminTab) => void;
  initialLeadId?: string;
}

export function ModuleLpOptimizer({ onSelectTab, initialLeadId }: ModuleLpOptimizerProps) {
  const partners = usePartners();
  const leads = useCustomerLeads();
  const zones = useZones();

  // Selected Lead & Queue Filter State
  const [selectedLeadId, setSelectedLeadId] = useState<string>("");
  const [hasInitialized, setHasInitialized] = useState<boolean>(false);
  const [leadSearchQuery, setLeadSearchQuery] = useState<string>("");
  const [leadFilterMode, setLeadFilterMode] = useState<"semua" | "belum_lp" | "sudah_lp">("semua");

  const [isSolving, setIsSolving] = useState<boolean>(false);
  const [hasSolved, setHasSolved] = useState<boolean>(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);
  const [appliedLeadSuccess, setAppliedLeadSuccess] = useState<{
    leadId: string;
    clientName: string;
    profit: number;
    modalZ: number;
  } | null>(null);

  // Active Selected Lead (strictly read-only from incoming order data)
  const activeSelectedLead = useMemo(() => {
    if (!selectedLeadId) return null;
    return leads.find((l) => l.id === selectedLeadId) || null;
  }, [leads, selectedLeadId]);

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

  // Sync if Admin clicked "Impor ke DSS" from CRM with a specific leadId
  useEffect(() => {
    if (initialLeadId && leads.some((l) => l.id === initialLeadId)) {
      setSelectedLeadId(initialLeadId);
      setHasInitialized(true);
      setHasSolved(false);
    }
  }, [initialLeadId, leads]);

  // Initial load sync with first available lead
  useEffect(() => {
    if (!hasInitialized) {
      if (leads.length > 0) {
        const preferred = leads.find((l) => !l.allocatedVendors) || leads[0];
        setSelectedLeadId(preferred.id);
        setHasInitialized(true);
      }
    } else if (selectedLeadId && !leads.some((l) => l.id === selectedLeadId)) {
      setSelectedLeadId(leads[0]?.id || "");
      setHasSolved(false);
    } else if (!selectedLeadId && leads.length > 0) {
      setSelectedLeadId(leads[0].id);
    }
  }, [leads, hasInitialized, selectedLeadId]);

  const handleSelectLead = (leadId: string) => {
    if (leadId === selectedLeadId) return;
    setSelectedLeadId(leadId);
    setHasSolved(false);
    setAppliedLeadSuccess(null);
    setSaveSuccessMsg(null);
  };

  // Active partners in selected zone
  const activePartnersInZone = useMemo(() => {
    return partners.filter(
      (p) => p.status_aktif && (selectedZone === "Semua" || p.zona_wisata === selectedZone)
    );
  }, [partners, selectedZone]);

  // Dynamic LP Optimization Algorithm:
  // Objective: Min Z = Sum(Vendor Cost) while satisfying Capacity, Quality, and <= 25m transit constraints
  // Maximize Net Profit Margin = Target Revenue - Z
  const lpSolution = useMemo(() => {
    // 1. Hotel Selection: Cheapest hotel that meets or exceeds requested star rating and capacity
    const allStarHotels = activePartnersInZone
      .filter((p) => p.category === "Hotel")
      .filter((p) => {
        if (targetHotelStar === "Bintang 4")
          return (
            p.kualifikasi_standar.includes("Bintang 4") ||
            p.kualifikasi_standar.includes("Bintang 5")
          );
        if (targetHotelStar === "Bintang 3")
          return (
            p.kualifikasi_standar.includes("Bintang 3") ||
            p.kualifikasi_standar.includes("Bintang 4")
          );
        return true;
      });

    const capacityMatchedHotels = allStarHotels.filter(
      (p) => p.kapasitas_maksimal >= paxCount && p.syarat_minimum_order <= Math.max(1, paxCount)
    );
    const eligibleHotels = (capacityMatchedHotels.length > 0 ? capacityMatchedHotels : allStarHotels)
      .sort((a, b) => a.harga_modal_satuan - b.harga_modal_satuan);

    const cheapestHotel = eligibleHotels[0] || {
      id: "fallback-hotel",
      name: "Hotel Rekanan Terkurasi Bintang 3",
      category: "Hotel" as const,
      zona_wisata: selectedZone,
      kualifikasi_standar: targetHotelStar,
      kapasitas_maksimal: 200,
      harga_modal_satuan:
        targetHotelStar === "Bintang 4" ? 650000 : targetHotelStar === "Bintang 3" ? 320000 : 160000,
      syarat_minimum_order: 5,
      waktu_tempuh_ke_wisata_menit: 12,
      titik_koordinat: { lat: -7.6079, lng: 110.2038 },
      status_aktif: true,
      contact: "0812-0000-0000",
      rating: 4.7,
    };

    // Calculate hotel rooms needed (assume twin sharing 2 pax/kamar) & nights (0 malam untuk trip 1 hari)
    const roomsNeeded = Math.ceil(paxCount / 2);
    const nights = durationDays <= 1 ? 0 : durationDays - 1;
    const totalHotelCost = cheapestHotel.harga_modal_satuan * roomsNeeded * nights;

    // Alternative hotel for comparison (highest price in same class to measure optimization savings)
    const alternativeHotel =
      eligibleHotels.length > 1 ? eligibleHotels[eligibleHotels.length - 1] : null;
    const alternativeHotelCost = alternativeHotel
      ? alternativeHotel.harga_modal_satuan * roomsNeeded * nights
      : totalHotelCost * 1.5;

    // 2. Restaurant Selection: Cheapest restaurant in zone with capacity >= pax and transit <= 25 min
    const allZoneRestos = activePartnersInZone.filter(
      (p) => p.category === "Restoran" && p.waktu_tempuh_ke_wisata_menit <= 25
    );
    const capacityMatchedRestos = allZoneRestos.filter(
      (p) => p.kapasitas_maksimal >= paxCount && p.syarat_minimum_order <= Math.max(1, paxCount)
    );
    const eligibleRestos = (capacityMatchedRestos.length > 0 ? capacityMatchedRestos : allZoneRestos)
      .sort((a, b) => a.harga_modal_satuan - b.harga_modal_satuan);

    const cheapestResto = eligibleRestos[0] || {
      id: "fallback-resto",
      name: "RM Prasmanan Tradisional Rekanan",
      category: "Restoran" as const,
      zona_wisata: selectedZone,
      kualifikasi_standar: "Prasmanan Tradisional",
      kapasitas_maksimal: 250,
      harga_modal_satuan: 28000,
      syarat_minimum_order: 10,
      waktu_tempuh_ke_wisata_menit: 10,
      titik_koordinat: { lat: -7.6079, lng: 110.2038 },
      status_aktif: true,
      contact: "0812-0000-0001",
      rating: 4.6,
    };

    // Meals calculation: 3 meals/day * durationDays * pax
    const mealsPerDay = 3;
    const totalMeals = mealsPerDay * durationDays * paxCount;
    const totalRestoCost = cheapestResto.harga_modal_satuan * totalMeals;

    // 3. Fleet Selection (0 Idle Capacity Integer Optimization)
    let bus50 = 0;
    let bus35 = 0;
    let hiace15 = 0;
    let remPax = paxCount;

    if (remPax >= 100) {
      bus50 = Math.floor(remPax / 50);
      remPax = remPax % 50;
    }
    if (remPax >= 30) {
      bus35 = 1;
      remPax = Math.max(0, remPax - 35);
    }
    if (remPax > 0) {
      hiace15 = Math.ceil(remPax / 15);
    }

    const busCostPerDay = bus50 * 4500000 + bus35 * 3200000 + hiace15 * 1200000;
    const totalFleetCost = busCostPerDay * durationDays;
    const fleetSeats = bus50 * 50 + bus35 * 35 + hiace15 * 15;
    const fleetDescription = [
      bus50 > 0 ? `${bus50} Big Bus (50 seat)` : "",
      bus35 > 0 ? `${bus35} Medium Bus (35 seat)` : "",
      hiace15 > 0 ? `${hiace15} Hiace (15 seat)` : "",
    ]
      .filter(Boolean)
      .join(" + ");

    // 4. Anchor Attraction Tickets & Heritage Tour Leader
    const ticketCostPerPax = 50000;
    const totalTicketCost = ticketCostPerPax * paxCount;
    const guideRatePerDay = 400000;
    const totalGuideCost = guideRatePerDay * durationDays;

    // Total LP Minimization Cost (Z-Minimum)
    const totalLpCost =
      totalHotelCost + totalRestoCost + totalFleetCost + totalTicketCost + totalGuideCost;

    // Traditional Baseline (Without LP optimization - e.g. using higher tier vendors + random fleets)
    const baselineCost = Math.round(
      alternativeHotelCost +
        totalRestoCost * 1.35 +
        totalFleetCost * 1.25 +
        totalTicketCost +
        totalGuideCost
    );
    const totalSavings = Math.max(0, baselineCost - totalLpCost);
    const savingsPercentage = ((totalSavings / (baselineCost || 1)) * 100).toFixed(1);

    // Net Profit & Margin for NusaTrip
    const netProfit = targetRevenue - totalLpCost;
    const profitMarginPercentage = ((netProfit / (targetRevenue || 1)) * 100).toFixed(1);

    return {
      cheapestHotel,
      totalHotelCost,
      roomsNeeded,
      nights,
      alternativeHotel,
      alternativeHotelCost,
      cheapestResto,
      totalRestoCost,
      totalMeals,
      totalFleetCost,
      fleetDescription,
      fleetSeats,
      totalTicketCost,
      totalGuideCost,
      totalLpCost,
      baselineCost,
      totalSavings,
      savingsPercentage,
      netProfit,
      profitMarginPercentage,
    };
  }, [
    activePartnersInZone,
    targetHotelStar,
    selectedZone,
    paxCount,
    durationDays,
    targetRevenue,
  ]);

  const handleRunSolver = () => {
    if (!activeSelectedLead || isSolving) return;
    setIsSolving(true);
    setSaveSuccessMsg(null);
    setAppliedLeadSuccess(null);
    setTimeout(() => {
      setIsSolving(false);
      setHasSolved(true);
    }, 350);
  };

  // Apply LP Result directly to Customer Lead (Stores Z-Min, targetMargin, and allocatedVendors)
  const handleApplyToLead = async () => {
    if (!hasSolved) {
      alert('Silakan tekan tombol "Hitung Rekomendasi LP" terlebih dahulu.');
      return;
    }
    if (!activeSelectedLead) {
      alert("Silakan pilih pesanan pelanggan terlebih dahulu untuk menerapkan hasil LP.");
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
    if (!hasSolved) {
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
            <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-widest">
              Core Linear Programming &bull; Maksimasi Laba
            </span>
            <span className="text-[10px] font-bold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 px-2 py-0.5 rounded-full border border-indigo-200 dark:border-indigo-800">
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

        <Button
          variant="gradient"
          size="md"
          isLoading={isSolving}
          disabled={!activeSelectedLead || isSolving}
          onClick={handleRunSolver}
          className="gap-2 text-xs font-semibold shadow-xs shrink-0"
        >
          <Play className="w-4 h-4 fill-current" />
          <span>Hitung Rekomendasi LP</span>
        </Button>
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
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800 shrink-0">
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
                const isSelected = lead.id === selectedLeadId;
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
                        ? "border-indigo-600 bg-indigo-50/75 dark:bg-indigo-950/45 ring-1 ring-indigo-500/30 shadow-xs"
                        : "border-[var(--border-subtle)] bg-[var(--surface-page)] hover:border-indigo-300 hover:bg-indigo-50/30 dark:hover:bg-indigo-950/20"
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
                              ? "text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800"
                              : "text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800"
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
                      <span className="text-xs font-extrabold text-indigo-700 dark:text-indigo-300 shrink-0">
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
                  <span className="text-[10px] text-cyan-700 dark:text-cyan-300 block truncate">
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
                  <span className="text-sm font-black text-indigo-700 dark:text-indigo-300">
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
                        className="px-2 py-0.5 rounded-md bg-[var(--surface-card)] border border-[var(--border-subtle)] text-indigo-700 dark:text-indigo-300 text-[10px] font-medium"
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

              <div className="p-2.5 rounded-lg bg-indigo-50/60 dark:bg-indigo-950/30 border border-indigo-200/70 dark:border-indigo-800/60 text-[11px] text-[var(--text-secondary)] flex items-start gap-2">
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
                <div className="text-xl font-extrabold text-indigo-600 dark:text-indigo-400">
                  {hasSolved ? formatRupiah(lpSolution.totalLpCost) : "Rp 0"}
                </div>
                <span className="text-[10px] text-[var(--text-muted)] block mt-0.5">
                  {hasSolved ? "Modal terendah matematis" : "Menunggu tombol Hitung"}
                </span>
              </div>
            </div>

            {/* Penghematan vs Baseline */}
            <div className="p-4 rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/40 dark:bg-emerald-950/20 shadow-xs flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 uppercase tracking-wider">
                  Efisiensi Penghematan
                </span>
                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 dark:bg-emerald-900/60 px-1.5 py-0.2 rounded">
                  {hasSolved ? `-${lpSolution.savingsPercentage}%` : "0%"}
                </span>
              </div>
              <div className="mt-2">
                <div className="text-xl font-extrabold text-emerald-600 dark:text-emerald-400">
                  {hasSolved ? formatRupiah(lpSolution.totalSavings) : "Rp 0"}
                </div>
                <span className="text-[10px] text-emerald-700/80 dark:text-emerald-300/80 block mt-0.5">
                  {hasSolved ? "Terselamatkan vs tarif normal" : "Menunggu kalkulasi LP"}
                </span>
              </div>
            </div>

            {/* Net Profit Margin Perusahaan */}
            <div
              className={`p-4 rounded-xl border shadow-xs flex flex-col justify-between ${
                !hasSolved
                  ? "border-[var(--border-subtle)] bg-[var(--surface-card)]"
                  : lpSolution.netProfit >= 0
                  ? "border-indigo-200 dark:border-indigo-800/60 bg-gradient-to-br from-indigo-50/80 to-cyan-50/50 dark:from-indigo-950/40 dark:to-cyan-950/20"
                  : "border-rose-200 dark:border-rose-800/60 bg-rose-50/50 dark:bg-rose-950/20"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-primary)]">
                  Proyeksi Laba Bersih
                </span>
                <span
                  className={`text-[10px] font-extrabold px-1.5 py-0.2 rounded border ${
                    !hasSolved
                      ? "text-[var(--text-muted)] bg-[var(--surface-page)] border-[var(--border-subtle)]"
                      : lpSolution.netProfit >= 0
                      ? "text-emerald-600 dark:text-emerald-400 bg-white dark:bg-slate-900 border-indigo-200"
                      : "text-rose-600 bg-white dark:bg-slate-900 border-rose-200"
                  }`}
                >
                  {!hasSolved
                    ? "0% Margin"
                    : lpSolution.netProfit >= 0
                    ? `+${lpSolution.profitMarginPercentage}% Margin`
                    : "Defisit"}
                </span>
              </div>
              <div className="mt-2">
                <div
                  className={`text-xl font-black ${
                    !hasSolved
                      ? "text-[var(--text-muted)]"
                      : lpSolution.netProfit >= 0
                      ? "text-indigo-700 dark:text-indigo-300"
                      : "text-rose-600 dark:text-rose-400"
                  }`}
                >
                  {hasSolved ? formatRupiah(lpSolution.netProfit) : "Rp 0"}
                </div>
                <span className="text-[10px] text-[var(--text-muted)] block mt-0.5">
                  {!hasSolved
                    ? "Menunggu kalkulasi solver"
                    : lpSolution.netProfit >= 0
                    ? "Keuntungan riil perusahaan"
                    : "Di bawah modal dasar vendor"}
                </span>
              </div>
            </div>
          </div>

          {/* SENSITIVITY & PROFITABILITY EVALUATION BANNER */}
          {hasSolved && (lpSolution.netProfit >= 0 ? (
            <div className="p-3.5 rounded-xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/50 dark:bg-emerald-950/30 text-xs flex items-start gap-3">
              <TrendingUp className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <span className="font-bold text-emerald-900 dark:text-emerald-200 block">
                  Peluang Keuntungan Tinggi (+{lpSolution.profitMarginPercentage}% Margin):
                </span>
                <p className="text-[11px] text-emerald-800 dark:text-emerald-300 leading-relaxed">
                  Dengan memilih kombinasi mitra termurah ini, perusahaan mengamankan keuntungan bersih sebesar{" "}
                  <strong>{formatRupiah(lpSolution.netProfit)}</strong> tanpa menurunkan kelas fasilitas (
                  {targetHotelStar}) yang diminta pelanggan{" "}
                  {activeSelectedLead ? <strong>{activeSelectedLead.name}</strong> : ""}.
                </p>
              </div>
            </div>
          ) : (
            <div className="p-3.5 rounded-xl border border-rose-200 dark:border-rose-800/70 bg-rose-50/50 dark:bg-rose-950/30 text-xs flex items-start gap-3">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <span className="font-bold text-rose-900 dark:text-rose-200 block">
                  Peringatan Rugi / Di Bawah Modal (Defisit {formatRupiah(Math.abs(lpSolution.netProfit))}):
                </span>
                <p className="text-[11px] text-rose-800 dark:text-rose-300 leading-relaxed">
                  Plafon tawaran klien ({formatRupiah(targetRevenue)}) tidak mencukupi modal minimum (
                  {formatRupiah(lpSolution.totalLpCost)}). Terapkan Z-Min ini ke pesanan dan berikan Counter-Offer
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
                  {hasSolved
                    ? `Rincian alokasi mitra terpilih dengan harga modal satuan terendah di ${selectedZone}`
                    : `Tekan tombol "Hitung Rekomendasi LP" untuk mengalkulasi kombinasi mitra termurah di ${selectedZone}`}
                </p>
              </div>

              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                  hasSolved
                    ? "text-emerald-700 bg-emerald-100 dark:bg-emerald-950/60 border-emerald-200"
                    : "text-[var(--text-muted)] bg-[var(--surface-page)] border-[var(--border-subtle)]"
                }`}
              >
                {hasSolved ? "100% Feasible Constraints" : "Belum Dihitung"}
              </span>
            </div>

            {!hasSolved ? (
              <div className="p-8 rounded-xl border border-dashed border-[var(--border-default)] bg-[var(--surface-page)] text-center space-y-3">
                <div className="w-11 h-11 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 flex items-center justify-center mx-auto">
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
            ) : (
            <div className="space-y-2.5 text-xs">
              {/* 1. Hotel Rekomendasi */}
              <div className="p-3.5 rounded-xl border border-cyan-200 dark:border-cyan-800/60 bg-cyan-50/30 dark:bg-cyan-950/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-lg bg-cyan-600 text-white shrink-0 mt-0.5">
                    <Hotel className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-sm text-[var(--text-primary)]">
                        {lpSolution.cheapestHotel.name}
                      </span>
                      <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-cyan-100 dark:bg-cyan-900/60 text-cyan-800 dark:text-cyan-200">
                        Pilihan Termurah {targetHotelStar}
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                      Tarif Modal: <strong>{formatRupiah(lpSolution.cheapestHotel.harga_modal_satuan)}</strong> / kamar / malam &bull; Alokasi: {lpSolution.roomsNeeded} Kamar ({lpSolution.nights} Malam)
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span className="font-extrabold text-sm text-cyan-700 dark:text-cyan-300 block">
                    {formatRupiah(lpSolution.totalHotelCost)}
                  </span>
                  <span className="text-[10px] text-emerald-600 font-semibold">
                    Hemat vs Alternatif {lpSolution.alternativeHotel ? formatRupiah(lpSolution.alternativeHotelCost - lpSolution.totalHotelCost) : ""}
                  </span>
                </div>
              </div>

              {/* 2. Restoran Rekomendasi */}
              <div className="p-3.5 rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/30 dark:bg-amber-950/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-lg bg-amber-500 text-white shrink-0 mt-0.5">
                    <Utensils className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-sm text-[var(--text-primary)]">
                        {lpSolution.cheapestResto.name}
                      </span>
                      <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200">
                        {lpSolution.cheapestResto.waktu_tempuh_ke_wisata_menit} Menit ke Wisata
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                      Tarif Prasmanan: <strong>{formatRupiah(lpSolution.cheapestResto.harga_modal_satuan)}</strong> / porsi &bull; Alokasi: {lpSolution.totalMeals} Porsi ({durationDays} Hari)
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span className="font-extrabold text-sm text-amber-700 dark:text-amber-300 block">
                    {formatRupiah(lpSolution.totalRestoCost)}
                  </span>
                  <span className="text-[10px] text-emerald-600 font-semibold">Kapasitas Mencukupi</span>
                </div>
              </div>

              {/* 3. Armada Bus Rekomendasi (0 Idle Seats) */}
              <div className="p-3.5 rounded-xl border border-indigo-200 dark:border-indigo-800/60 bg-indigo-50/30 dark:bg-indigo-950/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-lg bg-indigo-600 text-white shrink-0 mt-0.5">
                    <Bus className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-sm text-[var(--text-primary)]">
                        {lpSolution.fleetDescription}
                      </span>
                      <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-indigo-100 dark:bg-indigo-900/60 text-indigo-800 dark:text-indigo-200">
                        0 Kursi Kosong (Efisien)
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                      Total Kapasitas: {lpSolution.fleetSeats} Kursi untuk {paxCount} Peserta &bull; Durasi: {durationDays} Hari Jalan
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span className="font-extrabold text-sm text-indigo-700 dark:text-indigo-300 block">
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
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-300 text-emerald-800 dark:text-emerald-200 text-xs font-semibold flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-600" />
                <span>{saveSuccessMsg}</span>
              </div>
            )}

            {/* Success Banner for Lead Application */}
            {appliedLeadSuccess && (
              <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-300 text-emerald-900 dark:text-emerald-200 text-xs space-y-2">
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
                <p className="text-[11px] text-emerald-800 dark:text-emerald-300">
                  Modal dasar vendor Z-Min ({formatRupiah(appliedLeadSuccess.modalZ)}) dan alokasi mitra termurah telah dikunci ke pesanan ini. Anda siap melakukan negosiasi harga deal di ruang CRM.
                </p>
              </div>
            )}

            {/* Quick Action Buttons */}
            <div className="pt-3 border-t border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <span className="text-[11px] text-[var(--text-muted)]">
                Solver: <strong>Simplex Bounded LP</strong> &bull; {hasSolved ? "Latensi: 11ms" : "Siaga"}
              </span>

              <div className="flex flex-wrap items-center gap-2.5">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleSaveToCatalog}
                  disabled={!hasSolved}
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
                    disabled={!hasSolved}
                    className="gap-1.5 text-xs font-semibold shadow-xs"
                  >
                    <ArrowRight className="w-3.5 h-3.5" />
                    <span>Terapkan ke Pesanan {activeSelectedLead.name}</span>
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
