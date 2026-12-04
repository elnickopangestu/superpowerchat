// Langganan PRO dibayar dari Kredit tersedia. Satu transaksi atomik:
//  1. klaim aktivasi (updateMany) -> klik ganda / dua tab tidak bisa membayar dua kali
//  2. klaim saldo (updateMany saldo >= harga) -> tidak bisa minus
//  3. Ledger pengguna (PRO_PAYMENT) + Ledger platform (FEE) -> uang tidak hilang dari pembukuan
// Gagal di langkah mana pun = seluruh transaksi dibatalkan.
import { db } from "@/lib/prisma";
import { ensurePlatformUser } from "@/lib/ledger";
import { PRO_PRICE, rpPro } from "@/lib/pro";

export const PRO_DAYS = 30;

export async function subscribePro(userId: string) {
  const now = new Date();
  const endAt = new Date(now.getTime() + PRO_DAYS * 24 * 3600 * 1000);
  return db.$transaction(async (tx) => {
    const act = await tx.user.updateMany({
      where: { id: userId, OR: [{ isPro: false }, { proUntil: null }, { proUntil: { lte: now } }] },
      data: { isPro: true, proUntil: endAt },
    });
    if (act.count === 0) throw new Error("PRO kamu masih aktif.");

    const pay = await tx.user.updateMany({
      where: { id: userId, kreditTersedia: { gte: PRO_PRICE } },
      data: { kreditTersedia: { decrement: PRO_PRICE } },
    });
    if (pay.count === 0) throw new Error(`Kredit tidak cukup. Langganan PRO ${rpPro(PRO_PRICE)}; Top Up dulu di Wallet.`);

    const me = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { username: true, kreditTersedia: true } });
    const sub = await tx.proSubscription.create({
      data: { userId, amount: PRO_PRICE, status: "ACTIVE", startAt: now, endAt, dokuRecurringId: null },
    });
    await tx.ledger.create({
      data: {
        userId,
        type: "PRO_PAYMENT",
        amount: -PRO_PRICE,
        balanceAfter: me.kreditTersedia,
        description: `Langganan PRO ${PRO_DAYS} hari (${rpPro(PRO_PRICE)}) dari Kredit`,
        referenceId: sub.id,
      },
    });
    const platform = await ensurePlatformUser(tx);
    const p = await tx.user.update({ where: { id: platform.id }, data: { kreditTersedia: { increment: PRO_PRICE } } });
    await tx.ledger.create({
      data: {
        userId: platform.id,
        type: "FEE",
        amount: PRO_PRICE,
        balanceAfter: p.kreditTersedia,
        description: `Langganan PRO @${me.username}`,
        referenceId: sub.id,
      },
    });
    return { proUntil: endAt, balanceAfter: me.kreditTersedia };
  });
}

/** Cabut PRO yang masa berlakunya habis (dipanggil cron harian). */
export async function expirePro() {
  const now = new Date();
  const users = await db.user.updateMany({ where: { isPro: true, proUntil: { lte: now } }, data: { isPro: false } });
  const subs = await db.proSubscription.updateMany({ where: { status: "ACTIVE", endAt: { lte: now } }, data: { status: "EXPIRED" } });
  return { proExpired: users.count, subsExpired: subs.count };
}
