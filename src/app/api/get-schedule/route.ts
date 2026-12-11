import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const apiKey = process.env.GOOGLE_CALENDAR_API_KEY;
  const calendarId = process.env.NEXT_PUBLIC_GOOGLE_CALENDAR_ID;

  if (!apiKey || !calendarId) {
    return NextResponse.json(
      {
        success: false,
        message: "API Key atau Calendar ID belum dikonfigurasi di .env.local",
        data: [],
      },
      { status: 400 },
    );
  }

  try {
    const scope = req.nextUrl.searchParams.get("scope");
    const isDashboard = scope === "dashboard";

    const now = new Date();
    // Data historis bulan-bulan sebelumnya hanya diambil saat ?scope=dashboard
    const timeMin = isDashboard
      ? new Date(Date.UTC(now.getFullYear() - 2, 0, 1, 0, 0, 0)).toISOString()
      : now.toISOString();

    const params = new URLSearchParams({
      key: apiKey,
      timeMin,
      singleEvents: "true",
      orderBy: "startTime",
      maxResults: isDashboard ? "1000" : "300",
      // Hanya ambil field yang dipakai agar payload lebih ringan dan tidak membengkak
      fields: "items(id,summary,start,end)",
    });

    const url = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(
      calendarId,
    )}/events?${params.toString()}`;

    // Gunakan cache: "no-store" agar respons > 2MB tidak memicu warning/error Next.js Data Cache
    const res = await fetch(url, { cache: "no-store" });
    const data = await res.json();

    if (data.error) {
      return NextResponse.json(
        { success: false, message: data.error.message, data: [] },
        { status: 400 },
      );
    }

    const events = (data.items || []).map((item: any) => ({
      id: item.id,
      summary: item.summary || "Sesi Konsultasi",
      start: item.start?.dateTime || item.start?.date,
      end: item.end?.dateTime || item.end?.date,
    }));

    return NextResponse.json({ success: true, data: events });
  } catch {
    return NextResponse.json(
      { success: false, message: "Gagal mengambil data jadwal", data: [] },
      { status: 500 },
    );
  }
}
