import { NextResponse } from "next/server";
import { db } from "@/lib/prisma";
import { applyPayoutDetail } from "@/lib/payouts";
import { getPayout, irisEnabled } from "@/lib/iris";
import { getCreds } from "@/lib/credentials";

export const dynamic = "force-dynamic";

/**
 * Notifikasi status payout dari Iris (Notification URL di dashboard Iris).
 * Isi notifikasi TIDAK dipercaya: kita ambil ulang status dari Iris (server ke server) lalu terapkan.
 * Bila IRIS_WEBHOOK_TOKEN diisi, URL wajib memuat ?token=... yang sama (lapisan tambahan).
 */
export async function POST(req: Request) {
  if (!(await irisEnabled())) return NextResponse.json({ error: "Gateway tidak aktif." }, { status: 503 });
  const expected = (await getCreds()).get("iris.webhookToken");
  if (expected && new URL(req.url).searchParams.get("token") !== expected) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const n = (await req.json().catch(() => null)) as { reference_no?: string } | null;
  const ref = n?.reference_no;
  if (typeof ref !== "string" || !ref) return NextResponse.json({ error: "Payload tidak valid." }, { status: 400 });

  const payout = await db.payout.findUnique({ where: { irisRef: ref }, select: { id: true } });
  if (!payout) return NextResponse.json({ ok: true, ignored: true });
  try {
    const d = await getPayout(ref);
    if (d) await applyPayoutDetail(payout.id, d);
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("[iris] notify gagal", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "Gagal memproses." }, { status: 500 });
  }
}
