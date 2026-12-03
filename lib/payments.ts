// Alur Top Up lewat gateway. Semua perubahan Kredit tetap menulis baris Ledger (aturan PRD).
import { db } from "@/lib/prisma";
import { topUp } from "@/lib/ledger";
import { getSettings } from "@/lib/settings";
import { createSnap, getStatus, mapStatus, midtransEnabled, orderIdFor, type MidtransStatus } from "@/lib/midtrans";

export const MAX_TOPUP = 20_000_000;

/** Mulai Top Up. Dengan Midtrans: buat order + Snap lalu kembalikan redirectUrl. Tanpa kunci: mock lama. */
export async function startTopUp(userId: string, amount: number, origin: string) {
  const cfg = await getSettings();
  if (!Number.isInteger(amount) || amount < cfg.minTopup) {
    throw new Error(`Top Up minimal Rp ${cfg.minTopup.toLocaleString("id-ID")}.`);
  }
  if (amount > MAX_TOPUP) throw new Error(`Top Up maksimal Rp ${MAX_TOPUP.toLocaleString("id-ID")} per transaksi.`);

  if (!midtransEnabled()) {
    const r = await topUp(userId, amount); // mock
    return { mode: "mock" as const, ...r };
  }

  const order = await db.paymentOrder.create({ data: { userId, amount } });
  try {
    const snap = await createSnap({ orderId: orderIdFor(order.id), amount, finishUrl: `${origin}/wallet?order=${order.id}` });
    await db.paymentOrder.update({ where: { id: order.id }, data: { snapToken: snap.token, redirectUrl: snap.redirectUrl } });
    return { mode: "midtrans" as const, orderId: order.id, redirectUrl: snap.redirectUrl };
  } catch (e) {
    await db.paymentOrder.update({ where: { id: order.id }, data: { status: "FAILED", gatewayStatus: "create_failed" } });
    console.error("[midtrans] create failed", e instanceof Error ? e.message : e);
    throw new Error("Gagal membuat pembayaran. Coba lagi sebentar lagi.");
  }
}

/**
 * Terapkan status dari gateway ke order. Aman dipanggil berulang (notifikasi ganda, cek status manual):
 * Kredit hanya bertambah sekali karena order diklaim lewat updateMany PENDING -> PAID.
 */
export async function applyGatewayStatus(orderId: string, s: MidtransStatus) {
  const order = await db.paymentOrder.findUnique({ where: { id: orderId } });
  if (!order) throw new Error("Order tidak ditemukan.");

  if (s.gross_amount !== undefined && Math.round(parseFloat(s.gross_amount)) !== order.amount) {
    console.error("[midtrans] amount mismatch", orderId, s.gross_amount, order.amount);
    throw new Error("Nominal tidak cocok.");
  }

  const next = mapStatus(s);
  const meta = { method: s.payment_type ?? order.method, gatewayRef: s.transaction_id ?? order.gatewayRef, gatewayStatus: s.transaction_status ?? order.gatewayStatus };

  if (next === "PAID") {
    const credited = await db.$transaction(async (tx) => {
      const claimed = await tx.paymentOrder.updateMany({
        where: { id: orderId, status: "PENDING" },
        data: { status: "PAID", paidAt: new Date(), ...meta },
      });
      if (claimed.count !== 1) return false; // sudah diproses sebelumnya
      const user = await tx.user.update({ where: { id: order.userId }, data: { kreditTersedia: { increment: order.amount } } });
      await tx.ledger.create({
        data: {
          userId: order.userId,
          type: "TOPUP",
          amount: +order.amount,
          balanceAfter: user.kreditTersedia,
          description: `Top Up via Midtrans (${meta.method ?? "-"}) ${orderIdFor(orderId)}`,
          referenceId: orderId,
        },
      });
      return true;
    });
    return { status: "PAID" as const, credited };
  }

  if (next === "FAILED" || next === "EXPIRED") {
    await db.paymentOrder.updateMany({ where: { id: orderId, status: "PENDING" }, data: { status: next, ...meta } });
    return { status: next, credited: false };
  }

  // PENDING / IGNORE: hanya catat status mentah.
  if (meta.gatewayStatus !== order.gatewayStatus) await db.paymentOrder.update({ where: { id: orderId }, data: meta });
  return { status: order.status as string, credited: false };
}

/** Cek ke Midtrans untuk order milik user (dipakai halaman Dompet setelah kembali dari pembayaran). */
export async function syncOrder(userId: string, orderId: string) {
  const order = await db.paymentOrder.findFirst({ where: { id: orderId, userId } });
  if (!order) throw new Error("Order tidak ditemukan.");
  if (order.status !== "PENDING" || !midtransEnabled()) return order;
  const st = await getStatus(orderIdFor(order.id));
  if (st) await applyGatewayStatus(order.id, st);
  return db.paymentOrder.findUniqueOrThrow({ where: { id: order.id } });
}
