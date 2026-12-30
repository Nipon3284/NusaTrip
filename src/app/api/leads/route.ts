import crypto from "crypto";
import { NextResponse } from "next/server";
import { type CustomerLeadItem } from "@/lib/data/tour-data";
import { checkAdminSession, getCustomerSession } from "@/lib/auth/session";
import { isSupabaseServerConfigured } from "@/lib/supabase/server";
import {
  getDbLeads,
  getDbLeadById,
  getDbLeadsByCustomer,
  insertDbLead,
  updateDbLead,
  saveDbLeadsBulk,
} from "@/lib/supabase/db";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limiter";
import { CreateLeadSchema, UpdateLeadStatusSchema } from "@/lib/security/schemas";

let memoryLeads: CustomerLeadItem[] | null = null;

function isUnmaskedPhase(lead: CustomerLeadItem): boolean {
  if (lead.status === "final_h7" || lead.status === "selesai") return true;
  if (lead.commandCenterPhase === "h7_terbuka" || lead.commandCenterPhase === "hari_h_berjalan" || lead.commandCenterPhase === "selesai_h1") {
    return true;
  }
  if (lead.departureDate && (lead.status === "proses_dss")) {
    const dep = new Date(lead.departureDate);
    if (!Number.isNaN(dep.getTime())) {
      const diffDays = Math.ceil((dep.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
      if (diffDays <= 7) return true;
    }
  }
  return false;
}

function sanitizePublicLead(lead: CustomerLeadItem): CustomerLeadItem {
  const {
    bottomLineCost: _cost,
    targetMargin: _margin,
    hargaPenawaran: _penawaran,
    hargaBatasBawah: _batasBawah,
    totalModalLP: _modal,
    biayaMarjinal: _marginal,
    vendorTidakTersedia: _unavailable,
    ...safeLead
  } = lead;

  // Proteksi Blind Vendor di sisi server: samarkan identitas vendor & kru sebelum H-7
  if (!isUnmaskedPhase(lead)) {
    const {
      allocatedVendors: _vendors,
      assignedCrew: _crew,
      vipClearanceCode: _vip,
      webBeacon: _beacon,
      ...blindLead
    } = safeLead;
    return blindLead;
  }

  return safeLead;
}

function isLeadOwnedByCustomer(
  lead: CustomerLeadItem,
  customer: { email: string; userId: string }
): boolean {
  const leadEmail = (lead.userEmail || "").trim().toLowerCase();
  const leadUid = (lead.userId || "").trim().toLowerCase();
  const custEmail = customer.email.trim().toLowerCase();
  const custUid = customer.userId.trim().toLowerCase();
  return Boolean((leadEmail && leadEmail === custEmail) || (leadUid && leadUid === custUid));
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const lookupId = searchParams.get("id")?.trim();
  const email = searchParams.get("email")?.trim();
  const userId = searchParams.get("userId")?.trim();
  const isAdmin = await checkAdminSession();
  const customerSession = isAdmin ? null : await getCustomerSession();

  try {
    // 1. Lookup pesanan spesifik berdasarkan Order / Lead ID
    if (lookupId) {
      if (!isAdmin && !customerSession) {
        return NextResponse.json({ error: "Silakan login untuk melacak pesanan." }, { status: 401 });
      }

      let found = await getDbLeadById(lookupId);
      if (!found && memoryLeads) {
        found = memoryLeads.find((l) => l.id.toLowerCase() === lookupId.toLowerCase()) || null;
      }
      if (!found) {
        return NextResponse.json(
          { error: `Nomor pesanan "${lookupId}" tidak ditemukan.` },
          { status: 404 }
        );
      }

      if (!isAdmin && customerSession && !isLeadOwnedByCustomer(found, customerSession)) {
        return NextResponse.json(
          { error: "Anda tidak memiliki akses ke nomor pesanan ini." },
          { status: 403 }
        );
      }

      return NextResponse.json(
        { lead: isAdmin ? found : sanitizePublicLead(found) },
        { headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
      );
    }

    // 2. Lookup daftar pesanan milik akun pelanggan (wajib sesi pelanggan terverifikasi atau Admin)
    if (email || userId) {
      if (!isAdmin && !customerSession) {
        return NextResponse.json({ error: "Akses tidak diizinkan" }, { status: 401 });
      }

      const targetEmail = isAdmin ? email || undefined : customerSession!.email;
      const targetUserId = isAdmin ? userId || undefined : customerSession!.userId;

      let customerLeads = await getDbLeadsByCustomer({
        email: targetEmail,
        userId: targetUserId,
      });
      if (customerLeads.length === 0 && memoryLeads) {
        const normEmail = (targetEmail || "").toLowerCase();
        const normUid = (targetUserId || "").toLowerCase();
        customerLeads = memoryLeads.filter((l) => {
          const le = (l.userEmail || "").toLowerCase();
          const lu = (l.userId || "").toLowerCase();
          return (normEmail && le === normEmail) || (normUid && lu === normUid);
        });
      }
      return NextResponse.json(
        { leads: isAdmin ? customerLeads : customerLeads.map(sanitizePublicLead) },
        { headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
      );
    }

    // 3. Daftar seluruh leads CRM hanya untuk admin terautentikasi
    if (!isAdmin) {
      return NextResponse.json({ error: "Akses tidak diizinkan" }, { status: 401 });
    }

    const freshDbLeads = await getDbLeads();
    if (freshDbLeads && Array.isArray(freshDbLeads)) {
      memoryLeads = freshDbLeads;
    } else if (!memoryLeads) {
      memoryLeads = [];
    }

    return NextResponse.json(
      { leads: memoryLeads },
      {
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate",
        },
      }
    );
  } catch {
    return NextResponse.json({ error: "Gagal memuat data leads" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const clientIp = getClientIp(request);
    const rateCheck = checkRateLimit(`leads:${clientIp}`, { limit: 10, windowMs: 60000 });
    if (!rateCheck.allowed) {
      return NextResponse.json(
        {
          error: `Terlalu banyak permintaan pengajuan. Silakan tunggu ${rateCheck.resetSeconds} detik.`,
        },
        { status: 429 }
      );
    }

    const isAdmin = await checkAdminSession();
    const customerSession = isAdmin ? null : await getCustomerSession();

    if (!isAdmin && !customerSession) {
      return NextResponse.json(
        { error: "Silakan masuk akun pelanggan terlebih dahulu untuk mengajukan pesanan." },
        { status: 401 }
      );
    }

    const rawBody = await request.json();
    const parseResult = CreateLeadSchema.safeParse(rawBody);
    if (!parseResult.success) {
      const firstError = parseResult.error.issues[0]?.message || "Format data tidak valid";
      return NextResponse.json({ error: firstError }, { status: 400 });
    }

    const data = parseResult.data;
    const now = new Date();
    const timeStr =
      data.createdAt ||
      `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")} WIB`;

    const estCostPerPax = data.days * 380000;
    const estTransport = data.days * 5500000;
    const fallbackBottomLine = Math.round(estCostPerPax * data.pax + estTransport);
    const bottomLineCost =
      isAdmin && typeof data.bottomLineCost === "number" && data.bottomLineCost > 0
        ? data.bottomLineCost
        : fallbackBottomLine;
    const parsedBudget = data.budget > 0 ? data.budget : Math.round(bottomLineCost * 1.25);
    const customerBid =
      typeof data.customerBid === "number" && data.customerBid > 0
        ? data.customerBid
        : parsedBudget;
    const targetMargin =
      isAdmin && typeof data.targetMargin === "number"
        ? data.targetMargin
        : Math.round(bottomLineCost * 0.22);

    // ID Pesanan berentropi tinggi agar tidak mudah dienumerasi
    const secureSuffix = crypto.randomBytes(4).toString("hex").toUpperCase();
    const generatedId =
      data.orderTrack === "katalog_ritel"
        ? `ORD-${secureSuffix}`
        : `NT-${secureSuffix}`;

    // Pengajuan B2B dari pelanggan tidak boleh langsung bypass ke isDealApproved = true
    const resolvedStatus = isAdmin
      ? data.status || "baru"
      : data.orderTrack === "katalog_ritel"
      ? "menunggu_dp"
      : "negosiasi";

    const newLead: CustomerLeadItem = {
      id: isAdmin && data.id ? data.id : generatedId,
      name: data.name,
      institution: data.institution || undefined,
      phone: data.phone,
      destination: data.destination,
      category: data.category,
      pax: data.pax,
      days: data.days,
      hotel: data.hotel,
      budget: parsedBudget,
      customerBid,
      bottomLineCost,
      targetMargin,
      ...(isAdmin
        ? {
            ...(typeof data.hargaPenawaran === "number" ? { hargaPenawaran: data.hargaPenawaran } : {}),
            ...(typeof data.hargaBatasBawah === "number" ? { hargaBatasBawah: data.hargaBatasBawah } : {}),
            ...(typeof data.totalModalLP === "number" ? { totalModalLP: data.totalModalLP } : {}),
            ...(typeof data.biayaMarjinal === "number" ? { biayaMarjinal: data.biayaMarjinal } : {}),
            ...(Array.isArray(data.vendorTidakTersedia)
              ? { vendorTidakTersedia: data.vendorTidakTersedia }
              : {}),
          }
        : {}),
      dpAmount: Math.round(parsedBudget * 0.4),
      repaymentAmount: parsedBudget - Math.round(parsedBudget * 0.4),
      isDealApproved: isAdmin ? Boolean(data.isDealApproved) : data.orderTrack === "katalog_ritel",
      orderTrack: data.orderTrack || "kustom_b2b",
      commandCenterPhase: "masa_tunggu",
      departureDate: data.departureDate || undefined,
      selectedSpots: data.selectedSpots,
      notes: data.notes || "",
      createdAt: timeStr,
      status: resolvedStatus,
      userId: isAdmin ? data.userId || undefined : customerSession!.userId,
      userEmail: isAdmin ? data.userEmail || undefined : customerSession!.email,
      negotiationMessages: data.negotiationMessages,
      pettyCashInitial: 1500000,
      fieldExpenses: [],
    };

    const dbSaved = await insertDbLead(newLead);
    if (isSupabaseServerConfigured() && !dbSaved) {
      return NextResponse.json(
        { error: "Gagal menyimpan pesanan ke database Supabase. Silakan coba lagi." },
        { status: 500 }
      );
    }

    if (!memoryLeads) {
      memoryLeads = await getDbLeads();
    }
    memoryLeads = [newLead, ...memoryLeads.filter((item) => item.id !== newLead.id)];

    return NextResponse.json({
      success: true,
      lead: isAdmin ? newLead : sanitizePublicLead(newLead),
    });
  } catch {
    return NextResponse.json({ error: "Gagal memproses data" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const isAdmin = await checkAdminSession();
    const customerSession = isAdmin ? null : await getCustomerSession();

    if (!isAdmin && !customerSession) {
      return NextResponse.json({ error: "Akses tidak diizinkan" }, { status: 401 });
    }

    const rawBody = await request.json();
    const parseResult = UpdateLeadStatusSchema.safeParse(rawBody);
    if (!parseResult.success) {
      return NextResponse.json({ error: "Parameter pembaruan tidak valid" }, { status: 400 });
    }

    const { id, status, customerBid, notes, isRepaymentPaid, negotiationMessages, componentRatings } =
      parseResult.data;

    // Verifikasi kepemilikan untuk pelanggan (cegah IDOR)
    if (!isAdmin && customerSession) {
      let existing = await getDbLeadById(id);
      if (!existing && memoryLeads) {
        existing = memoryLeads.find((l) => l.id === id) || null;
      }
      if (!existing) {
        return NextResponse.json({ error: "Pesanan tidak ditemukan" }, { status: 404 });
      }
      if (!isLeadOwnedByCustomer(existing, customerSession)) {
        return NextResponse.json({ error: "Akses ditolak untuk pesanan ini" }, { status: 403 });
      }
    }

    // Pelanggan TIDAK BOLEH mengubah status pembayaran (isRepaymentPaid) atau status pesanan
    const updates: Partial<CustomerLeadItem> = isAdmin
      ? {
          ...(status ? { status } : {}),
          ...(customerBid !== undefined ? { customerBid } : {}),
          ...(notes !== undefined ? { notes } : {}),
          ...(isRepaymentPaid !== undefined ? { isRepaymentPaid } : {}),
          ...(negotiationMessages !== undefined ? { negotiationMessages } : {}),
          ...(componentRatings !== undefined ? { componentRatings } : {}),
          ...(rawBody.bottomLineCost !== undefined ? { bottomLineCost: Number(rawBody.bottomLineCost) } : {}),
          ...(rawBody.targetMargin !== undefined ? { targetMargin: Number(rawBody.targetMargin) } : {}),
          ...(rawBody.hargaPenawaran !== undefined ? { hargaPenawaran: Number(rawBody.hargaPenawaran) } : {}),
          ...(rawBody.hargaBatasBawah !== undefined ? { hargaBatasBawah: Number(rawBody.hargaBatasBawah) } : {}),
          ...(rawBody.totalModalLP !== undefined ? { totalModalLP: Number(rawBody.totalModalLP) } : {}),
          ...(rawBody.biayaMarjinal !== undefined ? { biayaMarjinal: Number(rawBody.biayaMarjinal) } : {}),
          ...(Array.isArray(rawBody.vendorTidakTersedia)
            ? { vendorTidakTersedia: rawBody.vendorTidakTersedia.map((v: unknown) => String(v)) }
            : {}),
          ...(rawBody.dpAmount !== undefined ? { dpAmount: Number(rawBody.dpAmount) } : {}),
          ...(rawBody.repaymentAmount !== undefined ? { repaymentAmount: Number(rawBody.repaymentAmount) } : {}),
          ...(rawBody.isDealApproved !== undefined ? { isDealApproved: Boolean(rawBody.isDealApproved) } : {}),
          ...(rawBody.counterOffer !== undefined ? { counterOffer: String(rawBody.counterOffer) } : {}),
          ...(rawBody.allocatedVendors !== undefined ? { allocatedVendors: rawBody.allocatedVendors } : {}),
          ...(rawBody.assignedCrew !== undefined ? { assignedCrew: rawBody.assignedCrew } : {}),
          ...(rawBody.webBeacon !== undefined ? { webBeacon: rawBody.webBeacon } : {}),
          ...(rawBody.fieldExpenses !== undefined ? { fieldExpenses: rawBody.fieldExpenses } : {}),
          ...(rawBody.commandCenterPhase !== undefined ? { commandCenterPhase: rawBody.commandCenterPhase } : {}),
          ...(rawBody.vipClearanceCode !== undefined ? { vipClearanceCode: String(rawBody.vipClearanceCode) } : {}),
        }
      : {
          ...(customerBid !== undefined ? { customerBid } : {}),
          ...(negotiationMessages !== undefined ? { negotiationMessages } : {}),
          ...(componentRatings !== undefined ? { componentRatings } : {}),
        };

    if (!isAdmin && Object.keys(updates).length === 0) {
      return NextResponse.json({ error: "Akses tidak diizinkan" }, { status: 403 });
    }

    const updatedInDb = await updateDbLead(id, updates);

    if (!memoryLeads) {
      memoryLeads = await getDbLeads();
    }
    memoryLeads = memoryLeads.map((l) => {
      if (l.id === id) {
        return updatedInDb || { ...l, ...updates };
      }
      return l;
    });

    return NextResponse.json({
      success: true,
      lead: updatedInDb ? (isAdmin ? updatedInDb : sanitizePublicLead(updatedInDb)) : undefined,
    });
  } catch {
    return NextResponse.json({ error: "Gagal memperbarui data lead" }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const isAdmin = await checkAdminSession();
    if (!isAdmin) {
      return NextResponse.json({ error: "Akses tidak diizinkan" }, { status: 401 });
    }

    const body = await request.json();
    if (body && Array.isArray(body.leads)) {
      memoryLeads = body.leads;
      await saveDbLeadsBulk(body.leads);
      return NextResponse.json({ success: true, count: body.leads.length });
    }
    return NextResponse.json({ error: "Format data leads tidak valid" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Gagal sinkronisasi data" }, { status: 500 });
  }
}
