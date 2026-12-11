import crypto from "crypto";
import { NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limiter";
import { checkAdminSession, getCustomerSession } from "@/lib/auth/session";
import { getDbLeadById, updateDbLead } from "@/lib/supabase/db";

interface TelematicsPing {
  leadId: string;
  beaconToken?: string;
  latitude: number;
  longitude: number;
  speedKmh?: number;
  statusRundown?: string;
}

const latestLocationCache = new Map<string, TelematicsPing & { updatedAt: string }>();

function safeTokenMatch(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const leadId = searchParams.get("leadId")?.trim();

  if (!leadId) {
    return NextResponse.json({ error: "leadId wajib disertakan" }, { status: 400 });
  }

  const isAdmin = await checkAdminSession();
  const customerSession = isAdmin ? null : await getCustomerSession();
  if (!isAdmin && !customerSession) {
    return NextResponse.json({ error: "Akses tidak diizinkan" }, { status: 401 });
  }

  const lead = await getDbLeadById(leadId);
  if (!isAdmin && customerSession && lead) {
    const owned =
      (lead.userEmail && lead.userEmail.toLowerCase() === customerSession.email.toLowerCase()) ||
      (lead.userId && lead.userId.toLowerCase() === customerSession.userId.toLowerCase());
    if (!owned) {
      return NextResponse.json({ error: "Akses ditolak" }, { status: 403 });
    }
  }

  const cached = latestLocationCache.get(leadId);
  const dbBeacon = lead?.webBeacon;

  const location =
    cached ||
    (dbBeacon
      ? {
          leadId,
          latitude: dbBeacon.busLat,
          longitude: dbBeacon.busLng,
          speedKmh: dbBeacon.speedKmh,
          statusRundown: dbBeacon.statusRundown,
          updatedAt: dbBeacon.lastUpdated,
        }
      : null);

  return NextResponse.json({
    success: true,
    location,
    status: location ? "online" : "standby",
    message: location
      ? "Sinyal GPS real-time terhubung"
      : "Belum ada transmisi sinyal GPS aktif dari Tour Leader / Armada lapangan.",
  });
}

export async function POST(request: Request) {
  try {
    const clientIp = getClientIp(request);
    const rateCheck = checkRateLimit(`gps:${clientIp}`, { limit: 60, windowMs: 60000 });
    if (!rateCheck.allowed) {
      return NextResponse.json(
        { error: "Frekuensi ping GPS terlalu tinggi (maks 1 ping per detik)" },
        { status: 429 }
      );
    }

    const body: TelematicsPing = await request.json();
    const {
      leadId,
      beaconToken,
      latitude,
      longitude,
      speedKmh = 0,
      statusRundown = "Sedang Berjalan",
    } = body;

    if (
      !leadId ||
      typeof latitude !== "number" ||
      typeof longitude !== "number" ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      return NextResponse.json({ error: "Data koordinat GPS tidak valid" }, { status: 400 });
    }

    // Validasi beaconToken terhadap pesanan agar koordinat tidak bisa di-spoof
    const isAdmin = await checkAdminSession();
    const lead = await getDbLeadById(leadId);
    if (!isAdmin) {
      const expectedToken = lead?.webBeacon?.token;
      if (!beaconToken || !expectedToken || !safeTokenMatch(beaconToken, expectedToken)) {
        return NextResponse.json(
          { error: "Token Web-Beacon tidak valid atau belum diaktifkan oleh Admin." },
          { status: 401 }
        );
      }
    }

    const updatedAt = new Date().toISOString();
    const updatedRecord = {
      leadId,
      latitude: Number(latitude.toFixed(6)),
      longitude: Number(longitude.toFixed(6)),
      speedKmh: Math.max(0, Math.round(speedKmh)),
      statusRundown: String(statusRundown).slice(0, 160),
      updatedAt,
    };

    latestLocationCache.set(leadId, updatedRecord);

    if (lead) {
      await updateDbLead(leadId, {
        webBeacon: {
          token: lead.webBeacon?.token || beaconToken || `wb-${leadId}`,
          isActive: true,
          busLat: updatedRecord.latitude,
          busLng: updatedRecord.longitude,
          speedKmh: updatedRecord.speedKmh,
          lastUpdated: new Date().toLocaleTimeString("id-ID", {
            hour: "2-digit",
            minute: "2-digit",
          }) + " WIB",
          statusRundown: updatedRecord.statusRundown,
          driverPhone: lead.webBeacon?.driverPhone,
        },
      });
    }

    return NextResponse.json({ success: true, recorded: updatedRecord });
  } catch {
    return NextResponse.json({ error: "Gagal memproses ping telematika" }, { status: 500 });
  }
}
