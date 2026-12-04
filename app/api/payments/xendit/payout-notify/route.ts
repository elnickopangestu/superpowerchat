import { NextResponse } from "next/server";
import { db } from "@/lib/prisma";
import { applyXenditPayout } from "@/lib/payouts";
import { getXenditPayout, verifyCallbackToken, xenditEnabled } from "@/lib/xendit";

export const dynamic = "force-dynamic";

/**
 * Webhook status payout Xendit. Sama seperti Top Up: cek x-callback-token, lalu ambil ulang payout dari Xendit
 * (server ke server) dan terapkan. Isi webhook tidak dipercaya; pengiriman ulang aman (klaim status atomik).
 */
export async function POST(req: Request) {
  if (!(await xenditEnabled())) return NextResponse.json({ error: "Gateway tidak aktif." }, { status: 503 });
  if (!(await verifyCallbackToken(req.headers.get("x-callback-token")))) {
    return NextResponse.json({ error: "Token tidak valid." }, { status: 401 });
  }
  const body = (await req.json().catch(() => null)) as { id?: string; data?: { id?: string } } | null;
  const id = body?.data?.id ?? body?.id;
  if (typeof id !== "string" || !id) return NextResponse.json({ error: "Payload tidak valid." }, { status: 400 });

  const payout = await db.payout.findFirst({ where: { irisRef: id, provider: "XENDIT" }, select: { id: true } });
  if (!payout) return NextResponse.json({ ok: true, ignored: true });
  try {
    const d = await getXenditPayout(id);
    if (d && d.id === id) await applyXenditPayout(payout.id, d);
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("[xendit] payout notify gagal", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "Gagal memproses." }, { status: 500 });
  }
}
