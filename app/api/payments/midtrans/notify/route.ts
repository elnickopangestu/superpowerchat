import { NextResponse } from "next/server";
import { db } from "@/lib/prisma";
import { applyGatewayStatus } from "@/lib/payments";
import { getStatus, idFromOrderId, midtransEnabled, verifySignature, type MidtransStatus } from "@/lib/midtrans";

export const dynamic = "force-dynamic";

/**
 * Notifikasi pembayaran dari Midtrans (Payment Notification URL di dashboard).
 *  1. verifikasi tanda tangan SHA512 (tolak 401 bila palsu)
 *  2. konfirmasi ulang status ke Midtrans (server ke server), bukan percaya isi notifikasi
 *  3. terapkan status; idempotent, jadi pengiriman ulang aman
 * Balas non-200 hanya bila perlu dicoba ulang oleh Midtrans.
 */
export async function POST(req: Request) {
  if (!(await midtransEnabled())) return NextResponse.json({ error: "Gateway tidak aktif." }, { status: 503 });
  const n = (await req.json().catch(() => null)) as MidtransStatus | null;
  if (!n || typeof n.order_id !== "string") return NextResponse.json({ error: "Payload tidak valid." }, { status: 400 });
  if (!(await verifySignature(n))) return NextResponse.json({ error: "Tanda tangan tidak valid." }, { status: 401 });

  const id = idFromOrderId(n.order_id);
  const order = id ? await db.paymentOrder.findUnique({ where: { id }, select: { id: true } }) : null;
  if (!order) return NextResponse.json({ ok: true, ignored: true }); // mis. tes dari dashboard

  try {
    const st = await getStatus(n.order_id);
    if (st) await applyGatewayStatus(order.id, st);
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("[midtrans] notify failed", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "Gagal memproses." }, { status: 500 }); // Midtrans akan mencoba lagi
  }
}
