// Withdraw ke rekening bank (Xendit atau Iris; kolom irisRef menyimpan id payout gateway mana pun). Aturan uang (jangan dilanggar):
//  1. Saldo dipotong lebih dulu dalam satu transaksi dengan guard "saldo cukup" (tidak bisa tarik ganda/melebihi saldo).
//  2. Refund hanya saat payout PASTI gagal (Iris menolak, atau status gagal dari Iris). Hasil tidak pasti = UNKNOWN,
//     tanpa refund otomatis, diputuskan admin setelah mengecek dashboard Iris.
//  3. Status final (COMPLETED/FAILED) tidak bisa berubah lagi; refund dan penyelesaian terjadi sekali.
//  4. Setiap perubahan Kredit menulis baris Ledger.
import { db } from "@/lib/prisma";
import { getSettings, withdrawFeeConfig } from "@/lib/settings";
import { computeWithdrawFee } from "@/lib/withdraw-fee";
import {
  IrisError, approvePayout, createPayout, getPayout, irisEnabled, mapPayoutStatus, nameMatches, resolveBank, validateAccount,
  type IrisPayout,
} from "@/lib/iris";
import { XenditError, createXenditPayout, getXenditPayout, mapXenditPayoutStatus, resolveXenditBank, xenditPayoutEnabled, type XenditPayout } from "@/lib/xendit";

const ACTIVE = ["REQUESTED", "PROCESSING", "UNKNOWN"];
const MAX_ACTIVE = 3;

/** Penyedia Withdraw: Xendit bila diaktifkan di panel, lalu Iris bila kuncinya diisi, selain itu mock. */
export const payoutProvider = async () => ((await xenditPayoutEnabled()) ? "XENDIT" : (await irisEnabled()) ? "IRIS" : "MOCK") as "XENDIT" | "IRIS" | "MOCK";

const last4 = (s: string) => s.slice(-4);

export async function requestWithdraw(userId: string, amount: number) {
  const cfg = await getSettings();
  if (!Number.isInteger(amount) || amount < cfg.minWithdraw) {
    throw new Error(`Minimal Withdraw Rp ${cfg.minWithdraw.toLocaleString("id-ID")}.`);
  }
  const user = await db.user.findUnique({ where: { id: userId } });
  if (!user) throw new Error("User tidak ditemukan.");
  if (user.isBanned) throw new Error("Akun kamu diblokir. Hubungi admin.");
  if (user.kycStatus !== "VERIFIED") throw new Error("Verifikasi KTP dulu untuk Withdraw.");
  if (!user.bankName || !user.bankAccount || !user.bankHolder) throw new Error("Lengkapi data rekening di Verifikasi KTP dulu.");
  if (user.kreditTersedia < amount) throw new Error("Kredit tidak cukup untuk Withdraw.");

  const active = await db.payout.count({ where: { userId, status: { in: ACTIVE } } });
  if (active >= MAX_ACTIVE) throw new Error("Masih ada beberapa Withdraw yang diproses. Tunggu selesai dulu.");

  // Biaya = biaya gateway untuk penyedia yang aktif (termasuk PPN), ditanggung Creator. Rumus sama dengan form di browser.
  const provider = await payoutProvider();
  const fee = computeWithdrawFee(amount, withdrawFeeConfig(cfg, provider, user.isPro));
  const net = amount - fee;
  if (net <= 0) throw new Error("Nominal terlalu kecil setelah biaya.");

  // Validasi rekening SEBELUM uang bergerak. Xendit tidak punya validasi nama rekening: hanya kode bank yang dicek.
  let bankCode: string | null = null;
  const live = provider !== "MOCK";
  // Mock = Kredit terpotong tanpa uang terkirim. Di produksi (juga preview) ditolak SEBELUM saldo bergerak.
  if (!live && process.env.NODE_ENV === "production") throw new Error("Withdraw belum tersedia. Hubungi admin.");
  if (provider === "XENDIT") bankCode = resolveXenditBank(user.bankName);
  if (provider === "IRIS") {
    try {
      const bank = await resolveBank(user.bankName);
      bankCode = bank.code;
      const v = await validateAccount(bank.code, user.bankAccount);
      if (!nameMatches(v.name, user.bankHolder)) {
        throw new Error("Nama pemilik rekening di bank tidak cocok dengan data Verifikasi KTP kamu.");
      }
    } catch (e) {
      if (e instanceof IrisError) throw new Error("Validasi rekening sedang bermasalah. Coba lagi sebentar lagi.");
      throw e;
    }
  }

  // Potong saldo + catat payout + Ledger dalam satu transaksi.
  const payout = await db.$transaction(async (tx) => {
    const dec = await tx.user.updateMany({ where: { id: userId, kreditTersedia: { gte: amount } }, data: { kreditTersedia: { decrement: amount } } });
    if (dec.count !== 1) throw new Error("Kredit tidak cukup untuk Withdraw.");
    const after = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { kreditTersedia: true } });
    const p = await tx.payout.create({
      data: {
        userId, amount, fee, net,
        status: live ? "REQUESTED" : "COMPLETED",
        provider,
        bankName: user.bankName!, bankCode, bankAccount: user.bankAccount!, bankHolder: user.bankHolder!,
        completedAt: live ? null : new Date(),
      },
    });
    await tx.ledger.create({
      data: {
        userId, type: "WITHDRAW", amount: -amount, balanceAfter: after.kreditTersedia, referenceId: p.id,
        description: `Withdraw ke ${user.bankName} ••••${last4(user.bankAccount!)} (biaya Rp ${fee}, diterima Rp ${net}) — ${p.id}`,
      },
    });
    return p;
  });

  if (!live) return { payoutId: payout.id, received: net, fee, status: "COMPLETED" as const, mode: "mock" as const };

  if (provider === "XENDIT") {
    try {
      const r = await createXenditPayout({ id: payout.id, name: user.bankHolder!, account: user.bankAccount!, channel: bankCode!, amount: net });
      await db.payout.update({ where: { id: payout.id }, data: { irisRef: r.payoutId, status: "PROCESSING", gatewayStatus: r.status } });
      return { payoutId: payout.id, received: net, fee, status: "PROCESSING" as const, mode: "xendit" as const };
    } catch (e) {
      if (e instanceof XenditError && e.definitive) {
        await failPayout(payout.id, e.message);
        throw new Error("Withdraw ditolak oleh sistem pembayaran. Saldo kamu dikembalikan. Periksa data rekening lalu coba lagi.");
      }
      console.error("[xendit] payout create tidak pasti", e instanceof Error ? e.message : e);
      await db.payout.update({ where: { id: payout.id }, data: { status: "UNKNOWN", gatewayStatus: "create_unknown", failReason: e instanceof Error ? e.message.slice(0, 300) : "unknown" } });
      return { payoutId: payout.id, received: net, fee, status: "UNKNOWN" as const, mode: "xendit" as const };
    }
  }

  // Kirim ke Iris. Bedakan "pasti ditolak" (refund) dari "tidak pasti" (UNKNOWN, tanpa refund).
  try {
    const r = await createPayout({ id: payout.id, name: user.bankHolder!, account: user.bankAccount!, bank: bankCode!, amount: net });
    await db.payout.update({ where: { id: payout.id }, data: { irisRef: r.referenceNo, status: "PROCESSING", gatewayStatus: r.status } });
    approvePayout(r.referenceNo).catch((e) => console.error("[iris] approve gagal (setujui manual di dashboard)", e instanceof Error ? e.message : e));
    return { payoutId: payout.id, received: net, fee, status: "PROCESSING" as const, mode: "iris" as const };
  } catch (e) {
    if (e instanceof IrisError && e.definitive) {
      await failPayout(payout.id, e.message);
      throw new Error("Withdraw ditolak oleh sistem pembayaran. Saldo kamu dikembalikan. Periksa data rekening lalu coba lagi.");
    }
    console.error("[iris] create tidak pasti", e instanceof Error ? e.message : e);
    await db.payout.update({ where: { id: payout.id }, data: { status: "UNKNOWN", gatewayStatus: "create_unknown", failReason: e instanceof Error ? e.message.slice(0, 300) : "unknown" } });
    return { payoutId: payout.id, received: net, fee, status: "UNKNOWN" as const, mode: "iris" as const };
  }
}

/** Gagalkan payout dan kembalikan saldo. Aman dipanggil berulang: refund hanya sekali. */
export async function failPayout(payoutId: string, reason: string) {
  return db.$transaction(async (tx) => {
    const claimed = await tx.payout.updateMany({
      where: { id: payoutId, status: { in: ACTIVE } },
      data: { status: "FAILED", failReason: reason.slice(0, 300) },
    });
    if (claimed.count !== 1) return false;
    const p = await tx.payout.findUniqueOrThrow({ where: { id: payoutId } });
    const u = await tx.user.update({ where: { id: p.userId }, data: { kreditTersedia: { increment: p.amount } } });
    await tx.ledger.create({
      data: {
        userId: p.userId, type: "WITHDRAW_REFUND", amount: +p.amount, balanceAfter: u.kreditTersedia, referenceId: p.id,
        description: `Withdraw gagal, Kredit dikembalikan (${p.id})`,
      },
    });
    return true;
  });
}

export async function completePayout(payoutId: string) {
  const r = await db.payout.updateMany({ where: { id: payoutId, status: { in: ACTIVE } }, data: { status: "COMPLETED", completedAt: new Date() } });
  return r.count === 1;
}

type Detail = { status?: string; amount?: number; error?: string; label: string; map: (s?: string) => "COMPLETED" | "FAILED" | "PROCESSING" | "UNRECOGNIZED" };

/** Terapkan status payout dari gateway. Status tak dikenal dan nominal tak cocok tidak mengubah apa pun. */
async function applyDetail(payoutId: string, d: Detail) {
  const p = await db.payout.findUnique({ where: { id: payoutId } });
  if (!p) throw new Error("Payout tidak ditemukan.");
  if (d.amount !== undefined && Math.round(d.amount) !== p.net) {
    console.error(`[${d.label}] nominal payout tidak cocok`, payoutId, d.amount, p.net);
    await db.payout.update({ where: { id: payoutId }, data: { gatewayStatus: `amount_mismatch:${d.status ?? ""}` } });
    return { status: p.status, changed: false };
  }
  const next = d.map(d.status);
  if (next === "COMPLETED") return { status: "COMPLETED", changed: await completePayout(payoutId) };
  if (next === "FAILED") return { status: "FAILED", changed: await failPayout(payoutId, d.error || `${d.label}: ${d.status}`) };
  if (next === "UNRECOGNIZED") console.error(`[${d.label}] status tidak dikenal`, payoutId, d.status);
  if (d.status && d.status !== p.gatewayStatus) await db.payout.update({ where: { id: payoutId }, data: { gatewayStatus: d.status } });
  return { status: p.status, changed: false };
}

export const applyPayoutDetail = (payoutId: string, d: IrisPayout) =>
  applyDetail(payoutId, { status: d.status, amount: d.amount !== undefined ? parseFloat(d.amount) : undefined, error: d.error_message, label: "iris", map: mapPayoutStatus });

export const applyXenditPayout = (payoutId: string, d: XenditPayout) =>
  applyDetail(payoutId, { status: d.status, amount: typeof d.amount === "number" ? d.amount : undefined, error: d.failure_code ? `Xendit: ${d.failure_code}` : undefined, label: "xendit", map: mapXenditPayoutStatus });

/** Tanya Iris untuk payout yang punya reference_no dan belum final. */
export async function syncPayout(payoutId: string, userId?: string) {
  const p = await db.payout.findFirst({ where: { id: payoutId, ...(userId ? { userId } : {}) } });
  if (!p) throw new Error("Payout tidak ditemukan.");
  if (!ACTIVE.includes(p.status) || !p.irisRef) return p;
  if (p.provider === "XENDIT") {
    const d = await getXenditPayout(p.irisRef);
    if (d && d.id === p.irisRef) await applyXenditPayout(p.id, d);
  } else {
    if (!(await irisEnabled())) return p;
    const d = await getPayout(p.irisRef);
    if (d) await applyPayoutDetail(p.id, d);
  }
  return db.payout.findUniqueOrThrow({ where: { id: p.id } });
}

/** Untuk cron: cek payout yang menggantung. */
export async function reconcilePayouts(limit = 50) {
  const rows = await db.payout.findMany({
    where: { status: "PROCESSING", irisRef: { not: null }, updatedAt: { lt: new Date(Date.now() - 10 * 60 * 1000) } },
    orderBy: { updatedAt: "asc" }, take: limit, select: { id: true },
  });
  let changed = 0;
  for (const r of rows) {
    try {
      const before = await db.payout.findUniqueOrThrow({ where: { id: r.id }, select: { status: true } });
      const after = await syncPayout(r.id);
      if (after.status !== before.status) changed++;
    } catch (e) {
      console.error("[iris] rekonsiliasi gagal", r.id, e instanceof Error ? e.message : e);
    }
  }
  return { checked: rows.length, changed };
}
