import { z } from "zod";

const LeadStatusEnum = z.enum([
  "baru",
  "negosiasi",
  "menunggu_dp",
  "proses_dss",
  "final_h7",
  "selesai",
]);

const NegotiationMessageSchema = z.object({
  id: z.string(),
  sender: z.enum(["pelanggan", "admin", "sistem_dss"]),
  message: z.string(),
  proposedBid: z.coerce.number().optional(),
  timestamp: z.string(),
});

// Skema Validasi Pengajuan Lead Baru (Kustom Trip B2B & Katalog Ritel)
export const CreateLeadSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(2, "Nama minimal 2 karakter").max(100, "Nama maksimal 100 karakter").trim(),
  institution: z.string().max(120).optional().nullable(),
  phone: z
    .string()
    .min(8, "Nomor telepon minimal 8 digit")
    .max(20, "Nomor telepon maksimal 20 digit")
    .regex(/^[0-9+\s\-()]+$/, "Format nomor telepon tidak valid")
    .trim(),
  destination: z.string().min(2, "Destinasi wajib dipilih").max(80).trim(),
  category: z.string().max(80).default("Company Gathering & Outing"),
  pax: z.coerce.number().int().min(1, "Minimal 1 peserta").max(2000, "Maksimal 2000 peserta"),
  days: z.coerce.number().int().min(1, "Minimal 1 hari").max(30, "Maksimal 30 hari"),
  hotel: z.string().max(80).default("Bintang 3"),
  budget: z.coerce.number().min(0, "Anggaran tidak boleh negatif"),
  customerBid: z.coerce.number().min(0).optional(),
  bottomLineCost: z.coerce.number().min(0).optional(),
  targetMargin: z.coerce.number().optional(),
  hargaPenawaran: z.coerce.number().min(0).optional(),
  hargaBatasBawah: z.coerce.number().min(0).optional(),
  totalModalLP: z.coerce.number().min(0).optional(),
  biayaMarjinal: z.coerce.number().min(0).optional(),
  vendorTidakTersedia: z.array(z.string()).optional(),
  dpAmount: z.coerce.number().min(0).optional(),
  repaymentAmount: z.coerce.number().min(0).optional(),
  isDealApproved: z.boolean().optional(),
  orderTrack: z.enum(["katalog_ritel", "kustom_b2b"]).optional(),
  commandCenterPhase: z
    .enum(["masa_tunggu", "h7_terbuka", "hari_h_berjalan", "selesai_h1"])
    .optional(),
  status: LeadStatusEnum.optional(),
  departureDate: z.string().max(40).optional().nullable(),
  createdAt: z.string().max(40).optional(),
  selectedSpots: z.array(z.string()).default([]),
  notes: z.string().max(500, "Catatan maksimal 500 karakter").optional().nullable(),
  userId: z.string().optional().nullable(),
  userEmail: z.string().optional().nullable(),
  negotiationMessages: z.array(NegotiationMessageSchema).optional(),
});

// Skema Login Admin Internal Gate
export const AdminLoginSchema = z.object({
  employeeId: z.string().min(1, "ID Pegawai wajib diisi").max(50).trim(),
  secretPin: z.string().min(4, "PIN minimal 4 digit").max(20).trim(),
});

// Skema Pembaruan Status / Detail Lead
export const UpdateLeadStatusSchema = z.object({
  id: z.string().min(1, "ID Lead diperlukan"),
  status: LeadStatusEnum.optional(),
  customerBid: z.coerce.number().optional(),
  notes: z.string().max(500).optional(),
  hargaPenawaran: z.coerce.number().min(0).optional(),
  hargaBatasBawah: z.coerce.number().min(0).optional(),
  totalModalLP: z.coerce.number().min(0).optional(),
  biayaMarjinal: z.coerce.number().min(0).optional(),
  vendorTidakTersedia: z.array(z.string()).optional(),
  isRepaymentPaid: z.boolean().optional(),
  negotiationMessages: z.array(NegotiationMessageSchema).optional(),
  componentRatings: z
    .object({
      ratingHotel: z.coerce.number().min(1).max(5).optional(),
      ratingRestoran: z.coerce.number().min(1).max(5).optional(),
      ratingBus: z.coerce.number().min(1).max(5).optional(),
      ratingTourLeader: z.coerce.number().min(1).max(5).optional(),
      ulasan: z.string().max(1000).optional(),
      waktuRating: z.string().optional(),
    })
    .optional(),
});
