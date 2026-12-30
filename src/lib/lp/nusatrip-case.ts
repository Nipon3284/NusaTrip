/**
 * Mesin perhitungan biaya paket rombongan NusaTrip — Studi Kasus Jawa Tengah
 * ke Jakarta & Bandung (mengikuti `spesifikasi-lp-nusatrip.md`).
 *
 * Model: minimasi Z = bus + hotel_jakarta + hotel_bandung + makan + wisata
 *        + oleh_oleh + kru, dengan setiap kategori diselesaikan bulat (integer)
 *        dan hanya terhubung lewat jumlah Tour Leader yang mengikuti jumlah bus.
 *
 * File ini murni fungsi tanpa dependensi UI/DB agar mudah diuji dan dipakai ulang
 * oleh optimizer, halaman matematis, dan snapshot pesanan LP terkunci.
 */

export type CaseKota = "jakarta" | "bandung";

export interface CaseBus {
  kode: string;
  nama: string;
  K: number;
  S: number;
  tarif: number;
}

export interface CaseHotel {
  kode: string;
  nama: string;
  K: number;
  S: number;
  tarif: number;
  extra_bed: number;
}

export interface CaseResto {
  kode: string;
  nama: string;
  K: number;
  tarif: number;
}

export interface CaseRestoZona {
  zona: string;
  frekuensi: number;
  pilihan: CaseResto[];
}

export interface CaseWisata {
  kode: string;
  nama: string;
  wajib: boolean;
  km: number;
  tarif: number;
}

export interface CaseOlehOleh {
  kode: string;
  nama: string;
  tarif: number;
}

export interface NusatripCaseData {
  bus: CaseBus[];
  hotel: Record<CaseKota, CaseHotel[]>;
  resto: CaseRestoZona[];
  wisata: Record<CaseKota, CaseWisata[]>;
  oleh_oleh: CaseOlehOleh[];
  kru: {
    tour_leader: number;
    kesehatan: number;
    dokumentasi: number;
  };
}

/** Data simulasi Bagian 3 — JANGAN ubah angkanya. */
export const NUSATRIP_CASE_DATA: NusatripCaseData = {
  bus: [
    { kode: "b1", nama: "Big Bus HD (PO Sinar Jaya)", K: 59, S: 5, tarif: 12_600_000 },
    { kode: "b2", nama: "Big Bus SHD (PO Juragan 99)", K: 50, S: 6, tarif: 11_400_000 },
    { kode: "b3", nama: "Big Bus Executive (PO White Horse)", K: 45, S: 5, tarif: 10_500_000 },
    { kode: "b4", nama: "Medium Bus (PO Trac Astra)", K: 31, S: 4, tarif: 7_500_000 },
  ],
  hotel: {
    jakarta: [
      { kode: "hJ1", nama: "Ibis Styles Jakarta Mangga Dua", K: 4, S: 50, tarif: 540_000, extra_bed: 160_000 },
      { kode: "hJ2", nama: "Aston Marina Ancol", K: 4, S: 45, tarif: 620_000, extra_bed: 185_000 },
      { kode: "hJ3", nama: "Favehotel LTC Glodok", K: 3, S: 65, tarif: 460_000, extra_bed: 140_000 },
    ],
    bandung: [
      { kode: "hB1", nama: "Grand Tjokro Premiere", K: 4, S: 50, tarif: 560_000, extra_bed: 170_000 },
      { kode: "hB2", nama: "Vio Hotel Pasteur", K: 4, S: 48, tarif: 490_000, extra_bed: 150_000 },
      { kode: "hB3", nama: "Lembang Asri Resort", K: 4, S: 45, tarif: 520_000, extra_bed: 155_000 },
    ],
  },
  resto: [
    {
      zona: "cirebon",
      frekuensi: 2,
      pilihan: [
        { kode: "rC1", nama: "RM Pringsewu", K: 250, tarif: 42_000 },
        { kode: "rC2", nama: "Empal Gentong H. Apud", K: 200, tarif: 45_000 },
        { kode: "rC3", nama: "Klapa Manis", K: 220, tarif: 48_000 },
      ],
    },
    {
      zona: "jakarta_utara",
      frekuensi: 2,
      pilihan: [
        { kode: "rJ1", nama: "RM Simpang Raya", K: 200, tarif: 45_000 },
        { kode: "rJ2", nama: "Talaga Sampireun", K: 250, tarif: 60_000 },
        { kode: "rJ3", nama: "Bandar Djakarta", K: 300, tarif: 65_000 },
      ],
    },
    {
      zona: "bandung_kota",
      frekuensi: 1,
      pilihan: [
        { kode: "rBK1", nama: "RM Raja Sunda", K: 220, tarif: 46_000 },
        { kode: "rBK2", nama: "RM Ampera", K: 250, tarif: 44_000 },
        { kode: "rBK3", nama: "Sindang Reret Surapati", K: 200, tarif: 52_000 },
      ],
    },
    {
      zona: "lembang",
      frekuensi: 1,
      pilihan: [
        { kode: "rBL1", nama: "Saung Pengkolan", K: 200, tarif: 43_000 },
        { kode: "rBL2", nama: "Sindang Reret Lembang", K: 250, tarif: 50_000 },
        { kode: "rBL3", nama: "Grafika Cikole", K: 250, tarif: 52_000 },
      ],
    },
  ],
  wisata: {
    jakarta: [
      { kode: "wJ0", nama: "Dunia Fantasi Ancol", wajib: true, km: 0, tarif: 215_000 },
      { kode: "wJ1", nama: "Sea World Ancol", wajib: false, km: 0.8, tarif: 95_000 },
      { kode: "wJ2", nama: "Ocean Dream Samudra", wajib: false, km: 1.2, tarif: 85_000 },
      { kode: "wJ3", nama: "Museum Fatahillah (Kota Tua)", wajib: false, km: 4.5, tarif: 15_000 },
      { kode: "wJ4", nama: "Monas", wajib: false, km: 7.8, tarif: 15_000 },
    ],
    bandung: [
      { kode: "wB0", nama: "Floating Market Lembang", wajib: true, km: 0, tarif: 35_000 },
      { kode: "wB1", nama: "The Great Asia Africa", wajib: false, km: 1.5, tarif: 45_000 },
      { kode: "wB2", nama: "Farmhouse Susu Lembang", wajib: false, km: 1.8, tarif: 35_000 },
      { kode: "wB3", nama: "Orchid Forest Cikole", wajib: false, km: 7.2, tarif: 40_000 },
      { kode: "wB4", nama: "Lembang Park & Zoo", wajib: false, km: 6.5, tarif: 55_000 },
    ],
  },
  oleh_oleh: [
    { kode: "o1", nama: "Tahu Susu Lembang", tarif: 0 },
    { kode: "o2", nama: "Kartika Sari", tarif: 0 },
    { kode: "o3", nama: "Ciwalk", tarif: 0 },
  ],
  kru: {
    tour_leader: 1_500_000,
    kesehatan: 1_350_000,
    dokumentasi: 1_500_000,
  },
};

/** Parameter default studi kasus (Bagian 1). */
export const NUSATRIP_CASE_PARAMS = {
  pax: 175,
  siswa: 160,
  guru: 15,
  days: 3,
  nights: 2,
  budget: 280_000_000,
  destination: "Jakarta & Bandung",
  hotel: "Bintang 3",
  category: "Study Tour & Kunjungan Edukasi",
} as const;

/**
 * Aturan penetapan harga (Bagian 2). [ASUMSI] mudah diubah di satu tempat.
 * harga_penawaran = Z x 125/100, harga_batas_bawah = Z x 115/100.
 */
export const NUSATRIP_CASE_PRICING = {
  markupPenawaranPct: 125,
  markupBatasBawahPct: 115,
  minPaxKesehatanDuaTim: 151,
  jumlahKesehatanDiAtasBatas: 2,
  jumlahDokumentasi: 2,
  jumlahWisataTambahanPerKota: 2,
} as const;

/** [ASUMSI] Nilai parameter Bagian 9 yang dipakai untuk demo (mudah diubah). */
export const NUSATRIP_CASE_ASSUMPTIONS = {
  /** Tim kesehatan untuk P <= 150 belum ditentukan; solver mengembalikan TIDAK_LAYAK. */
  statusPaxKecil: "TIDAK_LAYAK" as const,
  alasanPaxKecil: "Jumlah tim kesehatan untuk P <= 150 belum ditentukan (perlu keputusan pemilik proyek)",
  /** Tidak ada batas radius wisata tambahan; dipilih termurah (termasuk Monas 7,8 km). */
  batasRadiusWisataKm: null as number | null,
  /** Harga penawaran di atas anggaran pelanggan: hasil tetap dihitung dan diberi catatan. */
  tolakBilaPenawaranDiAtasAnggaran: false,
  /** Kamar tidak dipisah menurut jenis kelamin / guru-siswa. */
  pisahKamarBerdasarkanGender: false,
  /** Rombongan tidak dipecah ke beberapa resto. */
  bolehPecahResto: false,
  /** Tarif bus hanya berlaku untuk paket 3 hari. */
  durasiDidukungHari: 3,
} as const;

export interface CaseBusChoice {
  kode: string;
  nama: string;
  nBus: number;
  kapasitas: number;
  tarif: number;
  honorTLPerBus: number;
  totalDenganTL: number;
  biayaBus: number;
}

export interface CaseHotelChoice {
  kota: CaseKota;
  kode: string;
  nama: string;
  K: number;
  kamar: number;
  extraBed: number;
  tarif: number;
  extraBedTarif: number;
  biaya: number;
}

export interface CaseRestoChoice {
  zona: string;
  frekuensi: number;
  kode: string;
  nama: string;
  tarif: number;
  kapasitas: number;
  porsi: number;
  biaya: number;
}

export interface CaseWisataChoice {
  kota: CaseKota;
  kode: string;
  nama: string;
  wajib: boolean;
  km: number;
  tarif: number;
  biaya: number;
}

export interface CaseKruChoice {
  jumlahBus: number;
  tourLeader: number;
  kesehatan: number;
  dokumentasi: number;
  biayaTourLeader: number;
  biayaKesehatan: number;
  biayaDokumentasi: number;
  total: number;
}

export interface NusatripCasePilihan {
  bus: CaseBusChoice;
  hotel: { jakarta: CaseHotelChoice; bandung: CaseHotelChoice } & Record<string, CaseHotelChoice>;
  resto: CaseRestoChoice[];
  wisata: CaseWisataChoice[];
  olehOleh: { kode: string; nama: string; tarif: number };
  kru: CaseKruChoice;
}

export interface NusatripCaseRincian {
  bus: number;
  hotelJakarta: number;
  hotelBandung: number;
  makan: number;
  wisata: number;
  olehOleh: number;
  kru: number;
}

export interface NusatripCaseFeasible {
  status: "LAYAK";
  pax: number;
  anggaran: number;
  total_modal: number;
  harga_penawaran: number;
  harga_batas_bawah: number;
  pilihan: NusatripCasePilihan;
  rincian: NusatripCaseRincian;
  catatan: string[];
}

export interface NusatripCaseInfeasible {
  status: "TIDAK_LAYAK";
  pax: number;
  anggaran: number;
  alasan: string;
}

export type NusatripCaseResult = NusatripCaseFeasible | NusatripCaseInfeasible;

export interface NusatripCaseMarginalRow {
  peserta: number;
  totalModal: number | null;
  tambahan: number | null;
  perubahan: string[];
  keterangan: string;
}

export interface CaseBusRelaxRow {
  kode: string;
  nama: string;
  K: number;
  tarif: number;
  S: number;
  perKursi: number;
  bRelaksasi: number;
  nBulat: number;
  stokCukup: boolean;
  biayaBus: number;
  totalDenganTL: number;
  dipilih: boolean;
}

export interface CaseHotelOptionRow {
  kode: string;
  nama: string;
  kamar: number;
  extraBed: number;
  tarif: number;
  extraBedTarif: number;
  biaya: number;
  dipilih: boolean;
}

export interface CaseWisataOptionRow extends CaseWisata {
  kota: CaseKota;
  dipilih: boolean;
  biaya: number;
}

export interface CaseRestoOptionRow extends CaseResto {
  zona: string;
  frekuensi: number;
  kapasitasCukup: boolean;
  dipilih: boolean;
  biaya: number;
}

function rp(n: number): string {
  return "Rp " + Math.round(n).toLocaleString("id-ID");
}

/**
 * Solver utama — terjemahan langsung dari Bagian 6 spesifikasi.
 * Semua kategori dicari solusi bulatnya secara mandiri.
 */
export function solveNusatripCase(
  data: NusatripCaseData,
  pax: number,
  anggaran: number,
  tidakTersedia: readonly string[] = []
): NusatripCaseResult {
  const ok = <T extends { kode: string }>(daftar: T[]): T[] =>
    daftar.filter((v) => !tidakTersedia.includes(v.kode));
  const gagal = (alasan: string): NusatripCaseInfeasible => ({
    status: "TIDAK_LAYAK",
    pax,
    anggaran,
    alasan,
  });

  if (pax <= 0) {
    return gagal("Jumlah peserta harus lebih dari 0");
  }

  // [ASUMSI] Bagian 9 no. 1: tim kesehatan untuk P <= 150 belum ditentukan.
  if (pax <= 150) {
    return gagal(NUSATRIP_CASE_ASSUMPTIONS.alasanPaxKecil);
  }

  const kru = data.kru;

  // ── 1. BUS (seragam, n = ceil(P/K), n <= S) ────────────────────────────
  // Honor TL ikut dibandingkan saat memilih bus, tetapi biaya bus dan TL
  // dilaporkan terpisah pada rincian (sesuai tabel uji 7.1).
  const busCandidates: CaseBusChoice[] = [];
  for (const b of ok(data.bus)) {
    const n = Math.ceil(pax / b.K);
    if (n <= b.S) {
      const totalDenganTL = n * (b.tarif + kru.tour_leader);
      busCandidates.push({
        kode: b.kode,
        nama: b.nama,
        nBus: n,
        kapasitas: b.K,
        tarif: b.tarif,
        honorTLPerBus: kru.tour_leader,
        totalDenganTL,
        biayaBus: n * b.tarif,
      });
    }
  }
  if (busCandidates.length === 0) {
    return gagal("Armada tidak mencukupi");
  }
  const bus = busCandidates.slice().sort((a, b) => {
    if (a.totalDenganTL !== b.totalDenganTL) return a.totalDenganTL - b.totalDenganTL;
    if (a.nBus !== b.nBus) return a.nBus - b.nBus;
    return a.kode.localeCompare(b.kode);
  })[0];

  // ── 2. HOTEL (satu hotel per kota, kamar x K + extra_bed >= P) ─────────
  const hotelChoice: Record<string, CaseHotelChoice> = {};
  for (const kota of Object.keys(data.hotel) as CaseKota[]) {
    const opsi: CaseHotelChoice[] = [];
    for (const h of ok(data.hotel[kota])) {
      for (let kamar = 0; kamar <= h.S; kamar++) {
        const eb = Math.max(0, pax - kamar * h.K);
        if (eb > kamar) continue; // [ASUMSI] maksimal 1 extra bed per kamar
        opsi.push({
          kota,
          kode: h.kode,
          nama: h.nama,
          K: h.K,
          kamar,
          extraBed: eb,
          tarif: h.tarif,
          extraBedTarif: h.extra_bed,
          biaya: kamar * h.tarif + eb * h.extra_bed,
        });
      }
    }
    if (opsi.length === 0) {
      return gagal(`Hotel ${kota} tidak mencukupi`);
    }
    opsi.sort((a, b) => {
      if (a.biaya !== b.biaya) return a.biaya - b.biaya;
      if (a.kamar !== b.kamar) return a.kamar - b.kamar;
      return a.kode.localeCompare(b.kode);
    });
    hotelChoice[kota] = opsi[0];
  }

  // ── 3. RESTO (per zona: kapasitas >= P, tarif termurah) ────────────────
  const restoChoice: CaseRestoChoice[] = [];
  for (const z of data.resto) {
    const muat = ok(z.pilihan).filter((r) => r.K >= pax);
    if (muat.length === 0) {
      return gagal(`Resto ${z.zona} tidak mencukupi`);
    }
    const r = muat.slice().sort((a, b) => a.tarif - b.tarif)[0];
    const porsi = pax * z.frekuensi;
    restoChoice.push({
      zona: z.zona,
      frekuensi: z.frekuensi,
      kode: r.kode,
      nama: r.nama,
      tarif: r.tarif,
      kapasitas: r.K,
      porsi,
      biaya: r.tarif * porsi,
    });
  }

  // ── 4. WISATA (wajib + 2 tambahan termurah per kota, lalu x P) ─────────
  const wisataChoice: CaseWisataChoice[] = [];
  const jumlahTambahan = NUSATRIP_CASE_PRICING.jumlahWisataTambahanPerKota;
  for (const kota of Object.keys(data.wisata) as CaseKota[]) {
    const daftar = data.wisata[kota];
    const wajib = daftar.filter((w) => w.wajib);
    if (ok(wajib).length < wajib.length) {
      return gagal(`Wisata wajib ${kota} tidak tersedia`);
    }
    const kandidatTambahan = ok(daftar.filter((w) => !w.wajib))
      .filter((w) => {
        const batas = NUSATRIP_CASE_ASSUMPTIONS.batasRadiusWisataKm;
        return batas === null || w.km <= batas;
      })
      .slice()
      .sort((a, b) => a.tarif - b.tarif);
    const tambahan = kandidatTambahan.slice(0, jumlahTambahan);
    if (tambahan.length < jumlahTambahan) {
      return gagal(`Wisata tambahan ${kota} kurang`);
    }
    for (const w of [...wajib, ...tambahan]) {
      wisataChoice.push({
        kota,
        kode: w.kode,
        nama: w.nama,
        wajib: w.wajib,
        km: w.km,
        tarif: w.tarif,
        biaya: w.tarif * pax,
      });
    }
  }

  // ── 5. OLEH-OLEH (tarif termurah; seri -> urutan kode pertama) ─────────
  const toko = ok(data.oleh_oleh);
  if (toko.length === 0) {
    return gagal("Pusat oleh-oleh tidak tersedia");
  }
  const o = toko.slice().sort((a, b) => a.tarif - b.tarif)[0];

  // ── 6. KRU (TL = jumlah bus; kesehatan 2; dokumentasi 2) ───────────────
  const jumlahBus = bus.nBus;
  const jumlahKesehatan =
    pax >= NUSATRIP_CASE_PRICING.minPaxKesehatanDuaTim
      ? NUSATRIP_CASE_PRICING.jumlahKesehatanDiAtasBatas
      : 0;
  const jumlahDokumentasi = NUSATRIP_CASE_PRICING.jumlahDokumentasi;
  const kruChoice: CaseKruChoice = {
    jumlahBus,
    tourLeader: jumlahBus,
    kesehatan: jumlahKesehatan,
    dokumentasi: jumlahDokumentasi,
    biayaTourLeader: jumlahBus * kru.tour_leader,
    biayaKesehatan: jumlahKesehatan * kru.kesehatan,
    biayaDokumentasi: jumlahDokumentasi * kru.dokumentasi,
    total:
      jumlahBus * kru.tour_leader +
      jumlahKesehatan * kru.kesehatan +
      jumlahDokumentasi * kru.dokumentasi,
  };

  const rincian: NusatripCaseRincian = {
    bus: bus.biayaBus,
    hotelJakarta: hotelChoice.jakarta?.biaya ?? 0,
    hotelBandung: hotelChoice.bandung?.biaya ?? 0,
    makan: restoChoice.reduce((acc, r) => acc + r.biaya, 0),
    wisata: wisataChoice.reduce((acc, w) => acc + w.biaya, 0),
    olehOleh: o.tarif,
    kru: kruChoice.total,
  };

  const Z =
    rincian.bus +
    rincian.hotelJakarta +
    rincian.hotelBandung +
    rincian.makan +
    rincian.wisata +
    rincian.olehOleh +
    rincian.kru;

  const catatan: string[] = [];
  if (pax < NUSATRIP_CASE_PRICING.minPaxKesehatanDuaTim) {
    catatan.push(
      `[ASUMSI] Tim kesehatan untuk P=${pax} (<=150) mengikuti aturan demo ${jumlahKesehatan} tim; perlu keputusan pemilik proyek.`
    );
  }

  if (Z > anggaran) {
    return gagal("Anggaran tidak cukup");
  }

  const harga_penawaran = Math.floor((Z * NUSATRIP_CASE_PRICING.markupPenawaranPct) / 100);
  const harga_batas_bawah = Math.floor((Z * NUSATRIP_CASE_PRICING.markupBatasBawahPct) / 100);
  if (harga_penawaran > anggaran) {
    catatan.push(
      `Harga penawaran (${rp(harga_penawaran)}) melebihi anggaran pelanggan (${rp(anggaran)}); hasil tetap dihitung sesuai [ASUMSI].`
    );
  }

  return {
    status: "LAYAK",
    pax,
    anggaran,
    total_modal: Z,
    harga_penawaran,
    harga_batas_bawah,
    pilihan: {
      bus,
      hotel: hotelChoice as NusatripCasePilihan["hotel"],
      resto: restoChoice,
      wisata: wisataChoice,
      olehOleh: { kode: o.kode, nama: o.nama, tarif: o.tarif },
      kru: kruChoice,
    },
    rincian,
    catatan,
  };
}

/**
 * Biaya marjinal: Z(P+1) - Z(P) dihitung dengan menjalankan ulang solver
 * untuk beberapa peserta berikutnya.
 */
export function computeNusatripMarginal(
  data: NusatripCaseData,
  pax: number,
  anggaran: number,
  langkah = 3,
  tidakTersedia: readonly string[] = []
): NusatripCaseMarginalRow[] {
  const rows: NusatripCaseMarginalRow[] = [];
  let prev = solveNusatripCase(data, pax, anggaran, tidakTersedia);
  let prevTotal = prev.status === "LAYAK" ? prev.total_modal : null;
  for (let i = 1; i <= langkah; i++) {
    const nextPax = pax + i;
    const next = solveNusatripCase(data, nextPax, anggaran, tidakTersedia);
    if (next.status !== "LAYAK") {
      rows.push({
        peserta: nextPax,
        totalModal: null,
        tambahan: null,
        perubahan: [],
        keterangan: `TIDAK_LAYAK: ${next.alasan}`,
      });
      prev = next;
      prevTotal = null;
      continue;
    }
    const tambahan = prevTotal === null ? null : next.total_modal - prevTotal;
    const perubahan: string[] = [];
    if (prev.status === "LAYAK") {
      const a = prev.pilihan;
      const b = next.pilihan;
      if (a.bus.kode !== b.bus.kode || a.bus.nBus !== b.bus.nBus) {
        perubahan.push(`Armada ${a.bus.nBus} x ${a.bus.kode} → ${b.bus.nBus} x ${b.bus.kode}`);
      }
      for (const kota of ["jakarta", "bandung"] as CaseKota[]) {
        const ha = a.hotel[kota];
        const hb = b.hotel[kota];
        if (ha.kamar !== hb.kamar || ha.extraBed !== hb.extraBed) {
          perubahan.push(
            `Hotel ${CASE_LABELS.kota[kota]}: ${ha.kamar} kamar + ${ha.extraBed} extra bed → ${hb.kamar} kamar + ${hb.extraBed} extra bed`
          );
        }
      }
      if (a.kru.kesehatan !== b.kru.kesehatan) {
        perubahan.push(`Tim kesehatan ${a.kru.kesehatan} → ${b.kru.kesehatan}`);
      }
    }
    rows.push({
      peserta: nextPax,
      totalModal: next.total_modal,
      tambahan,
      perubahan,
      keterangan: perubahan.length > 0 ? perubahan.join("; ") : "Armada, kamar, dan kru tetap",
    });
    prev = next;
    prevTotal = next.total_modal;
  }
  return rows;
}

/** Semua kandidat kamar + extra bed yang valid (extra bed <= kamar) untuk satu hotel. */
export function buildHotelOptionRows(
  hotel: CaseHotel,
  pax: number
): CaseHotelOptionRow[] {
  const rows: CaseHotelOptionRow[] = [];
  for (let kamar = 0; kamar <= hotel.S; kamar++) {
    const eb = Math.max(0, pax - kamar * hotel.K);
    if (eb > kamar) continue;
    rows.push({
      kode: hotel.kode,
      nama: hotel.nama,
      kamar,
      extraBed: eb,
      tarif: hotel.tarif,
      extraBedTarif: hotel.extra_bed,
      biaya: kamar * hotel.tarif + eb * hotel.extra_bed,
      dipilih: false,
    });
  }
  return rows;
}

/** Langkah Smart Rounding hotel: 3 kandidat terdekat di sekitar titik relaksasi P/K. */
export function buildHotelRoundingRows(
  hotel: CaseHotel,
  pax: number
): CaseHotelOptionRow[] {
  const hRelaksasi = pax / hotel.K;
  const valid = buildHotelOptionRows(hotel, pax);
  // Ambil 3 kandidat valid dengan kamar terbesar di bawah/atas titik relaksasi:
  // floor(h)-1, floor(h), ceil(h) (mis. 43+3, 44 kamar, 45 kamar untuk h=43,75).
  const targetBawah = Math.max(0, Math.floor(hRelaksasi) - 1);
  const picked = valid
    .filter((r) => r.kamar >= targetBawah && r.kamar <= Math.ceil(hRelaksasi))
    .sort((a, b) => b.kamar - a.kamar)
    .slice(0, 3);
  if (picked.length >= 3) return picked;
  const rest = valid
    .filter((r) => !picked.some((p) => p.kamar === r.kamar))
    .sort((a, b) => a.kamar - b.kamar);
  return [...picked, ...rest].slice(0, 3).sort((a, b) => b.kamar - a.kamar);
}

/** Label opsi hotel untuk tabel perbandingan (mis. "43 kamar + 3 extra bed"). */
export function labelHotelOption(row: CaseHotelOptionRow): string {
  return `${row.kamar} kamar + ${row.extraBed} extra bed`;
}

/** Langkah LP untuk bus: harga per kursi, nilai relaksasi b = P/K, dan smart rounding ceil. */
export function buildBusRelaxationRows(
  data: NusatripCaseData,
  pax: number,
  terpilihKode?: string
): CaseBusRelaxRow[] {
  const hl = data.kru.tour_leader;
  const rows: CaseBusRelaxRow[] = data.bus.map((b) => {
    const nBulat = Math.ceil(pax / b.K);
    return {
      kode: b.kode,
      nama: b.nama,
      K: b.K,
      tarif: b.tarif,
      S: b.S,
      perKursi: b.tarif / b.K,
      bRelaksasi: pax / b.K,
      nBulat,
      stokCukup: nBulat <= b.S,
      biayaBus: nBulat * b.tarif,
      totalDenganTL: nBulat * (b.tarif + hl),
      dipilih: terpilihKode === b.kode,
    };
  });
  rows.sort((a, b) => a.perKursi - b.perKursi);
  return rows;
}

/** Semua opsi resto per zona beserta penanda lolos kapasitas & terpilih. */
export function buildRestoOptionRows(
  data: NusatripCaseData,
  pax: number,
  terpilih: readonly string[] = []
): CaseRestoOptionRow[] {
  const rows: CaseRestoOptionRow[] = [];
  for (const z of data.resto) {
    const muat = z.pilihan.filter((r) => r.K >= pax);
    const cheapest = muat.slice().sort((a, b) => a.tarif - b.tarif)[0];
    for (const r of z.pilihan) {
      rows.push({
        ...r,
        zona: z.zona,
        frekuensi: z.frekuensi,
        kapasitasCukup: r.K >= pax,
        dipilih: cheapest?.kode === r.kode && (terpilih.length === 0 || terpilih.includes(r.kode)),
        biaya: r.tarif * pax * z.frekuensi,
      });
    }
  }
  return rows;
}

/** Semua opsi wisata per kota dengan penanda terpilih (wajib + 2 tambahan termurah). */
export function buildWisataOptionRows(
  data: NusatripCaseData,
  pax: number,
  terpilih: readonly string[] = []
): CaseWisataOptionRow[] {
  const rows: CaseWisataOptionRow[] = [];
  for (const kota of Object.keys(data.wisata) as CaseKota[]) {
    const daftar = data.wisata[kota];
    const wajib = daftar.filter((w) => w.wajib);
    const tambahan = daftar
      .filter((w) => !w.wajib)
      .slice()
      .sort((a, b) => a.tarif - b.tarif)
      .slice(0, NUSATRIP_CASE_PRICING.jumlahWisataTambahanPerKota);
    const chosen = new Set([...wajib, ...tambahan].map((w) => w.kode));
    for (const w of daftar) {
      rows.push({
        ...w,
        kota,
        dipilih:
          terpilih.length === 0 ? chosen.has(w.kode) : terpilih.includes(w.kode),
        biaya: w.tarif * pax,
      });
    }
  }
  return rows;
} 


/** Ringkasan aturan LP relaksasi (hanya penjelasan, bukan solusi akhir). */
export function computeRelaxationNotes(data: NusatripCaseData, pax: number) {
  const biayaPerKursi = data.bus
    .map((b) => ({
      kode: b.kode,
      nama: b.nama,
      tarif: b.tarif,
      K: b.K,
      perKursi: b.tarif / b.K,
      busRelaksasi: pax / b.K,
    }))
    .sort((a, b) => a.perKursi - b.perKursi);

  const hotelRelaksasi: Record<string, { kode: string; kamarRelaksasi: number; K: number }> = {};
  for (const kota of Object.keys(data.hotel) as CaseKota[]) {
    const daftar = data.hotel[kota];
    const termurahPerKamar = daftar
      .slice()
      .sort((a, b) => a.tarif / a.K - b.tarif / b.K)[0];
    hotelRelaksasi[kota] = {
      kode: termurahPerKamar.kode,
      kamarRelaksasi: pax / termurahPerKamar.K,
      K: termurahPerKamar.K,
    };
  }
  return { biayaPerKursi, hotelRelaksasi };
}

/** Peta label kota/zona untuk tampilan matematis. */
export const CASE_LABELS = {
  kota: { jakarta: "Jakarta", bandung: "Bandung" } as Record<string, string>,
  zona: {
    cirebon: "Cirebon",
    jakarta_utara: "Jakarta Utara",
    bandung_kota: "Bandung Kota",
    lembang: "Lembang",
  } as Record<string, string>,
} as const;
