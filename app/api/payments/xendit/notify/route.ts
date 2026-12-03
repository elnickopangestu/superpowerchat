import { NextResponse } from "next/server";
import { db } from "@/lib/prisma";
import { applySessionStatus } from "@/lib/payments";
import { getSession, idFromRef, refFor, verifyCallbackToken, xenditEnabled } from "@/lib/xendit";

export const dynamic = "force-dynamic";

/**
 * Webhook Payment Session Xendit (payment_session.completed / .expired).
 *  1. cek header x-callback-token (tolak 401 bila salah atau token belum diatur)
 *  2. ambil ulang sesi dari Xendit (server ke server), bukan percaya isi webhook
 *  3. terapkan status; idempotent, jadi pengiriman ulang aman
 * Balas non-200 hanya bila perlu dicoba ulang oleh Xendit.
 */
export async function POST(req: Request) {
  if (!(await xenditEnabled())) return NextResponse.json({ error: "Gateway tidak aktif." }, { status: 503 });
  if (!(await verifyCallbackToken(req.headers.get("x-callback-token")))) {
    return NextResponse.json({ error: "Token tidak valid." }, { status: 401 });
  }
  const body = (await req.json().catch(() => null)) as { data?: { payment_session_id?: string; reference_id?: string } } | null;
  const sessionId = body?.data?.payment_session_id;
  const ref = body?.data?.reference_id;
  if (typeof sessionId !== "string" || typeof ref !== "string") return NextResponse.json({ error: "Payload tidak valid." }, { status: 400 });

  const id = idFromRef(ref);
  const order = id ? await db.paymentOrder.findFirst({ where: { id, provider: "XENDIT" }, select: { id: true, gatewayRef: true } }) : null;
  if (!order || order.gatewayRef !== sessionId) return NextResponse.json({ ok: true, ignored: true }); // bukan order kita

  try {
    const s = await getSession(sessionId);
    if (s && s.reference_id === refFor(order.id)) await applySessionStatus(order.id, s);
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("[xendit] notify failed", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "Gagal memproses." }, { status: 500 }); // Xendit akan mencoba lagi
  }
}
