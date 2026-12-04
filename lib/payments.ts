// Alur Top Up lewat gateway (Xendit atau Midtrans). Semua perubahan Kredit tetap menulis baris Ledger (aturan PRD).
import { db } from "@/lib/prisma";
import { topUp } from "@/lib/ledger";
import { getSettings } from "@/lib/settings";
import { createSnap, getStatus, mapStatus, midtransEnabled, orderIdFor, type MidtransStatus } from "@/lib/midtrans";
import { createSession, getSession, mapSessionStatus, refFor, xenditEnabled, type XenditSession } from "@/lib/xendit";

export const MAX_TOPUP = 20_000_000;

/** Penyedia aktif: Xendit bila kuncinya diisi, lalu Midtrans, selain itu mock. */
export const topUpProvider = async () => ((await xenditEnabled()) ? "XENDIT" : (await midtransEnabled()) ? "MIDTRANS" : "MOCK") as "XENDIT" | "MIDTRANS" | "MOCK";
export const gatewayEnabled = async () => (await topUpProvider()) !== "MOCK";

/** Mulai Top Up. Dengan gateway: buat order + sesi bayar lalu kembalikan redirectUrl. Tanpa kunci: mock lama. */
export async function startTopUp(userId: string, amount: number, origin: string) {
  const cfg = await getSettings();
  if (!Number.isInteger(amount) || amount < cfg.minTopup) {
    throw new Error(`Top Up minimal Rp ${cfg.minTopup.toLocaleString("id-ID")}.`);
  }
  if (amount > MAX_TOPUP) throw new Error(`Top Up maksimal Rp ${MAX_TOPUP.toLocaleString("id-ID")} per transaksi.`);

  const provider = await topUpProvider();
  if (provider === "MOCK") {
    // Mock = Kredit gratis. Di produksi (juga preview, yang memakai database yang sama) dilarang keras.
    if (process.env.NODE_ENV === "production") throw new Error("Top Up belum tersedia. Hubungi admin.");
    const r = await topUp(userId, amount); // mock (hanya pengembangan lokal)
    return { mode: "mock" as const, ...r };
  }

  const order = await db.paymentOrder.create({ data: { userId, amount, provider } });
  const finishUrl = `${origin}/wallet?order=${order.id}`;
  try {
    if (provider === "XENDIT") {
      const s = await createSession({ referenceId: refFor(order.id), amount, returnUrl: finishUrl });
      // gatewayRef menyimpan id sesi Xendit (dipakai untuk cek status).
      await db.paymentOrder.update({ where: { id: order.id }, data: { gatewayRef: s.sessionId, redirectUrl: s.redirectUrl } });
      return { mode: "xendit" as const, orderId: order.id, redirectUrl: s.redirectUrl };
    }
    const snap = await createSnap({ orderId: orderIdFor(order.id), amount, finishUrl });
    await db.paymentOrder.update({ where: { id: order.id }, data: { snapToken: snap.token, redirectUrl: snap.redirectUrl } });
    return { mode: "midtrans" as const, orderId: order.id, redirectUrl: snap.redirectUrl };
  } catch (e) {
    await db.paymentOrder.update({ where: { id: order.id }, data: { status: "FAILED", gatewayStatus: "create_failed" } });
    console.error(`[${provider.toLowerCase()}] create failed`, e instanceof Error ? e.message : e);
    throw new Error("Gagal membuat pembayaran. Coba lagi sebentar lagi.");
  }
}

/** Status gateway yang sudah dinormalkan, sama untuk Xendit dan Midtrans. */
export type NormalizedStatus = {
  next: "PAID" | "PENDING" | "FAILED" | "EXPIRED" | "IGNORE";
  amount?: number; // nominal menurut gateway; bila ada harus sama dengan order
  method?: string;
  gatewayRef?: string;
  gatewayStatus?: string;
};

/**
 * Terapkan status dari gateway ke order. Aman dipanggil berulang (notifikasi ganda, cek status manual):
 * Kredit hanya bertambah sekali karena order diklaim lewat updateMany PENDING -> PAID.
 */
export async function applyNormalized(orderId: string, s: NormalizedStatus) {
  const order = await db.paymentOrder.findUnique({ where: { id: orderId } });
  if (!order) throw new Error("Order tidak ditemukan.");

  if (s.amount !== undefined && Math.round(s.amount) !== order.amount) {
    console.error(`[${order.provider.toLowerCase()}] amount mismatch`, orderId, s.amount, order.amount);
    throw new Error("Nominal tidak cocok.");
  }

  const next = s.next;
  const meta = { method: s.method ?? order.method, gatewayRef: s.gatewayRef ?? order.gatewayRef, gatewayStatus: s.gatewayStatus ?? order.gatewayStatus };
  const label = order.provider === "XENDIT" ? "Xendit" : "Midtrans";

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
          description: `Top Up via ${label} (${meta.method ?? "-"}) ${orderIdFor(orderId)}`,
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

/** Midtrans: status gateway -> status kita. */
export function applyGatewayStatus(orderId: string, s: MidtransStatus) {
  return applyNormalized(orderId, {
    next: mapStatus(s),
    amount: s.gross_amount !== undefined ? parseFloat(s.gross_amount) : undefined,
    method: s.payment_type,
    gatewayRef: s.transaction_id,
    gatewayStatus: s.transaction_status,
  });
}

/** Xendit: sesi -> status kita. Id sesi di gatewayRef tidak ditimpa. */
export function applySessionStatus(orderId: string, s: XenditSession) {
  return applyNormalized(orderId, {
    next: mapSessionStatus(s.status),
    amount: typeof s.amount === "number" ? s.amount : undefined,
    method: s.payment_id ? "xendit" : undefined,
    gatewayStatus: s.status,
  });
}

/** Cek ke gateway untuk order milik user (dipakai halaman Dompet setelah kembali dari pembayaran). */
export async function syncOrder(userId: string, orderId: string) {
  const order = await db.paymentOrder.findFirst({ where: { id: orderId, userId } });
  if (!order) throw new Error("Order tidak ditemukan.");
  if (order.status !== "PENDING") return order;
  if (order.provider === "XENDIT") {
    if (!(await xenditEnabled()) || !order.gatewayRef) return order;
    const s = await getSession(order.gatewayRef);
    if (s && s.reference_id === refFor(order.id)) await applySessionStatus(order.id, s);
  } else {
    if (!(await midtransEnabled())) return order;
    const st = await getStatus(orderIdFor(order.id));
    if (st) await applyGatewayStatus(order.id, st);
  }
  return db.paymentOrder.findUniqueOrThrow({ where: { id: order.id } });
}
