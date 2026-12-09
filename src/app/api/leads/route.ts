import { NextResponse } from "next/server";
import { type CustomerLeadItem } from "@/lib/data/tour-data";
import { checkAdminSession } from "@/lib/auth/session";
import { isSupabaseConfigured } from "@/lib/supabase/client";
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

function sanitizePublicLead(lead: CustomerLeadItem): CustomerLeadItem {
  const { bottomLineCost: _cost, targetMargin: _margin, ...safeLead } = lead;
  return safeLead;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const lookupId = searchParams.get("id")?.trim();
  const email = searchParams.get("email")?.trim();
  const userId = searchParams.get("userId")?.trim();
  const isAdmin = await checkAdminSession();

  try {
    // 1. Lookup pesanan spesifik berdasarkan Order / Lead ID (halaman Lacak Pesanan)
    if (lookupId) {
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
      return NextResponse.json(
        { lead: isAdmin ? found : sanitizePublicLead(found) },
        { headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
      );
    }

    // 2. Lookup daftar pesanan milik akun pelanggan (halaman Dasbor Pelanggan)
    if (email || userId) {
      let customerLeads = await getDbLeadsByCustomer({
        email: email || undefined,
        userId: userId || undefined,
      });
      if (customerLeads.length === 0 && memoryLeads) {
        const normEmail = (email || "").toLowerCase();
        const normUid = (userId || "").toLowerCase();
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
    // 1. Proteksi Anti-Spam Rate Limiting (Maks 10 pengajuan per menit per IP)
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

    // 2. Validasi Skema Input dengan Zod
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

    // 3. Kalkulasi Modal Rahasia Z-Minimum Internal Biro (jika belum dihitung)
    const estCostPerPax = data.days * 380000;
    const estTransport = data.days * 5500000;
    const fallbackBottomLine = Math.round(estCostPerPax * data.pax + estTransport);
    const bottomLineCost =
      typeof data.bottomLineCost === "number" && data.bottomLineCost > 0
        ? data.bottomLineCost
        : fallbackBottomLine;
    const parsedBudget = data.budget > 0 ? data.budget : Math.round(bottomLineCost * 1.25);
    const customerBid =
      typeof data.customerBid === "number" && data.customerBid > 0
        ? data.customerBid
        : parsedBudget;
    const targetMargin =
      typeof data.targetMargin === "number"
        ? data.targetMargin
        : Math.round(bottomLineCost * 0.22);

    const newLead: CustomerLeadItem = {
      id: data.id || `LEAD-${Math.floor(1000 + Math.random() * 9000)}`,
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
      dpAmount: data.dpAmount,
      repaymentAmount: data.repaymentAmount,
      isDealApproved: data.isDealApproved,
      orderTrack: data.orderTrack,
      commandCenterPhase: data.commandCenterPhase,
      departureDate: data.departureDate || undefined,
      selectedSpots: data.selectedSpots,
      notes: data.notes || "",
      createdAt: timeStr,
      status: data.status || "baru",
      userId: data.userId || undefined,
      userEmail: data.userEmail || undefined,
      negotiationMessages: data.negotiationMessages,
      pettyCashInitial: 1500000,
      fieldExpenses: [],
    };

    // 4. Sinkronisasi ke PostgreSQL Supabase
    const dbSaved = await insertDbLead(newLead);
    if (isSupabaseConfigured() && !dbSaved) {
      return NextResponse.json(
        { error: "Gagal menyimpan pesanan ke database Supabase. Silakan coba lagi." },
        { status: 500 }
      );
    }

    if (!memoryLeads) {
      memoryLeads = await getDbLeads();
    }
    memoryLeads = [newLead, ...memoryLeads.filter((item) => item.id !== newLead.id)];

    // 5. Sanitasi Respons Publik (Menyembunyikan Parameter Rahasia Finansial)
    return NextResponse.json({ success: true, lead: sanitizePublicLead(newLead) });
  } catch {
    return NextResponse.json({ error: "Gagal memproses data" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const isAdmin = await checkAdminSession();
    const rawBody = await request.json();
    const parseResult = UpdateLeadStatusSchema.safeParse(rawBody);
    if (!parseResult.success) {
      return NextResponse.json({ error: "Parameter pembaruan tidak valid" }, { status: 400 });
    }

    const { id, status, customerBid, notes, isRepaymentPaid, negotiationMessages, componentRatings } =
      parseResult.data;

    // Jika bukan admin, hanya izinkan pembaruan interaksi pelanggan (nego, pelunasan, rating)
    const updates: Partial<CustomerLeadItem> = isAdmin
      ? {
          ...(rawBody as Partial<CustomerLeadItem>),
          ...(status ? { status } : {}),
          ...(customerBid !== undefined ? { customerBid } : {}),
          ...(notes !== undefined ? { notes } : {}),
          ...(isRepaymentPaid !== undefined ? { isRepaymentPaid } : {}),
          ...(negotiationMessages !== undefined ? { negotiationMessages } : {}),
          ...(componentRatings !== undefined ? { componentRatings } : {}),
        }
      : {
          ...(customerBid !== undefined ? { customerBid } : {}),
          ...(isRepaymentPaid !== undefined ? { isRepaymentPaid } : {}),
          ...(negotiationMessages !== undefined ? { negotiationMessages } : {}),
          ...(componentRatings !== undefined ? { componentRatings } : {}),
        };

    // Admin boleh memodifikasi field lain di luar subset pelanggan; non-admin hanya subset di atas
    if (!isAdmin && Object.keys(updates).length === 0) {
      return NextResponse.json({ error: "Akses tidak diizinkan" }, { status: 401 });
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
