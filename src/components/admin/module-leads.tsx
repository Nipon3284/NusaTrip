"use client";

import React, { useState, useEffect } from "react";
import {
  Inbox,
  UserCheck,
  Calendar,
  MapPin,
  Clock,
  ArrowRight,
  Phone,
  MessageSquare,
  Building2,
  CheckCircle2,
  AlertTriangle,
  SlidersHorizontal,
  Cpu,
  ShieldAlert,
  ShieldCheck,
  Send,
  FileText,
  DollarSign,
  ChevronRight,
  TrendingUp,
  Download,
  Radio,
  Copy,
  FileCheck2,
  Plus,
  Trash2,
  Check,
  Mail,
  Users,
  RotateCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { CustomSelect } from "@/components/ui/select";
import {
  useCustomerLeads,
  usePartners,
  updateLeadStatus,
  updateLeadDetails,
  addCustomerLead,
  purgeSimulatedLeads,
  saveCustomerLeads,
  sendNegotiationMessage,
  type CustomerLeadItem,
  type LeadStatus,
} from "@/lib/data/tour-store";
import { openPrintableOfficialDocument } from "@/lib/documents/print-document";
import {
  NUSATRIP_CASE_PARAMS,
  buildCasePriceSummary,
  computeCaseLeadSolution,
  CASE_ZONE,
} from "@/lib/lp/nusatrip-case-bridge";
import type { AdminTab } from "./admin-sidebar";

const MANUAL_DEST_OPTIONS = [
  { value: "Jakarta & Bandung", label: "Jakarta & Bandung (Study Tour — Studi Kasus LP)" },
  { value: "Yogyakarta", label: "Yogyakarta (Borobudur, Prambanan, Malioboro)" },
  { value: "Bali", label: "Bali (Kuta, Ubud, Pantai Melasti)" },
  { value: "Lombok", label: "Lombok (Mandalika, Gili Trawangan)" },
  { value: "Bromo - Malang", label: "Bromo - Malang (Batu, Sunrise Bromo)" },
  { value: "Bandung", label: "Bandung (Lembang, Ciwidey)" },
  { value: "Banyuwangi", label: "Banyuwangi (Kawah Ijen, Baluran)" },
];

const MANUAL_CATEGORY_OPTIONS = [
  { value: "Company Gathering & Outing", label: "Company Gathering & Outing" },
  { value: "Study Tour & Kunjungan Edukasi", label: "Study Tour & Kunjungan Edukasi" },
  { value: "Rapat Kerja / MICE B2B", label: "Rapat Kerja / MICE B2B" },
  { value: "Family Gathering", label: "Family Gathering / Paguyuban" },
  { value: "Trip Komunitas Khusus", label: "Trip Komunitas Khusus" },
];

const MANUAL_HOTEL_OPTIONS = [
  { value: "Bintang 2", label: "Bintang 2" },
  { value: "Bintang 3", label: "Bintang 3" },
  { value: "Bintang 4", label: "Bintang 4" },
  { value: "Resort / Villa", label: "Resort / Villa" },
];

const STATUS_CONFIG: Record<
  LeadStatus,
  { label: string; badgeVariant: "danger" | "warning" | "brand" | "neutral" | "success" }
> = {
  baru: { label: "1. Baru Masuk", badgeVariant: "danger" },
  negosiasi: { label: "2. Ruang Nego", badgeVariant: "warning" },
  menunggu_dp: { label: "3. Menunggu DP", badgeVariant: "warning" },
  proses_dss: { label: "4. Proses DSS", badgeVariant: "brand" },
  final_h7: { label: "5. Siap H-7 (Final)", badgeVariant: "success" },
  selesai: { label: "6. Trip Selesai", badgeVariant: "neutral" },
};

export function ModuleLeads({
  onSelectTab,
}: {
  onSelectTab: (tab: AdminTab, leadId?: string) => void;
}) {
  const leads = useCustomerLeads();
  const partners = usePartners();
  const [activeFilter, setActiveFilter] = useState<"semua" | LeadStatus>("semua");
  const [selectedLead, setSelectedLead] = useState<CustomerLeadItem | null>(null);
  const [counterText, setCounterText] = useState("");
  const [customBidInput, setCustomBidInput] = useState<number | string>(0);
  const [isCopied, setIsCopied] = useState(false);

  // Modal input pesanan real baru
  const [isNewLeadModalOpen, setIsNewLeadModalOpen] = useState(false);
  const [isSubmittingNewLead, setIsSubmittingNewLead] = useState(false);
  const [purgeSuccessMsg, setPurgeSuccessMsg] = useState<string | null>(null);

  // Cloud sync states
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncTime, setLastSyncTime] = useState<string | null>(null);

  const fetchCloudLeads = async () => {
    setIsSyncing(true);
    try {
      const res = await fetch("/api/leads", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (data && Array.isArray(data.leads)) {
          saveCustomerLeads(data.leads, false);
          setLastSyncTime(
            new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) + " WIB"
          );
        }
      }
    } catch {
    } finally {
      setIsSyncing(false);
    }
  };

  useEffect(() => {
    fetchCloudLeads();
  }, []);

  const initialNewLeadForm = {
    name: "",
    institution: "",
    phone: "",
    userEmail: "",
    destination: "Yogyakarta",
    category: "Company Gathering & Outing",
    pax: 50,
    days: 3,
    hotel: "Bintang 3",
    budget: 35000000,
    departureDate: "",
    notes: "",
  };
  const [newLeadForm, setNewLeadForm] = useState(initialNewLeadForm);
  const isCaseDestinationForm = newLeadForm.destination === "Jakarta & Bandung";
  const casePreview = isCaseDestinationForm
    ? computeCaseLeadSolution(
        {
          id: "preview",
          name: newLeadForm.name,
          phone: newLeadForm.phone,
          destination: "Jakarta & Bandung",
          category: newLeadForm.category,
          pax: Number(newLeadForm.pax) || 0,
          days: Number(newLeadForm.days) || 3,
          hotel: newLeadForm.hotel,
          budget: Number(newLeadForm.budget) || 0,
          createdAt: "",
          status: "baru",
        },
        []
      )
    : null;

  const handlePurgeSimulated = () => {
    purgeSimulatedLeads();
    setPurgeSuccessMsg("Seluruh data simulasi berhasil dibersihkan! Status sistem kini 100% data operasional real.");
    setTimeout(() => setPurgeSuccessMsg(null), 4000);
  };

  const handleCreateRealLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLeadForm.name.trim() || !newLeadForm.phone.trim()) {
      alert("Nama pemesan/PIC dan nomor WhatsApp wajib diisi.");
      return;
    }

    setIsSubmittingNewLead(true);
    try {
      const isCaseDest = newLeadForm.destination === "Jakarta & Bandung";
      const paxInput = Number(newLeadForm.pax) || 20;
      const budgetInput = Number(newLeadForm.budget) || 20000000;
      const caseSol = isCaseDest
        ? computeCaseLeadSolution(
            {
              id: "preview",
              name: newLeadForm.name,
              phone: newLeadForm.phone,
              destination: newLeadForm.destination,
              category: newLeadForm.category,
              pax: paxInput,
              days: Number(newLeadForm.days) || 3,
              hotel: newLeadForm.hotel,
              budget: budgetInput,
              createdAt: "",
              status: "baru",
            },
            []
          )
        : null;
      const caseFeasible = caseSol?.result.status === "LAYAK" ? caseSol.result : null;

      await addCustomerLead({
        name: newLeadForm.name.trim(),
        institution: newLeadForm.institution.trim() || undefined,
        phone: newLeadForm.phone.trim(),
        userEmail: newLeadForm.userEmail.trim() || undefined,
        destination: newLeadForm.destination,
        category: newLeadForm.category,
        pax: paxInput,
        days: Number(newLeadForm.days) || 2,
        hotel: newLeadForm.hotel,
        budget: budgetInput,
        customerBid: budgetInput,
        ...(caseFeasible
          ? {
              bottomLineCost: caseFeasible.total_modal,
              hargaPenawaran: caseFeasible.harga_penawaran,
              hargaBatasBawah: caseFeasible.harga_batas_bawah,
              targetMargin: caseFeasible.harga_penawaran - caseFeasible.total_modal,
            }
          : {}),
        departureDate: newLeadForm.departureDate || undefined,
        notes:
          newLeadForm.notes.trim() ||
          (isCaseDest
            ? `Studi kasus LP NusaTrip: ${paxInput} peserta, ${CASE_ZONE}.`
            : "Input manual order real oleh admin operasional."),
        orderTrack: "kustom_b2b",
        commandCenterPhase: "masa_tunggu",
        status: "baru",
      });

      setIsNewLeadModalOpen(false);
      setNewLeadForm(initialNewLeadForm);
      setPurgeSuccessMsg("Pesanan real baru berhasil disimpan ke sistem CRM!");
      setTimeout(() => setPurgeSuccessMsg(null), 4000);
    } catch {
      alert("Gagal menambahkan pesanan real. Silakan periksa kembali.");
    } finally {
      setIsSubmittingNewLead(false);
    }
  };

  const filteredLeads = leads.filter((lead) => {
    if (activeFilter === "semua") return true;
    return lead.status === activeFilter;
  });

  const formatRupiah = (val?: number) => {
    if (!val) return "Rp 0";
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    }).format(val);
  };

  const openLeadDetail = (lead: CustomerLeadItem) => {
    setSelectedLead(lead);
    setCustomBidInput(lead.customerBid || lead.budget || 0);
    setCounterText(
      lead.counterOffer ||
        `Halo ${lead.name}, kami telah mengalkulasi kebutuhan ${lead.pax} Pax ke ${lead.destination}. Kami tawarkan penyesuaian optimal di ${formatRupiah(
          Math.round((lead.bottomLineCost || 40000000) * 1.18)
        )} dengan jaminan bus eksekutif dan hotel berfasilitas prima.`
    );
  };

  // WhatsApp generator
  const getWhatsAppNegotiationUrl = (lead: CustomerLeadItem, messageText?: string) => {
    const cleanPhone = lead.phone.replace(/\D/g, "").replace(/^0/, "62");
    const text =
      messageText ||
      `Halo ${lead.name} (${lead.institution || "Rombongan"}), perihal rencana wisata ${lead.pax} Pax ke ${lead.destination}, penawaran kami telah kami evaluasi di sistem DSS NusaTrip. Mari diskusikan harga deal terbaik!`;
    return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(text)}`;
  };

  // Penetapan harga studi kasus LP: batas bawah Z x 1,15 (tawaran di bawah ini ditolak).
  const getCasePrice = (lead: CustomerLeadItem) => {
    const z = lead.totalModalLP || lead.bottomLineCost || 0;
    if (z <= 0) return null;
    return {
      z,
      penawaran: lead.hargaPenawaran || buildCasePriceSummary(z).penawaran,
      batasBawah: lead.hargaBatasBawah || buildCasePriceSummary(z).batasBawah,
    };
  };

  // Shadow Price Calculations
  const calcZMin = (lead: CustomerLeadItem) => {
    if (lead.destination === "Jakarta & Bandung") {
      const z = lead.totalModalLP || lead.bottomLineCost;
      if (z && z > 0) return z;
      const sol = computeCaseLeadSolution(lead, partners);
      if (sol?.result.status === "LAYAK") return sol.result.total_modal;
    }
    return lead.bottomLineCost || Math.round((lead.pax || 20) * (lead.days || 2) * 350000 + 11000000);
  };

  const calcMarginStatus = (lead: CustomerLeadItem, bid: number) => {
    const isCaseDest = lead.destination === "Jakarta & Bandung";
    const caseSol =
      isCaseDest && !lead.allocatedVendors?.caseMode
        ? computeCaseLeadSolution(lead, partners)
        : null;
    const casePrice = getCasePrice(lead);
    const zMin =
      lead.totalModalLP ||
      lead.bottomLineCost ||
      (caseSol?.result.status === "LAYAK" ? caseSol.result.total_modal : 0) ||
      Math.round((lead.pax || 20) * (lead.days || 2) * 350000 + 11000000);
    const floor =
      isCaseDest
        ? casePrice?.batasBawah ??
          (caseSol?.result.status === "LAYAK"
            ? caseSol.result.harga_batas_bawah
            : Math.round(zMin * 1.15))
        : zMin;
    const targetMinMargin = lead.targetMargin || Math.round(zMin * 0.18);
    const profit = bid - zMin;

    // Aturan bisnis Bagian 8: tawaran di bawah harga_batas_bawah tidak boleh disetujui.
    if (isCaseDest && bid < floor) {
      return {
        level: "danger" as const,
        label: `MERAH: Tawaran di bawah harga batas bawah (${formatRupiah(floor)}) — tidak boleh disetujui!`,
        margin: profit,
        percent: ((profit / (zMin || 1)) * 100).toFixed(1),
        canApprove: false,
      };
    }

    if (bid <= zMin) {
      return {
        level: "danger",
        label: "MERAH BERKEDIP: Peringatan Rugi / Di Bawah Modal Dasar!",
        margin: profit,
        percent: ((profit / zMin) * 100).toFixed(1),
        canApprove: false,
      };
    }
    if (profit < targetMinMargin) {
      return {
        level: "warning",
        label: "KUNING: Margin Tipis (Perlu Nego Tambahan)",
        margin: profit,
        percent: ((profit / zMin) * 100).toFixed(1),
        canApprove: true,
      };
    }
    return {
      level: "safe",
      label: "HIJAU: Margin Aman - Siap Disetujui!",
      margin: profit,
      percent: ((profit / zMin) * 100).toFixed(1),
      canApprove: true,
    };
  };

  const handleSendAutoCounter = async () => {
    if (!selectedLead) return;
    const zMin = calcZMin(selectedLead);
    const isCaseDest = selectedLead.destination === "Jakarta & Bandung";
    const casePrice = getCasePrice(selectedLead);
    const caseSol =
      isCaseDest && !selectedLead.allocatedVendors?.caseMode
        ? computeCaseLeadSolution(selectedLead, partners)
        : null;
    const suggestedPrice = isCaseDest
      ? casePrice?.penawaran ??
        (caseSol?.result.status === "LAYAK"
          ? caseSol.result.harga_penawaran
          : Math.round(zMin * 1.25))
      : Math.round(zMin * 1.2);
    const floorPrice = isCaseDest
      ? casePrice?.batasBawah ??
        (caseSol?.result.status === "LAYAK"
          ? caseSol.result.harga_batas_bawah
          : Math.round(zMin * 1.15))
      : Math.round(zMin * 1.15);
    const offerMessage = isCaseDest
      ? `Rekomendasi Auto Counter DSS: Pagu tawar ${formatRupiah(
          selectedLead.customerBid
        )} di bawah batas bawah ${formatRupiah(floorPrice)}. Harga penawaran yang diajukan ${formatRupiah(
          suggestedPrice
        )} (Z × 1,25); batas bawah yang tidak boleh dilanggar ${formatRupiah(floorPrice)} (Z × 1,15).`
      : `Rekomendasi Auto Counter DSS: Pagu tawar ${formatRupiah(
          selectedLead.customerBid
        )} disesuaikan menjadi ${formatRupiah(suggestedPrice)} (+18% margin bersih aman), atau alternatif downgrade ke Hotel Bintang 2 di zona sama.`;

    await updateLeadDetails(selectedLead.id, {
      status: "negosiasi",
      counterOffer: offerMessage,
    });

    setSelectedLead({
      ...selectedLead,
      status: "negosiasi",
      counterOffer: offerMessage,
    });
    setCounterText(offerMessage);
  };

  const handleApproveDealAndIssueDP = async () => {
    if (!selectedLead) return;
    const bid = Number(customBidInput) || selectedLead.customerBid || 0;
    const isCaseDest = selectedLead.destination === "Jakarta & Bandung";
    if (isCaseDest && !calcMarginStatus(selectedLead, bid).canApprove) {
      alert(
        "Tawaran berada di bawah harga batas bawah (Z x 1,15). Tawaran ini tidak boleh disetujui; ajukan counter-offer terlebih dahulu."
      );
      return;
    }
    const dp = Math.round(bid * 0.4); // 40% Down Payment

    await updateLeadDetails(selectedLead.id, {
      status: "menunggu_dp",
      customerBid: bid,
      dpAmount: dp,
      isDealApproved: true,
    });

    setSelectedLead({
      ...selectedLead,
      status: "menunggu_dp",
      customerBid: bid,
      dpAmount: dp,
      isDealApproved: true,
    });
  };

  const buildAutoCrewForLead = (lead: CustomerLeadItem) => {
    const dest = (lead.destination || "").toLowerCase();
    const pickCrew = (
      category: "Tour Leader" | "Tim Dokumentasi" | "Tim Medis" | "Tim Pengawas"
    ) => {
      const candidates = partners.filter((p) => p.status_aktif && p.category === category);
      return (
        candidates.find((p) => p.zona_wisata.toLowerCase().includes(dest)) ||
        candidates.find((p) => p.zona_wisata.includes("Jawa Tengah")) ||
        candidates[0]
      );
    };
    const tl = pickCrew("Tour Leader");
    const doc = pickCrew("Tim Dokumentasi");
    const med = pickCrew("Tim Medis");
    const sup = pickCrew("Tim Pengawas");
    return {
      tourLeader: {
        name: tl?.name || "Budi Santoso, S.Par",
        license: tl?.kualifikasi_standar || "Pemandu Senior HPI",
        phone: tl?.contact || "0812-3456-7890",
        certified: tl?.status_surat_sehat ?? true,
      },
      documentation: {
        name: doc?.name || "Reza Mahendra",
        equip: doc?.kualifikasi_standar || "DJI Certified Pilot & Mirrorless 4K",
        certified: doc?.status_surat_sehat ?? true,
      },
      medic: {
        name: med?.name || "Ns. Maya Indah, S.Kep",
        cert: med?.kualifikasi_standar || "Perawat STR Aktif & P3K Par",
        certified: med?.status_surat_sehat ?? true,
      },
      supervisor: {
        name: sup?.name || "Aris Munandar",
        phone: sup?.contact || "0813-9988-7766",
        certified: sup?.status_surat_sehat ?? true,
      },
    };
  };

  const handleDirectTransition = async (id: string, newStatus: LeadStatus) => {
    if (newStatus === "final_h7" && selectedLead && selectedLead.id === id && !selectedLead.assignedCrew) {
      const autoCrew = buildAutoCrewForLead(selectedLead);
      await updateLeadDetails(id, { status: newStatus, assignedCrew: autoCrew });
      setSelectedLead({ ...selectedLead, status: newStatus, assignedCrew: autoCrew });
      return;
    }
    await updateLeadStatus(id, newStatus);
    if (selectedLead && selectedLead.id === id) {
      setSelectedLead({ ...selectedLead, status: newStatus });
    }
  };

  return (
    <div className="space-y-6">
      {/* Purge Notification */}
      {purgeSuccessMsg && (
        <div className="p-3.5 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-800 text-xs flex items-center justify-between">
          <span className="font-semibold flex items-center gap-2">
            <Check className="w-4 h-4 text-emerald-600" />
            {purgeSuccessMsg}
          </span>
          <button
            type="button"
            onClick={() => setPurgeSuccessMsg(null)}
            className="text-[11px] font-bold underline hover:text-emerald-900"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Header Banner */}
      <div className="p-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-bold text-indigo-600 uppercase tracking-widest flex items-center gap-1.5">
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>CRM Pipeline & Ruang Negosiasi DSS</span>
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Mode Data Real (Bukan Simulasi)
            </span>
          </div>
          <h2 className="text-xl font-bold text-[var(--text-primary)] mt-1">
            Manajemen Leads & Pengendali Shadow Price
          </h2>
          <p className="text-xs text-[var(--text-secondary)] mt-1 max-w-xl">
            Sistem memantau batas bawah harga modal riil (Z-Minimum) secara rahasia untuk mencegah deal di bawah biaya operasional.
          </p>
        </div>

        {/* Action Buttons: Input Real Order, Cloud Sync & Purge */}
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            size="sm"
            variant="outline"
            onClick={fetchCloudLeads}
            disabled={isSyncing}
            className="text-xs gap-1.5 border-[var(--border-subtle)] hover:bg-[var(--surface-hover)] text-[var(--text-secondary)]"
            title="Ambil data real terbaru dari server database cloud"
          >
            <RotateCw className={`w-3.5 h-3.5 ${isSyncing ? "animate-spin text-indigo-600" : ""}`} />
            <span>{isSyncing ? "Menyinkronkan..." : lastSyncTime ? `Sinkron (${lastSyncTime})` : "Sinkronkan Cloud"}</span>
          </Button>

          <Button
            size="sm"
            variant="outline"
            onClick={handlePurgeSimulated}
            className="text-xs gap-1.5 text-rose-600 border-rose-200 hover:bg-rose-50"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Bersihkan Data Simulasi</span>
          </Button>

          <Button
            size="sm"
            variant="gradient"
            onClick={() => setIsNewLeadModalOpen(true)}
            className="text-xs gap-1.5 font-bold shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>+ Input Pesanan Real Baru</span>
          </Button>
        </div>
      </div>

      {/* Filter Pills */}
      <div className="flex items-center gap-1.5 flex-wrap">
        {(["semua", "baru", "negosiasi", "menunggu_dp", "proses_dss", "final_h7", "selesai"] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setActiveFilter(st)}
            className={`px-3 py-1.5 rounded-xl text-xs font-medium capitalize transition-all ${
              activeFilter === st
                ? "bg-indigo-600 text-white shadow-xs font-bold"
                : "bg-[var(--surface-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            {st === "semua" ? `Semua (${leads.length})` : `${STATUS_CONFIG[st]?.label || st} (${leads.filter((l) => l.status === st).length})`}
          </button>
        ))}
      </div>

      {/* Leads List */}
      <div className="space-y-4">
        {filteredLeads.map((lead) => {
          const zMin = calcZMin(lead);
          const currentBid = lead.customerBid || lead.budget || 0;
          const statusEval = calcMarginStatus(lead, currentBid);

          return (
            <div
              key={lead.id}
              className="p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] hover:shadow-md transition-all"
            >
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-2 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-mono font-bold text-indigo-600 bg-indigo-50 px-2.5 py-0.5 rounded-md">
                      {lead.id}
                    </span>
                    <h3 className="text-base font-bold text-[var(--text-primary)]">{lead.name}</h3>
                    {lead.institution && (
                      <span className="text-xs text-[var(--text-secondary)] flex items-center gap-1 font-medium bg-[var(--surface-subtle)] px-2 py-0.5 rounded">
                        <Building2 className="w-3 h-3 text-indigo-500" />
                        {lead.institution}
                      </span>
                    )}
                    <Badge variant={STATUS_CONFIG[lead.status]?.badgeVariant || "neutral"}>
                      {STATUS_CONFIG[lead.status]?.label || lead.status}
                    </Badge>
                    <span className="text-[11px] text-[var(--text-secondary)] flex items-center gap-1 ml-auto">
                      <Clock className="w-3 h-3 text-indigo-500" />
                      {lead.createdAt}
                    </span>
                  </div>

                  {/* Summary Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs pt-1">
                    <div>
                      <span className="text-[var(--text-secondary)] block text-[11px]">Destinasi & Hari:</span>
                      <span className="font-semibold text-[var(--text-primary)]">
                        {lead.destination} ({lead.days} Hari)
                      </span>
                    </div>
                    <div>
                      <span className="text-[var(--text-secondary)] block text-[11px]">Rombongan Pax:</span>
                      <span className="font-semibold text-[var(--text-primary)]">{lead.pax} Orang</span>
                    </div>
                    <div>
                      <span className="text-[var(--text-secondary)] block text-[11px]">Tawaran Klien:</span>
                      <span className="font-bold text-indigo-700">
                        {formatRupiah(lead.customerBid || lead.budget)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[var(--text-secondary)] block text-[11px]">Modal DSS (Z-Min):</span>
                      <span className="font-bold text-[var(--text-primary)]">{formatRupiah(zMin)}</span>
                    </div>
                  </div>

                  {/* Secret Admin Margin Indicator Alert */}
                  <div className="pt-2">
                    {statusEval.level === "danger" ? (
                      <div className="p-2.5 rounded-xl border border-rose-300 bg-rose-50/90 text-rose-800 text-xs flex items-center gap-2 animate-pulse">
                        <ShieldAlert className="w-4 h-4 shrink-0 text-rose-600" />
                        <span className="font-bold">{statusEval.label}</span>
                        <span className="ml-auto font-mono text-[11px] bg-rose-200/80 px-2 py-0.5 rounded">
                          Rugi {formatRupiah(Math.abs(statusEval.margin))}
                        </span>
                      </div>
                    ) : statusEval.level === "warning" ? (
                      <div className="p-2.5 rounded-xl border border-amber-300 bg-amber-50 text-amber-800 text-xs flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
                        <span className="font-semibold">{statusEval.label}</span>
                        <span className="ml-auto font-mono text-[11px] bg-amber-200/80 px-2 py-0.5 rounded">
                          Margin +{statusEval.percent}% ({formatRupiah(statusEval.margin)})
                        </span>
                      </div>
                    ) : (
                      <div className="p-2.5 rounded-xl border border-emerald-300 bg-emerald-50 text-emerald-800 text-xs flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-600" />
                        <span className="font-semibold">{statusEval.label}</span>
                        <span className="ml-auto font-mono text-[11px] bg-emerald-200/80 px-2 py-0.5 rounded font-bold">
                          Margin Sehat +{statusEval.percent}% ({formatRupiah(statusEval.margin)})
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Right Action Column */}
                <div className="flex lg:flex-col items-center gap-2 shrink-0 pt-2 lg:pt-0">
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => openLeadDetail(lead)}
                    className="text-xs w-full justify-center gap-1.5 shadow-xs"
                  >
                    <span>Buka Ruang Nego</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </Button>

                  <a
                    href={getWhatsAppNegotiationUrl(lead)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-xl border border-emerald-300 bg-emerald-50 text-emerald-700 text-xs font-semibold hover:bg-emerald-100 transition-colors w-full"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    <span>WhatsApp Klien</span>
                  </a>

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onSelectTab("lp-optimizer", lead.id)}
                    className="text-xs w-full justify-center gap-1 text-[var(--text-secondary)]"
                  >
                    <Cpu className="w-3 h-3 text-indigo-500" />
                    <span>Impor ke DSS</span>
                  </Button>
                </div>
              </div>
            </div>
          );
        })}

        {filteredLeads.length === 0 && (
          <div className="p-12 text-center rounded-2xl border border-dashed border-[var(--border-default)] bg-[var(--surface-card)] space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto">
              <Inbox className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-[var(--text-primary)]">
                Belum Ada Pesanan Real Masuk
              </h4>
              <p className="text-xs text-[var(--text-secondary)] mt-1 max-w-md mx-auto leading-relaxed">
                Data simulasi telah dibersihkan secara permanen. Pesanan real yang diajukan pelanggan melalui Wizard Kustom B2B atau yang diinput manual oleh admin akan ditampilkan di sini.
              </p>
            </div>
            <div className="pt-2">
              <Button
                size="sm"
                variant="gradient"
                onClick={() => setIsNewLeadModalOpen(true)}
                className="gap-1.5 text-xs font-bold shadow-xs"
              >
                <Plus className="w-4 h-4" />
                <span>+ Input Pesanan Real Pertama</span>
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Modal Detail & Ruang Negosiasi Shadow Price */}
      {selectedLead && (
        <Modal
          isOpen={!!selectedLead}
          onClose={() => setSelectedLead(null)}
          title={`Ruang Negosiasi & Evaluasi DSS: ${selectedLead.id}`}
          description={`Klien: ${selectedLead.name} (${selectedLead.institution || "Personal/Keluarga"})`}
          maxWidth="2xl"
          footer={
            <div className="flex items-center justify-between w-full">
              <span className="text-xs text-[var(--text-muted)]">
                Status Saat Ini: <b className="text-[var(--text-primary)]">{STATUS_CONFIG[selectedLead.status]?.label}</b>
              </span>
              <div className="flex items-center gap-2">
                <Button variant="secondary" size="sm" onClick={() => setSelectedLead(null)}>
                  Tutup
                </Button>
                {selectedLead.status === "baru" && (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => handleDirectTransition(selectedLead.id, "negosiasi")}
                  >
                    Mulai Tahap Nego
                  </Button>
                )}
                {selectedLead.status === "menunggu_dp" && (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => handleDirectTransition(selectedLead.id, "proses_dss")}
                  >
                    Konfirmasi DP & Lanjut DSS
                  </Button>
                )}
                {selectedLead.status === "proses_dss" && (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => handleDirectTransition(selectedLead.id, "final_h7")}
                  >
                    Kunci Final H-7 & Buka Vendor
                  </Button>
                )}
                {selectedLead.status === "final_h7" && (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => handleDirectTransition(selectedLead.id, "selesai")}
                  >
                    Tandai Trip Selesai (H+1)
                  </Button>
                )}
              </div>
            </div>
          }
        >
          <div className="space-y-5">
            {/* Lead Key Specs */}
            <div className="p-4 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <span className="text-[var(--text-muted)] block text-[11px]">Destinasi Wisata:</span>
                <span className="font-bold text-[var(--text-primary)]">{selectedLead.destination}</span>
              </div>
              <div>
                <span className="text-[var(--text-muted)] block text-[11px]">Jumlah Pax:</span>
                <span className="font-bold text-[var(--text-primary)]">{selectedLead.pax} Peserta</span>
              </div>
              <div>
                <span className="text-[var(--text-muted)] block text-[11px]">Durasi Trip:</span>
                <span className="font-bold text-[var(--text-primary)]">{selectedLead.days} Hari</span>
              </div>
              <div>
                <span className="text-[var(--text-muted)] block text-[11px]">Standar Akomodasi:</span>
                <span className="font-bold text-[var(--text-primary)]">{selectedLead.hotel}</span>
              </div>
            </div>

            {/* Alokasi Mitra & Kru LP Terkunci */}
            {selectedLead.allocatedVendors ? (
              <div className="p-4 rounded-2xl border border-emerald-200 bg-emerald-50/40 space-y-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-emerald-900 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Alokasi Mitra &amp; Kru Hasil Rekomendasi LP</span>
                  </span>
                  <Badge variant="success" size="sm">LP TERKUNCI</Badge>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px]">
                  <div className="p-2.5 rounded-xl bg-[var(--surface-card)] border border-[var(--border-subtle)]">
                    <span className="text-[10px] font-semibold text-[var(--text-muted)] uppercase block">
                      Hotel Terpilih
                    </span>
                    <strong className="text-[var(--text-primary)] block">
                      {selectedLead.allocatedVendors.hotel.name}
                    </strong>
                    <span className="text-[10px] text-[var(--text-secondary)] block">
                      {selectedLead.allocatedVendors.hotel.roomType}
                    </span>
                  </div>

                  <div className="p-2.5 rounded-xl bg-[var(--surface-card)] border border-[var(--border-subtle)]">
                    <span className="text-[10px] font-semibold text-[var(--text-muted)] uppercase block">
                      Restoran Rekanan
                    </span>
                    <strong className="text-[var(--text-primary)] block">
                      {selectedLead.allocatedVendors.restaurant.name}
                    </strong>
                    <span className="text-[10px] text-[var(--text-secondary)] block">
                      {selectedLead.allocatedVendors.restaurant.menu}
                    </span>
                  </div>

                  <div className="p-2.5 rounded-xl bg-[var(--surface-card)] border border-[var(--border-subtle)]">
                    <span className="text-[10px] font-semibold text-[var(--text-muted)] uppercase block">
                      Armada Transportasi
                    </span>
                    <strong className="text-[var(--text-primary)] block">
                      {selectedLead.allocatedVendors.transport.fleet}
                    </strong>
                    <span className="text-[10px] text-[var(--text-secondary)] block">
                      Kapasitas {selectedLead.allocatedVendors.transport.capacity} kursi &bull;{" "}
                      {selectedLead.allocatedVendors.transport.platNo}
                    </span>
                  </div>

                  <div className="p-2.5 rounded-xl bg-[var(--surface-card)] border border-[var(--border-subtle)]">
                    <span className="text-[10px] font-semibold text-[var(--text-muted)] uppercase block">
                      Sentra Oleh-Oleh
                    </span>
                    <strong className="text-[var(--text-primary)] block">
                      {selectedLead.allocatedVendors.souvenir.name}
                    </strong>
                    <span className="text-[10px] text-[var(--text-secondary)] block">
                      {selectedLead.allocatedVendors.souvenir.specialty}
                    </span>
                  </div>
                </div>

                {selectedLead.assignedCrew && (
                  <div className="pt-2 border-t border-emerald-200/70 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[10px]">
                    <div className="p-2 rounded-lg bg-[var(--surface-card)] border border-[var(--border-subtle)]">
                      <span className="text-[var(--text-muted)] block">Tour Leader</span>
                      <strong className="text-[var(--text-primary)] block truncate">
                        {selectedLead.assignedCrew.tourLeader.name}
                      </strong>
                    </div>
                    <div className="p-2 rounded-lg bg-[var(--surface-card)] border border-[var(--border-subtle)]">
                      <span className="text-[var(--text-muted)] block">Dokumentasi</span>
                      <strong className="text-[var(--text-primary)] block truncate">
                        {selectedLead.assignedCrew.documentation.name}
                      </strong>
                    </div>
                    <div className="p-2 rounded-lg bg-[var(--surface-card)] border border-[var(--border-subtle)]">
                      <span className="text-[var(--text-muted)] block">Tim Medis</span>
                      <strong className="text-[var(--text-primary)] block truncate">
                        {selectedLead.assignedCrew.medic.name}
                      </strong>
                    </div>
                    <div className="p-2 rounded-lg bg-[var(--surface-card)] border border-[var(--border-subtle)]">
                      <span className="text-[var(--text-muted)] block">Pengawas Mutu</span>
                      <strong className="text-[var(--text-primary)] block truncate">
                        {selectedLead.assignedCrew.supervisor.name}
                      </strong>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="p-3.5 rounded-xl border border-dashed border-amber-300 bg-amber-50/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 text-amber-900">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>
                    Pesanan ini belum memiliki alokasi mitra hasil <strong>Rekomendasi Paket LP</strong>.
                  </span>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const targetId = selectedLead.id;
                    setSelectedLead(null);
                    onSelectTab("lp-optimizer", targetId);
                  }}
                  className="text-[11px] h-7 shrink-0"
                >
                  Hitung di Rekomendasi LP
                </Button>
              </div>
            )}

            {/* Secret Admin Shadow Price Box */}
            <div className="p-4 rounded-2xl border-2 border-indigo-200 bg-indigo-50/50 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-indigo-700 flex items-center gap-1.5">
                  <DollarSign className="w-4 h-4 text-indigo-600" />
                  <span>
                    {selectedLead.destination === "Jakarta & Bandung"
                      ? "Penetapan Harga LP Studi Kasus (Admin)"
                      : "Kalkulasi Rahasia Batas Modal DSS (Shadow Price)"}
                  </span>
                </span>
                <span className="text-[10px] font-mono bg-indigo-200/60 px-2 py-0.5 rounded text-indigo-800">
                  {selectedLead.destination === "Jakarta & Bandung"
                    ? "Z + Penawaran + Batas Bawah"
                    : "Z-Min Floor Protection"}
                </span>
              </div>

              {selectedLead.destination === "Jakarta & Bandung" && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-[11px]">
                  <div className="p-3 rounded-xl bg-[var(--surface-card)] border border-[var(--border-subtle)]">
                    <span className="text-[10px] text-[var(--text-muted)] block">Harga Penawaran (Z × 1,25):</span>
                    <span className="text-sm font-bold text-indigo-700 mt-0.5 block">
                      {formatRupiah(buildCasePriceSummary(calcZMin(selectedLead)).penawaran)}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-[var(--surface-card)] border border-[var(--border-subtle)]">
                    <span className="text-[10px] text-[var(--text-muted)] block">Harga Batas Bawah (Z × 1,15):</span>
                    <span className="text-sm font-bold text-emerald-700 mt-0.5 block">
                      {formatRupiah(buildCasePriceSummary(calcZMin(selectedLead)).batasBawah)}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-[var(--surface-card)] border border-[var(--border-subtle)]">
                    <span className="text-[10px] text-[var(--text-muted)] block">Tawaran di bawah batas bawah:</span>
                    <span className="text-[11px] font-bold text-rose-700 mt-0.5 block">
                      Tidak boleh disetujui
                    </span>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3 rounded-xl bg-[var(--surface-card)] border border-[var(--border-subtle)]">
                  <span className="text-[11px] text-[var(--text-muted)] block">Modal Dasar LP (Z-Min):</span>
                  <span className="text-base font-bold text-[var(--text-primary)] mt-0.5 block">
                    {formatRupiah(calcZMin(selectedLead))}
                  </span>
                  <span className="text-[10px] text-[var(--text-muted)]">Harga pokok bus, hotel, tiket, katering</span>
                </div>

                <div className="p-3 rounded-xl bg-[var(--surface-card)] border border-[var(--border-subtle)]">
                  <span className="text-[11px] text-[var(--text-muted)] block">Tawaran Pelanggan:</span>
                  <input
                    type="number"
                    step="500000"
                    value={customBidInput === 0 ? "" : customBidInput}
                    placeholder="0"
                    onChange={(e) => setCustomBidInput(e.target.value)}
                    className="w-full mt-1 px-2.5 py-1 text-sm font-bold text-indigo-700 rounded-lg border border-[var(--border-default)] bg-[var(--surface-page)] focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                  <span className="text-[10px] text-[var(--text-muted)]">Dapat disesuaikan hasil negosiasi</span>
                </div>

                <div className="p-3 rounded-xl bg-[var(--surface-card)] border border-[var(--border-subtle)]">
                  <span className="text-[11px] text-[var(--text-muted)] block">Proyeksi Laba Bersih:</span>
                  {(() => {
                    const evalRes = calcMarginStatus(selectedLead, Number(customBidInput) || 0);
                    return (
                      <>
                        <span
                          className={`text-base font-bold mt-0.5 block ${
                            evalRes.level === "danger"
                              ? "text-rose-600 animate-pulse"
                              : evalRes.level === "warning"
                              ? "text-amber-600"
                              : "text-emerald-600"
                          }`}
                        >
                          {formatRupiah(evalRes.margin)}
                        </span>
                        <span className="text-[10px] font-semibold text-[var(--text-secondary)]">
                          Margin: {evalRes.percent}%
                        </span>
                      </>
                    );
                  })()}
                </div>
              </div>

              {/* Status Warning Banner */}
              {(() => {
                const evalRes = calcMarginStatus(selectedLead, Number(customBidInput) || 0);
                return (
                  <div
                    className={`p-3 rounded-xl text-xs flex items-center justify-between border ${
                      evalRes.level === "danger"
                        ? "bg-rose-100 border-rose-300 text-rose-800"
                        : evalRes.level === "warning"
                        ? "bg-amber-100 border-amber-300 text-amber-800"
                        : "bg-emerald-100 border-emerald-300 text-emerald-800"
                    }`}
                  >
                    <span className="font-bold flex items-center gap-1.5">
                      {evalRes.level === "danger" && <ShieldAlert className="w-4 h-4 text-rose-600 animate-bounce" />}
                      {evalRes.level === "warning" && <AlertTriangle className="w-4 h-4 text-amber-600" />}
                      {evalRes.level === "safe" && <ShieldCheck className="w-4 h-4 text-emerald-600" />}
                      {evalRes.label}
                    </span>
                    <span className="text-[11px]">
                      {evalRes.canApprove ? "Aman diterbitkan tagihan DP" : "Wajib Counter-Offer"}
                    </span>
                  </div>
                );
              })()}
            </div>

            {/* Counter Offer Box */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--text-primary)]">
                  Pesan Auto Counter-Offer (Rekomendasi Penyesuaian Anggaran / Fasilitas):
                </span>
                <Button variant="ghost" size="sm" onClick={handleSendAutoCounter} className="text-xs text-indigo-600 h-7">
                  <Cpu className="w-3 h-3 mr-1" />
                  Generate Rekomendasi DSS
                </Button>
              </div>
              <textarea
                rows={3}
                value={counterText}
                onChange={(e) => setCounterText(e.target.value)}
                className="w-full p-3 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--surface-page)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <div className="flex items-center gap-2 flex-wrap">
                <Button
                  type="button"
                  size="sm"
                  variant="primary"
                  className="h-8 text-xs gap-1.5"
                  onClick={() => {
                    if (!counterText.trim()) return;
                    const bidNum = Number(customBidInput) || selectedLead.customerBid || selectedLead.budget;
                    sendNegotiationMessage(selectedLead.id, counterText.trim(), bidNum, "admin");
                    setPurgeSuccessMsg(`Balasan negosiasi berhasil dikirim ke Ruang Nego ${selectedLead.id}.`);
                    setTimeout(() => setPurgeSuccessMsg(null), 3500);
                  }}
                >
                  <MessageSquare className="w-3 h-3" />
                  <span>Kirim ke Chat Aplikasi</span>
                </Button>
                <a
                  href={getWhatsAppNegotiationUrl(selectedLead, counterText)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-700 transition-colors shadow-xs"
                >
                  <Send className="w-3 h-3" />
                  <span>Kirim Counter via WhatsApp</span>
                </a>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(counterText);
                    setIsCopied(true);
                    setTimeout(() => setIsCopied(false), 2000);
                  }}
                  className="px-3 h-8 text-xs font-medium rounded-lg border border-[var(--border-default)] bg-[var(--surface-card)] text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)]"
                >
                  {isCopied ? "Tersalin!" : "Salin Draf Pesan"}
                </button>
              </div>
            </div>

            {/* Deal Approval & DP Generation */}
            <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h4 className="text-xs font-bold text-emerald-900">
                  Persetujuan Harga & Penerbitan Tagihan DP
                </h4>
                <p className="text-[11px] text-emerald-700 mt-0.5">
                  Begitu harga disepakati, kunci status ke <b>&quot;Menunggu DP&quot;</b> untuk menerbitkan invoice DP 40% ({formatRupiah(Math.round((Number(customBidInput) || 0) * 0.4))}).
                </p>
              </div>
              <Button
                variant="primary"
                size="sm"
                onClick={handleApproveDealAndIssueDP}
                className="bg-emerald-600 hover:bg-emerald-700 text-white shrink-0 text-xs shadow-xs"
              >
                <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                <span>Setujui Harga Deal & Terbitkan Tagihan DP</span>
              </Button>
            </div>

            {/* Generator Dokumen H-7 & Web-Beacon Kru Lapangan */}
            {(selectedLead.status === "final_h7" || selectedLead.status === "proses_dss" || selectedLead.status === "selesai") && (
              <div className="p-4 rounded-xl border border-indigo-200 bg-indigo-50/40 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-indigo-900 flex items-center gap-1.5">
                    <FileCheck2 className="w-4 h-4 text-indigo-600" />
                    <span>Generator Dokumen H-7 & Tautan Web-Beacon GPS Kru</span>
                  </span>
                  <Badge variant="brand" size="sm">
                    SINGLE SOURCE OF TRUTH ADMIN
                  </Badge>
                </div>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  Kru lapangan tidak memiliki akses login aplikasi. Seluruh instruksi operasional dibagikan via dokumen PDF resmi ber-SPK atau tautan Web-Beacon sekali pakai.
                </p>

                {/* Document Download Buttons */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => openPrintableOfficialDocument(selectedLead, "spk_kru")}
                    className="p-2.5 rounded-lg bg-white border border-[var(--border-subtle)] text-left hover:border-indigo-500 transition-colors flex items-center justify-between"
                  >
                    <div>
                      <strong className="block text-[var(--text-primary)]">SPK 4 Kru</strong>
                      <span className="text-[10px] text-[var(--text-muted)]">TL, Drone, Medis, Pengawas</span>
                    </div>
                    <Download className="w-3.5 h-3.5 text-indigo-600" />
                  </button>

                  <button
                    type="button"
                    onClick={() => openPrintableOfficialDocument(selectedLead, "surat_jalan_bus")}
                    className="p-2.5 rounded-lg bg-white border border-[var(--border-subtle)] text-left hover:border-indigo-500 transition-colors flex items-center justify-between"
                  >
                    <div>
                      <strong className="block text-[var(--text-primary)]">Surat Jalan Bus</strong>
                      <span className="text-[10px] text-[var(--text-muted)]">PO Bus & Jadwal Driver</span>
                    </div>
                    <Download className="w-3.5 h-3.5 text-indigo-600" />
                  </button>

                  <button
                    type="button"
                    onClick={() => openPrintableOfficialDocument(selectedLead, "voucher_po_mitra")}
                    className="p-2.5 rounded-lg bg-white border border-[var(--border-subtle)] text-left hover:border-indigo-500 transition-colors flex items-center justify-between"
                  >
                    <div>
                      <strong className="block text-[var(--text-primary)]">Voucher PO Mitra</strong>
                      <span className="text-[10px] text-[var(--text-muted)]">Kamar & Porsi Katering</span>
                    </div>
                    <Download className="w-3.5 h-3.5 text-indigo-600" />
                  </button>
                </div>

                {/* Web-Beacon Link for Tour Leader */}
                <div className="p-3 rounded-lg bg-white border border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <Radio className="w-4 h-4 text-emerald-600 shrink-0 animate-pulse" />
                    <div className="min-w-0">
                      <strong className="text-[var(--text-primary)] block">Tautan Web-Beacon GPS Ponsel Kru TL:</strong>
                      <span className="text-[10px] text-[var(--text-muted)] font-mono block truncate">
                        {`${typeof window !== "undefined" ? window.location.origin : ""}/track/${selectedLead.id}?beacon=${selectedLead.webBeacon?.token || `wb-${selectedLead.id}`}`}
                      </span>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    className="shrink-0 gap-1 text-[11px] h-7"
                    onClick={async () => {
                      const token =
                        selectedLead.webBeacon?.token ||
                        `wb-${selectedLead.id}-${Math.random().toString(36).slice(2, 10)}`;
                      if (!selectedLead.webBeacon?.token) {
                        const nextBeacon = {
                          token,
                          isActive: true,
                          busLat: -7.7956,
                          busLng: 110.3695,
                          speedKmh: 0,
                          lastUpdated: "Siaga",
                          statusRundown: "Menunggu sinyal GPS Tour Leader",
                        };
                        await updateLeadDetails(selectedLead.id, { webBeacon: nextBeacon });
                        setSelectedLead({ ...selectedLead, webBeacon: nextBeacon });
                      }
                      const beaconUrl = `${window.location.origin}/track/${selectedLead.id}?beacon=${token}`;
                      navigator.clipboard.writeText(beaconUrl);
                      setPurgeSuccessMsg("Tautan Web-Beacon GPS berhasil disalin ke clipboard!");
                      setTimeout(() => setPurgeSuccessMsg(null), 3500);
                    }}
                  >
                    <Copy className="w-3 h-3" />
                    <span>Salin Link Web-Beacon</span>
                  </Button>
                </div>
              </div>
            )}
          </div>
        </Modal>
      )}

      {/* Modal Input Pesanan Real Baru */}
      {isNewLeadModalOpen && (
        <Modal
          isOpen={isNewLeadModalOpen}
          onClose={() => setIsNewLeadModalOpen(false)}
          title="Input Pesanan Real Baru (Operasional)"
          description="Masukkan pesanan riil dari klien / instansi. Sistem akan langsung mengalkulasi modal dasar (Z-Minimum) dan memasukkannya ke pipeline CRM."
          maxWidth="2xl"
        >
          <form onSubmit={handleCreateRealLead} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1">
                  Nama PIC / Pemesan <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Bpk. Ahmad Fauzi"
                  value={newLeadForm.name}
                  onChange={(e) => setNewLeadForm({ ...newLeadForm, name: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--surface-page)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1">
                  Instansi / Perusahaan
                </label>
                <input
                  type="text"
                  placeholder="Contoh: PT Sumber Makmur Abadi"
                  value={newLeadForm.institution}
                  onChange={(e) => setNewLeadForm({ ...newLeadForm, institution: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--surface-page)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1">
                  Nomor WhatsApp <span className="text-rose-500">*</span>
                </label>
                <input
                  type="tel"
                  required
                  placeholder="Contoh: 081234567890"
                  value={newLeadForm.phone}
                  onChange={(e) => setNewLeadForm({ ...newLeadForm, phone: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--surface-page)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1">
                  Email Pelanggan (Opsional)
                </label>
                <input
                  type="email"
                  placeholder="Contoh: ahmad@perusahaan.co.id"
                  value={newLeadForm.userEmail}
                  onChange={(e) => setNewLeadForm({ ...newLeadForm, userEmail: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--surface-page)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1">
                  Destinasi Wisata
                </label>
                <CustomSelect
                  value={newLeadForm.destination}
                  onChange={(val) =>
                    setNewLeadForm({
                      ...newLeadForm,
                      destination: val,
                      ...(val === "Jakarta & Bandung"
                        ? {
                            category: NUSATRIP_CASE_PARAMS.category,
                            pax: NUSATRIP_CASE_PARAMS.pax,
                            days: NUSATRIP_CASE_PARAMS.days,
                            hotel: NUSATRIP_CASE_PARAMS.hotel,
                            budget: NUSATRIP_CASE_PARAMS.budget,
                          }
                        : {}),
                    })
                  }
                  options={MANUAL_DEST_OPTIONS}
                  buttonClassName="w-full h-9 text-xs"
                />
                {isCaseDestinationForm && (
                  <div className="mt-2 p-2.5 rounded-xl border border-indigo-200 bg-indigo-50/60 text-[10px] text-indigo-900 space-y-1">
                    <p className="font-bold">
                      Mode Studi Kasus LP Jakarta &amp; Bandung aktif — parameter terisi otomatis
                      (bisa diubah).
                    </p>
                    {casePreview?.result.status === "LAYAK" ? (
                      <>
                        <p className="font-mono">
                          Z = {formatRupiah(casePreview.result.total_modal)} · penawaran{" "}
                          {formatRupiah(casePreview.result.harga_penawaran)} · batas bawah{" "}
                          {formatRupiah(casePreview.result.harga_batas_bawah)}
                        </p>
                        <p>
                          {casePreview.result.pilihan.bus.nBus} x{" "}
                          {casePreview.result.pilihan.bus.kode.toUpperCase()} · H-JKT{" "}
                          {casePreview.result.pilihan.hotel.jakarta.kamar} kamar +{" "}
                          {casePreview.result.pilihan.hotel.jakarta.extraBed} EB · H-BDG{" "}
                          {casePreview.result.pilihan.hotel.bandung.kamar} kamar +{" "}
                          {casePreview.result.pilihan.hotel.bandung.extraBed} EB
                        </p>
                      </>
                    ) : casePreview ? (
                      <p className="text-rose-700 font-semibold">
                        TIDAK_LAYAK — {casePreview.result.alasan}. Pesanan tetap bisa disimpan, tetapi
                        LP tidak dapat menerapkan hasil sampai parameter diperbaiki.
                      </p>
                    ) : null}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1">
                  Kategori Trip
                </label>
                <CustomSelect
                  value={newLeadForm.category}
                  onChange={(val) => setNewLeadForm({ ...newLeadForm, category: val })}
                  options={MANUAL_CATEGORY_OPTIONS}
                  buttonClassName="w-full h-9 text-xs"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1">
                    Peserta (Pax)
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={newLeadForm.pax}
                    onChange={(e) => setNewLeadForm({ ...newLeadForm, pax: Number(e.target.value) || 1 })}
                    className="w-full px-2.5 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--surface-page)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1">
                    Durasi (Hari)
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={newLeadForm.days}
                    onChange={(e) => setNewLeadForm({ ...newLeadForm, days: Number(e.target.value) || 1 })}
                    className="w-full px-2.5 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--surface-page)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1">
                    Hotel
                  </label>
                  <CustomSelect
                    value={newLeadForm.hotel}
                    onChange={(val) => setNewLeadForm({ ...newLeadForm, hotel: val })}
                    options={MANUAL_HOTEL_OPTIONS}
                    buttonClassName="w-full h-9 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1">
                  Pagu Anggaran / Tawaran (Rp)
                </label>
                <input
                  type="number"
                  step="500000"
                  value={newLeadForm.budget}
                  onChange={(e) => setNewLeadForm({ ...newLeadForm, budget: Number(e.target.value) || 0 })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--surface-page)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-indigo-500 font-bold text-indigo-700"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1">
                  Tanggal Rencana Berangkat
                </label>
                <input
                  type="date"
                  value={newLeadForm.departureDate}
                  onChange={(e) => setNewLeadForm({ ...newLeadForm, departureDate: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--surface-page)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1">
                  Catatan Kebutuhan Khusus
                </label>
                <input
                  type="text"
                  placeholder="Contoh: Butuh 2 bus eksekutif, outbound, gala dinner"
                  value={newLeadForm.notes}
                  onChange={(e) => setNewLeadForm({ ...newLeadForm, notes: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--border-default)] bg-[var(--surface-page)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setIsNewLeadModalOpen(false)}
              >
                Batal
              </Button>
              <Button
                type="submit"
                variant="gradient"
                size="sm"
                disabled={isSubmittingNewLead}
                className="font-bold shadow-xs gap-1.5"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{isSubmittingNewLead ? "Menyimpan..." : "Simpan Pesanan Real"}</span>
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
