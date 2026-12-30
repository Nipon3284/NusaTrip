import type { CustomerLeadItem, PartnerItem } from "@/lib/data/tour-data";
import {
  NUSATRIP_CASE_ASSUMPTIONS,
  NUSATRIP_CASE_DATA,
  NUSATRIP_CASE_PARAMS,
  NUSATRIP_CASE_PRICING,
  CASE_LABELS,
  solveNusatripCase,
  computeNusatripMarginal,
  buildBusRelaxationRows,
  buildHotelRoundingRows,
  buildRestoOptionRows,
  buildWisataOptionRows,
  type NusatripCaseResult,
  type NusatripCaseFeasible,
  type NusatripCaseMarginalRow,
} from "./nusatrip-case";
export type { NusatripCaseResult, NusatripCaseFeasible };

export const CASE_ZONE = "Zona Jakarta & Bandung (Studi Kasus LP)";
export const CASE_DESTINATION = "Jakarta & Bandung";

/** Semua kode vendor simulasi studi kasus. */
export const CASE_VENDOR_CODES: string[] = [
  ...NUSATRIP_CASE_DATA.bus.map((b) => b.kode),
  ...Object.values(NUSATRIP_CASE_DATA.hotel).flat().map((h) => h.kode),
  ...NUSATRIP_CASE_DATA.resto.flatMap((z) => z.pilihan.map((r) => r.kode)),
  ...Object.values(NUSATRIP_CASE_DATA.wisata).flat().map((w) => w.kode),
  ...NUSATRIP_CASE_DATA.oleh_oleh.map((o) => o.kode),
];

export function isNusatripCaseLead(
  lead: CustomerLeadItem | null | undefined
): boolean {
  if (!lead) return false;
  if (lead.allocatedVendors?.caseMode === "nusatrip-case") return true;
  const dest = (lead.destination || "").toLowerCase();
  return dest.includes("jakarta") && dest.includes("bandung");
}

export function getCaseAnggaran(lead: CustomerLeadItem): number {
  if (lead.budget && lead.budget > 0) return lead.budget;
  if (lead.customerBid && lead.customerBid > 0) return lead.customerBid;
  return NUSATRIP_CASE_PARAMS.budget;
}

/**
 * Vendor yang tidak tersedia: gabungan dari penanda manual pada pesanan
 * (`vendorTidakTersedia`) dan mitra simulasi yang dinonaktifkan/dihapus di
 * database mitra (status_aktif = false).
 */
export function getCaseUnavailableVendors(
  lead: CustomerLeadItem | null,
  partners: PartnerItem[]
): string[] {
  const out = new Set<string>(lead?.vendorTidakTersedia ?? []);
  const anyCasePartnerInList = partners.some((p) => p.id.startsWith("case-"));
  if (anyCasePartnerInList) {
    for (const kode of CASE_VENDOR_CODES) {
      const partner = partners.find(
        (p) => p.id.toLowerCase() === `case-${kode.toLowerCase()}`
      );
      if (!partner || !partner.status_aktif) out.add(kode);
    }
  }
  return Array.from(out);
}

export interface CaseLeadSolution {
  result: NusatripCaseResult;
  marginal: NusatripCaseMarginalRow[];
  unavailable: string[];
  anggaran: number;
}

export function computeCaseLeadSolution(
  lead: CustomerLeadItem | null | undefined,
  partners: PartnerItem[] = []
): CaseLeadSolution | null {
  if (!lead) return null;
  const anggaran = getCaseAnggaran(lead);
  const unavailable = getCaseUnavailableVendors(lead, partners);
  const result = solveNusatripCase(
    NUSATRIP_CASE_DATA,
    Math.max(0, lead.pax || 0),
    anggaran,
    unavailable
  );
  const marginal = computeNusatripMarginal(
    NUSATRIP_CASE_DATA,
    Math.max(0, lead.pax || 0),
    anggaran,
    3,
    unavailable
  );
  return { result, marginal, unavailable, anggaran };
}

/** Helper untuk halaman matematis — seluruh data pendukung penjelasan. */
export function buildCaseMathContext(pax: number, anggaran: number, unavailable: string[] = []) {
  const result = solveNusatripCase(NUSATRIP_CASE_DATA, pax, anggaran, unavailable);
  const marginal = computeNusatripMarginal(NUSATRIP_CASE_DATA, pax, anggaran, 3, unavailable);
  const terpilihBus = result.status === "LAYAK" ? result.pilihan.bus.kode : undefined;
  const busRows = buildBusRelaxationRows(NUSATRIP_CASE_DATA, pax, terpilihBus);
  const chosenJ =
    result.status === "LAYAK"
      ? NUSATRIP_CASE_DATA.hotel.jakarta.find(
          (h) => h.kode === result.pilihan.hotel.jakarta.kode
        ) ?? NUSATRIP_CASE_DATA.hotel.jakarta[0]
      : NUSATRIP_CASE_DATA.hotel.jakarta[0];
  const chosenB =
    result.status === "LAYAK"
      ? NUSATRIP_CASE_DATA.hotel.bandung.find(
          (h) => h.kode === result.pilihan.hotel.bandung.kode
        ) ?? NUSATRIP_CASE_DATA.hotel.bandung[1]
      : NUSATRIP_CASE_DATA.hotel.bandung[1];
  const hotelRows = {
    jakarta: buildHotelRoundingRows(chosenJ, pax),
    bandung: buildHotelRoundingRows(chosenB, pax),
    jakartaAlt: buildHotelRoundingRows(NUSATRIP_CASE_DATA.hotel.jakarta[2], pax),
  };
  const restoRows = buildRestoOptionRows(
    NUSATRIP_CASE_DATA,
    pax,
    result.status === "LAYAK" ? result.pilihan.resto.map((r) => r.kode) : []
  );
  const wisataRows = buildWisataOptionRows(
    NUSATRIP_CASE_DATA,
    pax,
    result.status === "LAYAK" ? result.pilihan.wisata.map((w) => w.kode) : []
  );
  return { result, marginal, busRows, hotelRows, restoRows, wisataRows };
}

export function buildCaseVendorSnapshot(sol: NusatripCaseFeasible) {
  const p = sol.pilihan;
  const restoLabel = p.resto
    .map((r) => `${CASE_LABELS.zona[r.zona] ?? r.zona} ${r.frekuensi}x (${r.nama})`)
    .join(" · ");
  const hotelRoomType = `JKT: ${p.hotel.jakarta.kamar} kamar + ${p.hotel.jakarta.extraBed} extra bed · BDG: ${p.hotel.bandung.kamar} kamar + ${p.hotel.bandung.extraBed} extra bed`;
  return {
    caseMode: "nusatrip-case" as const,
    hotel: {
      name: `${p.hotel.jakarta.nama} & ${p.hotel.bandung.nama}`,
      zone: CASE_DESTINATION,
      roomType: hotelRoomType,
      address: `Jakarta: ${p.hotel.jakarta.nama}; Bandung: ${p.hotel.bandung.nama}`,
    },
    restaurant: {
      name: p.resto.map((r) => r.nama).join(", "),
      zone: "Cirebon · Jakarta Utara · Bandung Kota · Lembang",
      menu: `6x Makan Rombongan (${restoLabel})`,
      address: restoLabel,
    },
    souvenir: {
      name: p.olehOleh.nama,
      zone: CASE_DESTINATION,
      specialty: "Oleh-oleh khas pilihan (tarif termurah)",
      address: p.olehOleh.nama,
    },
    transport: {
      name: `${p.bus.nBus} x ${p.bus.nama}`,
      fleet: `${p.bus.nBus} x ${p.bus.kode.toUpperCase()} (${p.bus.kapasitas} kursi)`,
      capacity: p.bus.nBus * p.bus.kapasitas,
      platNo: "Armada Terverifikasi H-7",
    },
    caseHotels: {
      jakarta: {
        name: p.hotel.jakarta.nama,
        kode: p.hotel.jakarta.kode,
        rooms: p.hotel.jakarta.kamar,
        extraBeds: p.hotel.jakarta.extraBed,
      },
      bandung: {
        name: p.hotel.bandung.nama,
        kode: p.hotel.bandung.kode,
        rooms: p.hotel.bandung.kamar,
        extraBeds: p.hotel.bandung.extraBed,
      },
    },
    caseResto: p.resto.map((r) => ({
      kode: r.kode,
      name: r.nama,
      zona: r.zona,
      frekuensi: r.frekuensi,
    })),
    caseWisata: p.wisata.map((w) => ({
      kode: w.kode,
      name: w.nama,
      kota: w.kota,
    })),
    caseBus: {
      kode: p.bus.kode,
      name: p.bus.nama,
      count: p.bus.nBus,
      seatsPerBus: p.bus.kapasitas,
    },
    caseCrew: {
      tourLeader: p.kru.tourLeader,
      kesehatan: p.kru.kesehatan,
      dokumentasi: p.kru.dokumentasi,
      tourLeaderRate: NUSATRIP_CASE_DATA.kru.tour_leader,
      kesehatanRate: NUSATRIP_CASE_DATA.kru.kesehatan,
      dokumentasiRate: NUSATRIP_CASE_DATA.kru.dokumentasi,
    },
  };
}

export function buildCaseAssignedCrew(sol: NusatripCaseFeasible) {
  return {
    tourLeader: {
      name: `${sol.pilihan.kru.tourLeader} Tour Leader (1 per bus)`,
      license: "Pemandu Senior HPI",
      phone: "0812-3456-7890",
      certified: true,
    },
    documentation: {
      name: `${sol.pilihan.kru.dokumentasi} Tim Dokumentasi`,
      equip: "Mirrorless 4K & Drone",
      certified: true,
    },
    medic: {
      name: `${sol.pilihan.kru.kesehatan} Tim Kesehatan`,
      cert: "Perawat STR Aktif & P3K Par",
      certified: true,
    },
    supervisor: {
      name: "1 Pengawas Mutu",
      phone: "0813-9988-7766",
      certified: true,
    },
  };
}

/** Ringkasan harga untuk dipakai di UI (admin saja). */
export function getCasePriceSummary(z: number) {
  const penawaran = Math.floor((z * NUSATRIP_CASE_PRICING.markupPenawaranPct) / 100);
  const batasBawah = Math.floor((z * NUSATRIP_CASE_PRICING.markupBatasBawahPct) / 100);
  return {
    z,
    penawaran,
    batasBawah,
    markupPenawaran: penawaran - z,
    markupBatasBawah: batasBawah - z,
    marginPenawaranPct: z > 0 ? ((penawaran - z) / penawaran) * 100 : 0,
  };
}

/** Alasan tidak layak buatan manusia untuk ditampilkan. */
export function describeCaseInfeasible(alasan: string): string {
  if (alasan === "Anggaran tidak cukup") {
    return "Total modal Z melebihi anggaran maksimal pelanggan (Z > A).";
  }
  if (alasan === "Armada tidak mencukupi") {
    return "Tidak ada jenis bus dengan jumlah unit <= stok yang mampu menampung seluruh peserta.";
  }
  if (alasan.startsWith("Hotel ")) {
    return "Tidak ada kombinasi kamar + extra bed yang memenuhi kapasitas pada salah satu kota.";
  }
  if (alasan.startsWith("Resto ")) {
    return "Tidak ada restoran dengan kapasitas mencukupi pada salah satu zona makan.";
  }
  if (alasan.startsWith("Wisata wajib")) {
    return "Ada objek wisata wajib yang tidak tersedia.";
  }
  if (alasan.startsWith("Wisata tambahan")) {
    return "Objek wisata tambahan yang tersedia kurang dari 2 di salah satu kota.";
  }
  return alasan;
}

export {
  NUSATRIP_CASE_ASSUMPTIONS,
  NUSATRIP_CASE_DATA,
  NUSATRIP_CASE_PARAMS,
  NUSATRIP_CASE_PRICING,
  CASE_LABELS,
  computeNusatripMarginal,
};
export { getCasePriceSummary as buildCasePriceSummary };
