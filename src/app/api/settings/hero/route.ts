import { NextResponse } from "next/server";
import { checkAdminSession } from "@/lib/auth/session";
import {
  getSystemHeroSettings,
  saveSystemHeroSettings,
} from "@/lib/server/system-settings";

export async function GET() {
  try {
    const settings = await getSystemHeroSettings();
    return NextResponse.json(
      { success: true, settings },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch {
    return NextResponse.json({ success: false, settings: null }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const isAdmin = await checkAdminSession();
    if (!isAdmin) {
      return NextResponse.json({ error: "Akses tidak diizinkan" }, { status: 401 });
    }

    const body = await request.json();
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Format pengaturan hero tidak valid" }, { status: 400 });
    }

    await saveSystemHeroSettings(body as Record<string, unknown>);
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Gagal menyimpan pengaturan hero" }, { status: 500 });
  }
}
