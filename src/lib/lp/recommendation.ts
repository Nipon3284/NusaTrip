import type {
  CustomerLeadItem,
  PartnerItem,
  ZoneItem,
} from "@/lib/data/tour-data";

/**
 * Single source of truth untuk perhitungan Rekomendasi Paket LP.
 * Dipakai oleh ModuleLpOptimizer (hasil) dan ModuleLpMath (halaman penjelasan).
 *
 * Model: minimasi Z = C_hotel + C_resto + C_fleet + C_tiket + C_guide.
 * Karena setiap komponen biaya independen dan kendalanya terpisah per kategori,
 * optimum diperoleh dengan memilih vendor biaya minimum yang lolos kendala
 * pada masing-masing komponen, lalu mengalokasikan armada secara integer.
 */

export type HotelStar = "Bintang 2" | "Bintang 3" | "Bintang 4";

export const LP_CONSTANTS = {
  mealsPerDay: 3,
  ticketCostPerPax: 50_000,
  guideRatePerDay: 400_000,
  maxRestaurantTransitMinutes: 25,
  baseline: {
    restaurantMultiplier: 1.35,
    fleetMultiplier: 1.25,
    alternativeHotelMultiplier: 1.5,
  },
  fleet: {
    bigBus: { seats: 50, costPerDay: 4_500_000 },
    mediumBus: { seats: 35, costPerDay: 3_200_000 },
    hiace: { seats: 15, costPerDay: 1_200_000 },
  },
  fallback: {
    hotelName: "Hotel Rekanan Terkurasi Bintang 3",
    hotelCapacity: 200,
    hotelMinOrder: 5,
    hotelTransitMinutes: 12,
    hotelRateByStar: {
      "Bintang 2": 160_000,
      "Bintang 3": 320_000,
      "Bintang 4": 650_000,
    } as Record<HotelStar, number>,
    restoName: "RM Prasmanan Tradisional Rekanan",
    restoRate: 28_000,
    restoCapacity: 250,
    restoMinOrder: 10,
    restoTransitMinutes: 10,
  },
} as const;

export function resolveHotelStar(hotel?: string): HotelStar {
  const hotelStr = (hotel || "").toLowerCase();
  if (hotelStr.includes("4") || hotelStr.includes("5")) return "Bintang 4";
  if (hotelStr.includes("2")) return "Bintang 2";
  return "Bintang 3";
}

export function isHotelStarEligible(
  qualification: string,
  targetStar: HotelStar
): boolean {
  if (targetStar === "Bintang 4") {
    return qualification.includes("Bintang 4") || qualification.includes("Bintang 5");
  }
  if (targetStar === "Bintang 3") {
    return qualification.includes("Bintang 3") || qualification.includes("Bintang 4");
  }
  // Permintaan Bintang 2 menerima seluruh kelas hotel.
  return true;
}

export function resolveZoneForLead(
  lead: CustomerLeadItem | null,
  zones: ZoneItem[]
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
      const score = spotTokens.reduce(
        (acc, tok) => acc + (haystack.includes(tok) ? 1 : 0),
        0
      );
      if (score > bestScore) {
        bestScore = score;
        bestZone = z;
      }
    }
    return bestZone.name;
  }

  return pool[0].name;
}

export interface LpHotelCandidate {
  id: string;
  name: string;
  qualification: string;
  capacity: number;
  minOrder: number;
  rate: number;
  transitMinutes: number;
  starEligible: boolean;
  capacityEligible: boolean;
  inPool: boolean;
  selected: boolean;
  reasons: string[];
}

export interface LpRestaurantCandidate {
  id: string;
  name: string;
  qualification: string;
  capacity: number;
  minOrder: number;
  rate: number;
  transitMinutes: number;
  transitEligible: boolean;
  capacityEligible: boolean;
  inPool: boolean;
  selected: boolean;
  reasons: string[];
}

export interface LpFleetBreakdown {
  bigBusCount: number;
  mediumBusCount: number;
  hiaceCount: number;
  bigBusSeats: number;
  mediumBusSeats: number;
  hiaceSeats: number;
  bigBusRate: number;
  mediumBusRate: number;
  hiaceRate: number;
  remainderAfterBigBus: number;
  remainderAfterMediumBus: number;
  costPerDay: number;
  totalCost: number;
  seats: number;
  idleSeats: number;
  utilizationPct: number;
}

export interface LpConstraintRow {
  id: string;
  label: string;
  expression: string;
  detail: string;
  ok: boolean;
}

export interface LpRecommendation {
  // Input turunan pesanan
  pax: number;
  days: number;
  hotelStar: HotelStar;
  zoneName: string;
  targetRevenue: number;
  activePartnerCountInZone: number;

  // Hotel
  cheapestHotel: PartnerItem;
  totalHotelCost: number;
  roomsNeeded: number;
  nights: number;
  alternativeHotel: PartnerItem | null;
  alternativeHotelCost: number;
  hotelCandidates: LpHotelCandidate[];
  hotelFallbackUsed: boolean;
  hotelSelectionMode: "capacity-star" | "star-fallback" | "system-fallback";
  hotelEligibleCount: number;

  // Restoran
  cheapestResto: PartnerItem;
  totalRestoCost: number;
  totalMeals: number;
  mealsPerDay: number;
  restaurantCandidates: LpRestaurantCandidate[];
  restaurantFallbackUsed: boolean;
  restaurantSelectionMode: "capacity-transit" | "transit-fallback" | "system-fallback";
  restaurantEligibleCount: number;

  // Armada
  totalFleetCost: number;
  fleetDescription: string;
  fleetSeats: number;
  fleet: LpFleetBreakdown;

  // Tiket & guide
  ticketCostPerPax: number;
  totalTicketCost: number;
  guideRatePerDay: number;
  totalGuideCost: number;

  // Total model
  totalLpCost: number;
  baselineCost: number;
  baselineDetail: {
    alternativeHotelCost: number;
    restaurantWithMarkup: number;
    fleetWithMarkup: number;
    ticketCost: number;
    guideCost: number;
  };
  totalSavings: number;
  savingsPercentage: string;
  netProfit: number;
  profitMarginPercentage: string;

  // Kelayakan kendala
  constraints: LpConstraintRow[];
  allConstraintsSatisfied: boolean;
}

export interface LpRecommendationParams {
  partners: PartnerItem[];
  pax: number;
  days: number;
  hotelStar: HotelStar;
  zoneName: string;
  targetRevenue: number;
}

function buildFallbackHotel(zoneName: string, hotelStar: HotelStar): PartnerItem {
  return {
    id: "fallback-hotel",
    name: LP_CONSTANTS.fallback.hotelName,
    category: "Hotel",
    zona_wisata: zoneName,
    kualifikasi_standar: hotelStar,
    kapasitas_maksimal: LP_CONSTANTS.fallback.hotelCapacity,
    harga_modal_satuan: LP_CONSTANTS.fallback.hotelRateByStar[hotelStar],
    syarat_minimum_order: LP_CONSTANTS.fallback.hotelMinOrder,
    waktu_tempuh_ke_wisata_menit: LP_CONSTANTS.fallback.hotelTransitMinutes,
    titik_koordinat: { lat: -7.6079, lng: 110.2038 },
    status_aktif: true,
    contact: "0812-0000-0000",
    rating: 4.7,
  };
}

function buildFallbackResto(zoneName: string): PartnerItem {
  return {
    id: "fallback-resto",
    name: LP_CONSTANTS.fallback.restoName,
    category: "Restoran",
    zona_wisata: zoneName,
    kualifikasi_standar: "Prasmanan Tradisional",
    kapasitas_maksimal: LP_CONSTANTS.fallback.restoCapacity,
    harga_modal_satuan: LP_CONSTANTS.fallback.restoRate,
    syarat_minimum_order: LP_CONSTANTS.fallback.restoMinOrder,
    waktu_tempuh_ke_wisata_menit: LP_CONSTANTS.fallback.restoTransitMinutes,
    titik_koordinat: { lat: -7.6079, lng: 110.2038 },
    status_aktif: true,
    contact: "0812-0000-0001",
    rating: 4.6,
  };
}

export function computeLpRecommendation(
  params: LpRecommendationParams
): LpRecommendation {
  const { partners, pax, days, hotelStar, zoneName, targetRevenue } = params;
  const maxOrderQty = Math.max(1, pax);
  const activePartnersInZone = partners.filter(
    (p) => p.status_aktif && (zoneName === "Semua" || p.zona_wisata === zoneName)
  );

  // ── 1. HOTEL ──────────────────────────────────────────────────────────
  const activeHotels = activePartnersInZone.filter((p) => p.category === "Hotel");
  const starHotels = activeHotels.filter((p) =>
    isHotelStarEligible(p.kualifikasi_standar, hotelStar)
  );
  const capacityMatchedHotels = starHotels.filter(
    (p) => p.kapasitas_maksimal >= pax && p.syarat_minimum_order <= maxOrderQty
  );
  const hotelPool = (
    capacityMatchedHotels.length > 0 ? capacityMatchedHotels : starHotels
  )
    .slice()
    .sort((a, b) => a.harga_modal_satuan - b.harga_modal_satuan);
  const chosenHotelPartner = hotelPool[0] ?? null;
  const hotelFallbackUsed = !chosenHotelPartner;
  const cheapestHotel = chosenHotelPartner ?? buildFallbackHotel(zoneName, hotelStar);
  const hotelPoolIds = new Set(hotelPool.map((p) => p.id));
  const hotelCandidates: LpHotelCandidate[] = activeHotels
    .slice()
    .sort((a, b) => a.harga_modal_satuan - b.harga_modal_satuan)
    .map((p) => {
      const starEligible = isHotelStarEligible(p.kualifikasi_standar, hotelStar);
      const capacityEligible =
        p.kapasitas_maksimal >= pax && p.syarat_minimum_order <= maxOrderQty;
      const inPool = hotelPoolIds.has(p.id);
      const selected = chosenHotelPartner?.id === p.id;
      const reasons: string[] = [];
      if (!starEligible) reasons.push(`Kelas ${p.kualifikasi_standar} tidak memenuhi ${hotelStar}`);
      if (p.kapasitas_maksimal < pax) reasons.push(`Kapasitas ${p.kapasitas_maksimal} < ${pax}`);
      if (p.syarat_minimum_order > maxOrderQty)
        reasons.push(`Min. order ${p.syarat_minimum_order} > ${maxOrderQty}`);
      if (inPool && !selected) reasons.push("Lolos kendala, tarif lebih tinggi");
      return {
        id: p.id,
        name: p.name,
        qualification: p.kualifikasi_standar,
        capacity: p.kapasitas_maksimal,
        minOrder: p.syarat_minimum_order,
        rate: p.harga_modal_satuan,
        transitMinutes: p.waktu_tempuh_ke_wisata_menit,
        starEligible,
        capacityEligible,
        inPool,
        selected,
        reasons,
      };
    });

  const roomsNeeded = Math.ceil(pax / 2);
  const nights = days <= 1 ? 0 : days - 1;
  const totalHotelCost = cheapestHotel.harga_modal_satuan * roomsNeeded * nights;
  const alternativeHotel =
    hotelPool.length > 1 ? hotelPool[hotelPool.length - 1] : null;
  const alternativeHotelCost = alternativeHotel
    ? alternativeHotel.harga_modal_satuan * roomsNeeded * nights
    : totalHotelCost * LP_CONSTANTS.baseline.alternativeHotelMultiplier;
  const hotelSelectionMode: LpRecommendation["hotelSelectionMode"] =
    capacityMatchedHotels.length > 0
      ? "capacity-star"
      : starHotels.length > 0
      ? "star-fallback"
      : "system-fallback";

  // ── 2. RESTORAN ───────────────────────────────────────────────────────
  const activeRestos = activePartnersInZone.filter((p) => p.category === "Restoran");
  const transitRestos = activeRestos.filter(
    (p) => p.waktu_tempuh_ke_wisata_menit <= LP_CONSTANTS.maxRestaurantTransitMinutes
  );
  const capacityMatchedRestos = transitRestos.filter(
    (p) => p.kapasitas_maksimal >= pax && p.syarat_minimum_order <= maxOrderQty
  );
  const restoPool = (
    capacityMatchedRestos.length > 0 ? capacityMatchedRestos : transitRestos
  )
    .slice()
    .sort((a, b) => a.harga_modal_satuan - b.harga_modal_satuan);
  const chosenRestoPartner = restoPool[0] ?? null;
  const restaurantFallbackUsed = !chosenRestoPartner;
  const cheapestResto = chosenRestoPartner ?? buildFallbackResto(zoneName);
  const restoPoolIds = new Set(restoPool.map((p) => p.id));
  const restaurantCandidates: LpRestaurantCandidate[] = activeRestos
    .slice()
    .sort((a, b) => a.harga_modal_satuan - b.harga_modal_satuan)
    .map((p) => {
      const transitEligible =
        p.waktu_tempuh_ke_wisata_menit <= LP_CONSTANTS.maxRestaurantTransitMinutes;
      const capacityEligible =
        p.kapasitas_maksimal >= pax && p.syarat_minimum_order <= maxOrderQty;
      const inPool = restoPoolIds.has(p.id);
      const selected = chosenRestoPartner?.id === p.id;
      const reasons: string[] = [];
      if (!transitEligible)
        reasons.push(
          `Transit ${p.waktu_tempuh_ke_wisata_menit} mnt > ${LP_CONSTANTS.maxRestaurantTransitMinutes} mnt`
        );
      if (p.kapasitas_maksimal < pax) reasons.push(`Kapasitas ${p.kapasitas_maksimal} < ${pax}`);
      if (p.syarat_minimum_order > maxOrderQty)
        reasons.push(`Min. order ${p.syarat_minimum_order} > ${maxOrderQty}`);
      if (inPool && !selected) reasons.push("Lolos kendala, tarif lebih tinggi");
      return {
        id: p.id,
        name: p.name,
        qualification: p.kualifikasi_standar,
        capacity: p.kapasitas_maksimal,
        minOrder: p.syarat_minimum_order,
        rate: p.harga_modal_satuan,
        transitMinutes: p.waktu_tempuh_ke_wisata_menit,
        transitEligible,
        capacityEligible,
        inPool,
        selected,
        reasons,
      };
    });

  const mealsPerDay = LP_CONSTANTS.mealsPerDay;
  const totalMeals = mealsPerDay * days * pax;
  const totalRestoCost = cheapestResto.harga_modal_satuan * totalMeals;
  const restaurantSelectionMode: LpRecommendation["restaurantSelectionMode"] =
    capacityMatchedRestos.length > 0
      ? "capacity-transit"
      : transitRestos.length > 0
      ? "transit-fallback"
      : "system-fallback";

  // ── 3. ARMADA (alokasi integer) ───────────────────────────────────────
  let bigBusCount = 0;
  let mediumBusCount = 0;
  let hiaceCount = 0;
  let remainder = pax;
  if (remainder >= 100) {
    bigBusCount = Math.floor(remainder / 50);
    remainder = remainder % 50;
  }
  const remainderAfterBigBus = remainder;
  if (remainder >= 30) {
    mediumBusCount = 1;
    remainder = Math.max(0, remainder - 35);
  }
  const remainderAfterMediumBus = remainder;
  if (remainder > 0) {
    hiaceCount = Math.ceil(remainder / 15);
  }

  const { bigBus, mediumBus, hiace } = LP_CONSTANTS.fleet;
  const fleetCostPerDay =
    bigBusCount * bigBus.costPerDay +
    mediumBusCount * mediumBus.costPerDay +
    hiaceCount * hiace.costPerDay;
  const totalFleetCost = fleetCostPerDay * days;
  const fleetSeats =
    bigBusCount * bigBus.seats +
    mediumBusCount * mediumBus.seats +
    hiaceCount * hiace.seats;
  const fleetDescription = [
    bigBusCount > 0 ? `${bigBusCount} Big Bus (50 seat)` : "",
    mediumBusCount > 0 ? `${mediumBusCount} Medium Bus (35 seat)` : "",
    hiaceCount > 0 ? `${hiaceCount} Hiace (15 seat)` : "",
  ]
    .filter(Boolean)
    .join(" + ");
  const idleSeats = Math.max(0, fleetSeats - pax);
  const fleet: LpFleetBreakdown = {
    bigBusCount,
    mediumBusCount,
    hiaceCount,
    bigBusSeats: bigBus.seats,
    mediumBusSeats: mediumBus.seats,
    hiaceSeats: hiace.seats,
    bigBusRate: bigBus.costPerDay,
    mediumBusRate: mediumBus.costPerDay,
    hiaceRate: hiace.costPerDay,
    remainderAfterBigBus,
    remainderAfterMediumBus,
    costPerDay: fleetCostPerDay,
    totalCost: totalFleetCost,
    seats: fleetSeats,
    idleSeats,
    utilizationPct: fleetSeats > 0 ? (pax / fleetSeats) * 100 : 0,
  };

  // ── 4. TIKET & TOUR LEADER ────────────────────────────────────────────
  const ticketCostPerPax = LP_CONSTANTS.ticketCostPerPax;
  const totalTicketCost = ticketCostPerPax * pax;
  const guideRatePerDay = LP_CONSTANTS.guideRatePerDay;
  const totalGuideCost = guideRatePerDay * days;

  // ── 5. TOTAL Z, BASELINE, LABA ────────────────────────────────────────
  const totalLpCost =
    totalHotelCost + totalRestoCost + totalFleetCost + totalTicketCost + totalGuideCost;
  const restaurantWithMarkup =
    totalRestoCost * LP_CONSTANTS.baseline.restaurantMultiplier;
  const fleetWithMarkup = totalFleetCost * LP_CONSTANTS.baseline.fleetMultiplier;
  const baselineCost = Math.round(
    alternativeHotelCost +
      restaurantWithMarkup +
      fleetWithMarkup +
      totalTicketCost +
      totalGuideCost
  );
  const totalSavings = Math.max(0, baselineCost - totalLpCost);
  const savingsPercentage = ((totalSavings / (baselineCost || 1)) * 100).toFixed(1);
  const netProfit = targetRevenue - totalLpCost;
  const profitMarginPercentage = ((netProfit / (targetRevenue || 1)) * 100).toFixed(1);

  // ── 6. PEMERIKSAAN KENDALA (terhadap data mitra saat ini) ─────────────
  const chosenHotelStarOk = chosenHotelPartner
    ? hotelStar === "Bintang 2"
      ? true
      : isHotelStarEligible(chosenHotelPartner.kualifikasi_standar, hotelStar)
    : false;
  const constraints: LpConstraintRow[] = [
    {
      id: "hotel-available",
      label: "Mitra hotel aktif tersedia",
      expression: "|H_pool| ≥ 1",
      detail: hotelFallbackUsed
        ? "0 kandidat lolos; sistem memakai tarif fallback"
        : `${hotelPool.length} kandidat lolos`,
      ok: !hotelFallbackUsed,
    },
    {
      id: "hotel-star",
      label: "Kelas bintang hotel",
      expression:
        hotelStar === "Bintang 2"
          ? "H = Bintang 2 → semua kelas diterima"
          : `bintang(h) ∈ {${hotelStar}, ${hotelStar === "Bintang 3" ? "Bintang 4" : "Bintang 5"}}`,
      detail: `${cheapestHotel.kualifikasi_standar} vs ${hotelStar}`,
      ok: chosenHotelStarOk,
    },
    {
      id: "hotel-capacity",
      label: "Kapasitas hotel",
      expression: "kapasitas(h) ≥ N",
      detail: `${cheapestHotel.kapasitas_maksimal} ≥ ${pax}`,
      ok: cheapestHotel.kapasitas_maksimal >= pax,
    },
    {
      id: "hotel-min-order",
      label: "Minimum order hotel",
      expression: "min_order(h) ≤ N",
      detail: `${cheapestHotel.syarat_minimum_order} ≤ ${maxOrderQty}`,
      ok: cheapestHotel.syarat_minimum_order <= maxOrderQty,
    },
    {
      id: "hotel-zone",
      label: "Zona hotel",
      expression: "zona(h) = zona pesanan",
      detail: hotelFallbackUsed
        ? "fallback tanpa mitra"
        : `${chosenHotelPartner?.zona_wisata ?? "-"}`,
      ok: hotelFallbackUsed ? false : chosenHotelPartner?.zona_wisata === zoneName,
    },
    {
      id: "resto-available",
      label: "Mitra restoran aktif tersedia",
      expression: "|R_pool| ≥ 1",
      detail: restaurantFallbackUsed
        ? "0 kandidat lolos; sistem memakai tarif fallback"
        : `${restoPool.length} kandidat lolos`,
      ok: !restaurantFallbackUsed,
    },
    {
      id: "resto-transit",
      label: "Waktu tempuh restoran",
      expression: "waktu_tempuh(r) ≤ 25 menit",
      detail: `${cheapestResto.waktu_tempuh_ke_wisata_menit} ≤ 25`,
      ok: cheapestResto.waktu_tempuh_ke_wisata_menit <= LP_CONSTANTS.maxRestaurantTransitMinutes,
    },
    {
      id: "resto-capacity",
      label: "Kapasitas restoran",
      expression: "kapasitas(r) ≥ N",
      detail: `${cheapestResto.kapasitas_maksimal} ≥ ${pax}`,
      ok: cheapestResto.kapasitas_maksimal >= pax,
    },
    {
      id: "resto-min-order",
      label: "Minimum order restoran",
      expression: "min_order(r) ≤ N",
      detail: `${cheapestResto.syarat_minimum_order} ≤ ${maxOrderQty}`,
      ok: cheapestResto.syarat_minimum_order <= maxOrderQty,
    },
    {
      id: "resto-zone",
      label: "Zona restoran",
      expression: "zona(r) = zona pesanan",
      detail: restaurantFallbackUsed
        ? "fallback tanpa mitra"
        : `${chosenRestoPartner?.zona_wisata ?? "-"}`,
      ok: restaurantFallbackUsed ? false : chosenRestoPartner?.zona_wisata === zoneName,
    },
    {
      id: "fleet-capacity",
      label: "Kapasitas armada",
      expression: "kapasitas(armada) ≥ N",
      detail: `${fleetSeats} ≥ ${pax} (${fleetSeats - pax} kursi lebih)`,
      ok: fleetSeats >= pax,
    },
  ];
  const allConstraintsSatisfied = constraints.every((c) => c.ok);

  return {
    pax,
    days,
    hotelStar,
    zoneName,
    targetRevenue,
    activePartnerCountInZone: activePartnersInZone.length,
    cheapestHotel,
    totalHotelCost,
    roomsNeeded,
    nights,
    alternativeHotel,
    alternativeHotelCost,
    hotelCandidates,
    hotelFallbackUsed,
    hotelSelectionMode,
    hotelEligibleCount: hotelPool.length,
    cheapestResto,
    totalRestoCost,
    totalMeals,
    mealsPerDay,
    restaurantCandidates,
    restaurantFallbackUsed,
    restaurantSelectionMode,
    restaurantEligibleCount: restoPool.length,
    totalFleetCost,
    fleetDescription,
    fleetSeats,
    fleet,
    ticketCostPerPax,
    totalTicketCost,
    guideRatePerDay,
    totalGuideCost,
    totalLpCost,
    baselineCost,
    baselineDetail: {
      alternativeHotelCost,
      restaurantWithMarkup,
      fleetWithMarkup,
      ticketCost: totalTicketCost,
      guideCost: totalGuideCost,
    },
    totalSavings,
    savingsPercentage,
    netProfit,
    profitMarginPercentage,
    constraints,
    allConstraintsSatisfied,
  };
}

export function computeLpRecommendationForLead(
  lead: CustomerLeadItem | null,
  partners: PartnerItem[],
  zones: ZoneItem[]
): LpRecommendation | null {
  if (!lead) return null;
  return computeLpRecommendation({
    partners,
    pax: lead.pax || 0,
    days: lead.days || 0,
    hotelStar: resolveHotelStar(lead.hotel),
    zoneName: resolveZoneForLead(lead, zones),
    targetRevenue: lead.customerBid || lead.budget || 0,
  });
}

// ── REKONSTRUKSI SNAPSHOT UNTUK PESANAN LP TERKUNCI ─────────────────────

export interface LpLockedSnapshot {
  hotelPartner: PartnerItem | null;
  restaurantPartner: PartnerItem | null;
  roomsNeeded: number;
  nights: number;
  mealsSessions: number;
  totalMeals: number;
  hotelRate: number | null;
  restaurantRate: number | null;
  totalHotelCost: number | null;
  totalRestoCost: number | null;
  bigBusCount: number;
  mediumBusCount: number;
  hiaceCount: number;
  fleetCostPerDay: number;
  totalFleetCost: number;
  fleetSeats: number;
  totalTicketCost: number;
  totalGuideCost: number;
  sum: number | null;
  storedTotal: number | null;
  storedProfit: number | null;
  deltaToStoredTotal: number | null;
  matchesStoredTotal: boolean;
  fleetParsed: boolean;
  issues: string[];
}

function parseIntFromPattern(source: string, pattern: RegExp): number | null {
  const match = source.match(pattern);
  if (!match) return null;
  const parsed = Number(match[1]);
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * Merekonstruksi komponen biaya dari vendor yang tersimpan pada lead terkunci
 * (allocatedVendors) memakai tarif mitra saat ini. Dipakai halaman matematika
 * untuk menjelaskan angka snapshot yang ditampilkan pada pesanan LP terkunci.
 */
export function buildLockedSnapshot(
  lead: CustomerLeadItem,
  partners: PartnerItem[],
  recommendation: LpRecommendation
): LpLockedSnapshot | null {
  const locked = lead.allocatedVendors;
  if (!locked) return null;

  const issues: string[] = [];
  const hotelPartner =
    partners.find((p) => p.category === "Hotel" && p.name === locked.hotel.name) ?? null;
  const restaurantPartner =
    partners.find((p) => p.category === "Restoran" && p.name === locked.restaurant.name) ??
    null;

  if (!hotelPartner) issues.push(`Mitra hotel "${locked.hotel.name}" tidak ditemukan di database.`);
  if (!restaurantPartner)
    issues.push(`Mitra restoran "${locked.restaurant.name}" tidak ditemukan di database.`);

  const roomsNeeded =
    parseIntFromPattern(locked.hotel.roomType, /(\d+)\s*Kamar/i) ??
    recommendation.roomsNeeded;
  const nights = recommendation.nights;
  const mealsSessions =
    parseIntFromPattern(locked.restaurant.menu, /(\d+)\s*x\s*Makan/i) ??
    recommendation.days * LP_CONSTANTS.mealsPerDay;
  const totalMeals = mealsSessions * recommendation.pax;

  const hotelRate = hotelPartner?.harga_modal_satuan ?? null;
  const restaurantRate = restaurantPartner?.harga_modal_satuan ?? null;
  const totalHotelCost =
    hotelRate !== null ? hotelRate * roomsNeeded * nights : null;
  const totalRestoCost =
    restaurantRate !== null ? restaurantRate * totalMeals : null;

  const fleetText = locked.transport.fleet || "";
  const fleetParsed = /(Big Bus|Medium Bus|Hiace)/i.test(fleetText);
  const bigBusCount = parseIntFromPattern(fleetText, /(\d+)\s+Big Bus/i) ?? 0;
  const mediumBusCount = parseIntFromPattern(fleetText, /(\d+)\s+Medium Bus/i) ?? 0;
  const hiaceCount = parseIntFromPattern(fleetText, /(\d+)\s+Hiace/i) ?? 0;
  const { bigBus, mediumBus, hiace } = LP_CONSTANTS.fleet;
  const fleetCostPerDay =
    bigBusCount * bigBus.costPerDay +
    mediumBusCount * mediumBus.costPerDay +
    hiaceCount * hiace.costPerDay;
  const totalFleetCost = fleetCostPerDay * recommendation.days;
  const fleetSeats =
    bigBusCount * bigBus.seats +
    mediumBusCount * mediumBus.seats +
    hiaceCount * hiace.seats;
  if (!fleetParsed) issues.push(`Format armada terkunci tidak dikenali: "${fleetText}".`);

  const totalTicketCost = recommendation.ticketCostPerPax * recommendation.pax;
  const totalGuideCost = recommendation.guideRatePerDay * recommendation.days;

  const sum =
    totalHotelCost !== null && totalRestoCost !== null && fleetParsed
      ? totalHotelCost +
        totalRestoCost +
        totalFleetCost +
        totalTicketCost +
        totalGuideCost
      : null;
  const storedTotal =
    typeof lead.bottomLineCost === "number" && lead.bottomLineCost > 0
      ? lead.bottomLineCost
      : null;
  const storedProfit =
    typeof lead.targetMargin === "number" ? lead.targetMargin : null;
  const deltaToStoredTotal =
    sum !== null && storedTotal !== null ? sum - storedTotal : null;
  const matchesStoredTotal =
    deltaToStoredTotal !== null && Math.abs(deltaToStoredTotal) < 1;

  return {
    hotelPartner,
    restaurantPartner,
    roomsNeeded,
    nights,
    mealsSessions,
    totalMeals,
    hotelRate,
    restaurantRate,
    totalHotelCost,
    totalRestoCost,
    bigBusCount,
    mediumBusCount,
    hiaceCount,
    fleetCostPerDay,
    totalFleetCost,
    fleetSeats,
    totalTicketCost,
    totalGuideCost,
    sum,
    storedTotal,
    storedProfit,
    deltaToStoredTotal,
    matchesStoredTotal,
    fleetParsed,
    issues,
  };
}
