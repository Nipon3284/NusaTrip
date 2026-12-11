"use client";

import type { CustomerLeadItem } from "@/lib/data/tour-data";

export type OfficialDocumentType =
  | "spk_kru"
  | "surat_jalan_bus"
  | "voucher_po_mitra"
  | "invoice_lunas"
  | "faktur_pajak"
  | "berita_acara";

function formatRupiah(val?: number): string {
  if (!val) return "Rp 0";
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(val);
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Membuka jendela dokumen resmi siap cetak / simpan sebagai PDF (window.print)
 * tanpa dependensi berat di serverless bundle.
 */
export function openPrintableOfficialDocument(
  lead: CustomerLeadItem,
  docType: OfficialDocumentType
) {
  if (typeof window === "undefined") return;

  const contract = lead.customerBid || lead.budget || 0;
  const dp = lead.dpAmount ?? Math.round(contract * 0.4);
  const pelunasan = lead.repaymentAmount ?? Math.max(0, contract - dp);
  const ppn = Math.round(contract * 0.11);
  const dpp = contract - ppn;
  const todayStr = new Date().toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

  const titles: Record<OfficialDocumentType, { code: string; title: string; subtitle: string }> = {
    spk_kru: {
      code: `SPK-KRU-${lead.id}`,
      title: "SURAT PERINTAH KERJA (SPK) & SERTIFIKASI 4 KRU LAPANGAN",
      subtitle: "Single Source of Truth Operasional NusaTrip & Event Planner",
    },
    surat_jalan_bus: {
      code: `SJ-BUS-${lead.id}`,
      title: "SURAT JALAN ARMADA BUS PARIWISATA",
      subtitle: "Dokumen Penugasan Resmi PO Bus & Jadwal Keberangkatan Rombongan",
    },
    voucher_po_mitra: {
      code: `PO-MITRA-${lead.id}`,
      title: "PURCHASE ORDER (PO) & VOUCHER MITRA HOTEL / RESTORAN",
      subtitle: "Bukti Penguncian Kuota Kamar & Konsumsi Prasmanan Rombongan",
    },
    invoice_lunas: {
      code: `INV-${lead.id}-FINAL`,
      title: "INVOICE PELUNASAN RESMI (100% LUNAS)",
      subtitle: "Bukti Pembayaran Sah Rekening Escrow NusaTrip",
    },
    faktur_pajak: {
      code: `FP-${lead.id}`,
      title: "FAKTUR PAJAK PERTAMBAHAN NILAI (PPN 11%)",
      subtitle: "Dokumen Perpajakan Resmi untuk Pertanggungjawaban Instansi",
    },
    berita_acara: {
      code: `BAP-${lead.id}`,
      title: "BERITA ACARA PENYELESAIAN PERJALANAN (BAP)",
      subtitle: "Laporan Pertanggungjawaban (LPJ) Pelaksanaan Event & Presensi Kru",
    },
  };

  const meta = titles[docType];
  let bodySection = "";

  if (docType === "spk_kru") {
    bodySection = `
      <h3>Penugasan 4 Kru Lapangan Mutlak</h3>
      <table>
        <thead><tr><th>Peran</th><th>Nama Personel</th><th>Lisensi / Sertifikasi</th><th>Status Surat Sehat</th></tr></thead>
        <tbody>
          <tr><td>Tour Leader</td><td>${escapeHtml(lead.assignedCrew?.tourLeader?.name || "Budi Santoso, S.Par")}</td><td>${escapeHtml(lead.assignedCrew?.tourLeader?.license || "HPI Berlisensi")} (${escapeHtml(lead.assignedCrew?.tourLeader?.phone || "-")})</td><td>Terverifikasi</td></tr>
          <tr><td>Tim Dokumentasi</td><td>${escapeHtml(lead.assignedCrew?.documentation?.name || "Reza Mahendra")}</td><td>${escapeHtml(lead.assignedCrew?.documentation?.equip || "Kamera 4K & Drone")}</td><td>Terverifikasi</td></tr>
          <tr><td>Tim Medis</td><td>${escapeHtml(lead.assignedCrew?.medic?.name || "Ns. Maya Indah, S.Kep")}</td><td>${escapeHtml(lead.assignedCrew?.medic?.cert || "K3 Kemenkes & P3K")}</td><td>Terverifikasi</td></tr>
          <tr><td>Pengawas Mutu (QA)</td><td>${escapeHtml(lead.assignedCrew?.supervisor?.name || "Aris Munandar")}</td><td>QA Lapangan (${escapeHtml(lead.assignedCrew?.supervisor?.phone || "-")})</td><td>Terverifikasi</td></tr>
        </tbody>
      </table>
    `;
  } else if (docType === "surat_jalan_bus") {
    bodySection = `
      <h3>Rincian Armada Transportasi</h3>
      <table>
        <tbody>
          <tr><th>PO / Konsorsium Bus</th><td>${escapeHtml(lead.allocatedVendors?.transport?.name || "PO Pariwisata Rekanan NusaTrip")}</td></tr>
          <tr><th>Formasi Armada</th><td>${escapeHtml(lead.allocatedVendors?.transport?.fleet || `${lead.pax} Seat Eksekutif`)}</td></tr>
          <tr><th>Kapasitas Kursi</th><td>${lead.allocatedVendors?.transport?.capacity || lead.pax} Kursi</td></tr>
          <tr><th>Nomor Polisi</th><td>${escapeHtml(lead.allocatedVendors?.transport?.platNo || "Terverifikasi H-7")}</td></tr>
          <tr><th>Titik Kunjungan</th><td>${escapeHtml((lead.selectedSpots || []).join(", ") || lead.destination)}</td></tr>
        </tbody>
      </table>
    `;
  } else if (docType === "voucher_po_mitra") {
    bodySection = `
      <h3>Alokasi Mitra Akomodasi &amp; Konsumsi</h3>
      <table>
        <tbody>
          <tr><th>Hotel Rekanan</th><td>${escapeHtml(lead.allocatedVendors?.hotel?.name || `Setaraf ${lead.hotel}`)} — ${escapeHtml(lead.allocatedVendors?.hotel?.roomType || `${Math.ceil(lead.pax / 2)} Kamar`)}</td></tr>
          <tr><th>Restoran Prasmanan</th><td>${escapeHtml(lead.allocatedVendors?.restaurant?.name || "RM Prasmanan Mitra")} — ${escapeHtml(lead.allocatedVendors?.restaurant?.menu || `${lead.pax} Porsi`)}</td></tr>
          <tr><th>Sentra Oleh-Oleh</th><td>${escapeHtml(lead.allocatedVendors?.souvenir?.name || `Sentra Oleh-Oleh ${lead.destination}`)}</td></tr>
        </tbody>
      </table>
    `;
  } else if (docType === "faktur_pajak") {
    bodySection = `
      <h3>Rincian Dasar Pengenaan Pajak (DPP &amp; PPN 11%)</h3>
      <table>
        <tbody>
          <tr><th>Dasar Pengenaan Pajak (DPP)</th><td>${formatRupiah(dpp)}</td></tr>
          <tr><th>PPN (11%)</th><td>${formatRupiah(ppn)}</td></tr>
          <tr><th>Total Nilai Kontrak Termasuk Pajak</th><td><strong>${formatRupiah(contract)}</strong></td></tr>
        </tbody>
      </table>
    `;
  } else {
    bodySection = `
      <h3>Ringkasan Transaksi &amp; Pelaksanaan</h3>
      <table>
        <tbody>
          <tr><th>Total Nilai Kontrak</th><td><strong>${formatRupiah(contract)}</strong></td></tr>
          <tr><th>Termin DP (40%)</th><td>${formatRupiah(dp)}</td></tr>
          <tr><th>Pelunasan (60%)</th><td>${formatRupiah(pelunasan)} (${lead.isRepaymentPaid || lead.status === "selesai" ? "LUNAS" : "MENUNGGU VERIFIKASI"})</td></tr>
          <tr><th>Kode VIP Clearance</th><td>${escapeHtml(lead.vipClearanceCode || `VIP-${lead.id}`)}</td></tr>
        </tbody>
      </table>
    `;
  }

  const html = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(meta.code)} - NusaTrip</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; margin: 32px; line-height: 1.5; font-size: 13px; }
    .header { border-bottom: 2px solid #4f46e5; padding-bottom: 14px; margin-bottom: 20px; display: flex; justify-content: space-between; align-items: flex-start; }
    .brand { font-size: 20px; font-weight: 800; color: #4f46e5; }
    .code { font-family: monospace; background: #eef2ff; color: #3730a3; padding: 4px 10px; border-radius: 6px; font-weight: 700; font-size: 12px; }
    h2 { margin: 0 0 4px 0; font-size: 16px; }
    h3 { margin: 20px 0 8px 0; font-size: 14px; color: #1e293b; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; }
    th, td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: left; }
    th { background: #f8fafc; font-weight: 600; width: 32%; }
    .footer { margin-top: 36px; display: flex; justify-content: space-between; font-size: 12px; color: #475569; }
    .stamp { border: 2px solid #059669; color: #059669; padding: 6px 12px; border-radius: 8px; font-weight: 800; display: inline-block; margin-top: 8px; }
    @media print { .no-print { display: none; } }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">NusaTrip &amp; Event Planner</div>
      <div style="font-size:11px;color:#64748b;">Platform Agregator Pariwisata &amp; EO Berbasis Riset Operasi</div>
    </div>
    <div style="text-align:right;">
      <div class="code">${escapeHtml(meta.code)}</div>
      <div style="font-size:11px;color:#64748b;margin-top:4px;">Tanggal Terbit: ${escapeHtml(todayStr)}</div>
    </div>
  </div>
  <h2>${escapeHtml(meta.title)}</h2>
  <p style="margin:0 0 16px 0;color:#475569;">${escapeHtml(meta.subtitle)}</p>
  <table>
    <tbody>
      <tr><th>ID Pesanan</th><td>${escapeHtml(lead.id)}</td></tr>
      <tr><th>Pemesan / Instansi</th><td>${escapeHtml(lead.name)} (${escapeHtml(lead.institution || "Rombongan")})</td></tr>
      <tr><th>Destinasi &amp; Kapasitas</th><td>${escapeHtml(lead.destination)} &bull; ${lead.pax} Peserta (${lead.days} Hari)</td></tr>
      <tr><th>Tanggal Keberangkatan</th><td>${escapeHtml(lead.departureDate || "Sesuai Jadwal")}</td></tr>
    </tbody>
  </table>
  ${bodySection}
  <div class="footer">
    <div>
      <div>Disahkan secara digital oleh:</div>
      <div class="stamp">TERVERIFIKASI DIGITAL NUSATRIP</div>
    </div>
    <div style="text-align:right;">
      <button class="no-print" onclick="window.print()" style="padding:8px 16px;background:#4f46e5;color:#fff;border:none;border-radius:8px;font-weight:700;cursor:pointer;">Cetak / Simpan PDF</button>
    </div>
  </div>
</body>
</html>`;

  const printWin = window.open("", "_blank", "width=860,height=720");
  if (!printWin) {
    alert("Popup cetak diblokir peramban. Izinkan popup untuk mengunduh/mencetak dokumen PDF.");
    return;
  }
  printWin.document.open();
  printWin.document.write(html);
  printWin.document.close();
}
