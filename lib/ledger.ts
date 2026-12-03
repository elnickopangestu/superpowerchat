// ============================================================
// lib/ledger.ts — OTAK KEUANGAN SUPERPOWERCHAT (PRD V1.3 section 4)
// SEMUA logika keuangan ada di sini, JANGAN di komponen.
// Aturan DB:
//  - Tidak ada tabel DOKU Sub Account.
//  - Semua keuangan hanya di User.kreditTersedia, User.kreditTerkunci, dan Ledger.
//  - Setiap perubahan Kredit WAJIB membuat baris di Ledger.
// ============================================================

import { Prisma, PrismaClient } from "@prisma/client";
import { db } from "@/lib/prisma";
import { dokuCheckout, dokuPayout } from "@/lib/doku-mock";
import { validateMessage } from "@/lib/filter";
import { SETTING_DEFAULTS, getSettings } from "@/lib/settings";

type Tx = Omit<
  PrismaClient,
  "$connect" | "$disconnect" | "$on" | "$transaction" | "$use" | "$extends"
>;

export const MIN_SUPPORT = SETTING_DEFAULTS.minSupport; // default; nilai aktif: getSettings() // Rp 1.000
export const MIN_TOPUP = SETTING_DEFAULTS.minTopup; // default; nilai aktif: getSettings() // Rp 10.000
export const MIN_WITHDRAW = SETTING_DEFAULTS.minWithdraw; // default; nilai aktif: getSettings() // Rp 100.000
export const WITHDRAW_FEE = SETTING_DEFAULTS.withdrawFee; // default; nilai aktif: getSettings() // Rp 1.500
export const FEE_PERCENT = SETTING_DEFAULTS.feePercent; // default; nilai aktif: getSettings() // fee platform 20%, creator 80%
export const HIGH_AMOUNT_THRESHOLD = SETTING_DEFAULTS.highAmountThreshold; // default; nilai aktif: getSettings() // > Rp 500.000 wajib receiver Verified
export const SUPPORT_EXPIRY_HOURS = SETTING_DEFAULTS.expiryHours; // default; nilai aktif: getSettings()

const PLATFORM_EMAIL = "platform@superpowerchat.local";

/** Akun platform (ADMIN) untuk mencatat fee 20%. */
export async function ensurePlatformUser(tx: Tx) {
  return tx.user.upsert({
    where: { email: PLATFORM_EMAIL },
    update: {},
    create: {
      email: PLATFORM_EMAIL,
      username: "platform",
      name: "Platform Superpowerchat",
      role: "ADMIN",
    },
  });
}

// ------------------------------------------------------------
// 1. Beli Kredit — satu-satunya uang masuk
// ------------------------------------------------------------
export async function topUp(userId: string, amount: number) {
  const cfg = await getSettings();
  if (!Number.isInteger(amount) || amount < cfg.minTopup) {
    throw new Error(`Beli Kredit minimal Rp ${cfg.minTopup.toLocaleString("id-ID")}.`);
  }
  const pay = await dokuCheckout(amount); // MOCK di MVP
  if (!pay.success) throw new Error("Pembayaran gagal. Coba lagi.");

  return db.$transaction(async (tx) => {
    const user = await tx.user.findUnique({ where: { id: userId } });
    if (!user) throw new Error("User tidak ditemukan.");
    const newBalance = user.kreditTersedia + amount;
    await tx.user.update({
      where: { id: userId },
      data: { kreditTersedia: { increment: amount } },
    });
    await tx.ledger.create({
      data: {
        userId,
        type: "TOPUP",
        amount: +amount,
        balanceAfter: newBalance,
        description: `Beli Kredit via DOKU (${pay.transactionId})`,
      },
    });
    return { balanceAfter: newBalance, transactionId: pay.transactionId };
  });
}

// ------------------------------------------------------------
// 2. Kirim Support — HANYA DATABASE, TIDAK ADA API DOKU
//    Kredit sender pindah dari Tersedia ke Terkunci.
// ------------------------------------------------------------
export async function sendSupport(
  senderId: string,
  receiverId: string,
  amount: number,
  message: string,
  type: string = "PERSONAL_CHAT",
  globalSupportId?: string
) {
  const cfg = await getSettings();
  if (!Number.isInteger(amount) || amount < cfg.minSupport) {
    throw new Error(`Minimal Support Rp ${cfg.minSupport.toLocaleString("id-ID")}.`);
  }
  if (senderId === receiverId) {
    throw new Error("Tidak bisa kirim Support ke diri sendiri.");
  }
  const check = validateMessage(message);
  if (!check.valid) throw new Error(check.error ?? "Pesan tidak valid.");

  return db.$transaction(async (tx) => {
    const sender = await tx.user.findUnique({ where: { id: senderId } });
    const receiver = await tx.user.findUnique({ where: { id: receiverId } });
    if (!sender || !receiver) throw new Error("User tidak ditemukan.");
    if (sender.kreditTersedia < amount) {
      throw new Error("Kredit tidak cukup. Beli Kredit dulu.");
    }
    if (sender.isBanned) throw new Error("Akun kamu diblokir. Hubungi admin.");
    if (receiver.isBanned) throw new Error("Creator ini tidak tersedia.");
    if (amount > cfg.highAmountThreshold && !receiver.isVerified) {
      throw new Error(`Creator belum terverifikasi (KYC) untuk menerima Support di atas Rp ${cfg.highAmountThreshold.toLocaleString("id-ID")}.`);
    }

    const fee = Math.floor((amount * cfg.feePercent) / 100);
    const creatorAmount = amount - fee; // 80%

    // Sender: Tersedia -= amount, Terkunci += amount
    const updatedSender = await tx.user.update({
      where: { id: senderId },
      data: {
        kreditTersedia: { decrement: amount },
        kreditTerkunci: { increment: amount },
        totalSupported: { increment: amount },
      },
    });

    const support = await tx.support.create({
      data: {
        senderId,
        receiverId,
        type,
        message,
        amount,
        feeAmount: fee,
        creatorAmount,
        status: "WAITING",
        expiresAt: new Date(Date.now() + cfg.expiryHours * 60 * 60 * 1000),
        globalSupportId: globalSupportId ?? null,
      },
    });

    // WAJIB: baris Ledger untuk setiap perubahan Kredit
    await tx.ledger.create({
      data: {
        userId: senderId,
        type: "SUPPORT_SENT",
        amount: -amount,
        balanceAfter: updatedSender.kreditTersedia,
        description: `Kamu kirim Support ke @${receiver.username}`,
        referenceId: support.id,
      },
    });

    return { supportId: support.id, fee, creatorAmount };
  });
}

// ------------------------------------------------------------
// 3. Balas Support — HANYA DATABASE
//    Receiver dapat 80%, platform 20% dicatat di Ledger FEE.
// ------------------------------------------------------------
export async function replySupport(supportId: string, replyMessage: string) {
  const check = validateMessage(replyMessage);
  if (!check.valid) throw new Error(check.error ?? "Balasan tidak valid.");

  return db.$transaction(async (tx) => {
    const support = await tx.support.findUnique({
      where: { id: supportId },
      include: { sender: true, receiver: true },
    });
    if (!support) throw new Error("Support tidak ditemukan.");
    if (support.status !== "WAITING") {
      throw new Error("Support ini sudah tidak bisa dibalas.");
    }
    if (support.expiresAt.getTime() < Date.now()) {
      throw new Error("Waktu balas 24 jam sudah lewat. Support akan direfund otomatis.");
    }

    const now = new Date();

    await tx.support.update({
      where: { id: supportId },
      data: { status: "REPLIED", replyMessage, repliedAt: now },
    });

    // Sender: Terkunci -= amount
    await tx.user.update({
      where: { id: support.senderId },
      data: { kreditTerkunci: { decrement: support.amount } },
    });

    // Receiver: Tersedia += creatorAmount (80%)
    const updatedReceiver = await tx.user.update({
      where: { id: support.receiverId },
      data: {
        kreditTersedia: { increment: support.creatorAmount },
        totalEarned: { increment: support.creatorAmount },
      },
    });

    // Platform fee (20%) dicatat di Ledger khusus userId = PLATFORM
    const platform = await ensurePlatformUser(tx);
    const updatedPlatform = await tx.user.update({
      where: { id: platform.id },
      data: { kreditTersedia: { increment: support.feeAmount } },
    });
    await tx.ledger.create({
      data: {
        userId: platform.id,
        type: "FEE",
        amount: +support.feeAmount,
        balanceAfter: updatedPlatform.kreditTersedia,
        description: `Fee dari Support @${support.sender.username} → @${support.receiver.username}`,
        referenceId: support.id,
      },
    });

    // Ledger untuk Receiver
    await tx.ledger.create({
      data: {
        userId: support.receiverId,
        type: "SUPPORT_RECEIVED",
        amount: +support.creatorAmount,
        balanceAfter: updatedReceiver.kreditTersedia,
        description: `Kamu membalas Support dari @${support.sender.username}`,
        referenceId: support.id,
      },
    });

    // Statistik receiver: response rate & rata-rata waktu balas
    const [repliedCount, expiredCount] = await Promise.all([
      tx.support.count({ where: { receiverId: support.receiverId, status: "REPLIED" } }),
      tx.support.count({ where: { receiverId: support.receiverId, status: "EXPIRED" } }),
    ]);
    const decided = repliedCount + expiredCount;
    const responseRate = decided > 0 ? Math.round((repliedCount / decided) * 1000) / 10 : 100;
    const minutes = Math.max(
      0,
      Math.round((now.getTime() - support.createdAt.getTime()) / 60000)
    );
    const avgResponseMinutes =
      repliedCount > 0
        ? Math.round(
            (support.receiver.avgResponseMinutes * (repliedCount - 1) + minutes) / repliedCount
          )
        : support.receiver.avgResponseMinutes;
    await tx.user.update({
      where: { id: support.receiverId },
      data: { responseRate, avgResponseMinutes },
    });

    // Laporan Global Support
    if (support.globalSupportId) {
      await tx.globalSupport.update({
        where: { id: support.globalSupportId },
        data: { totalReplied: { increment: 1 } },
      });
    }

    return { supportId, repliedAt: now };
  });
}

// ------------------------------------------------------------
// 4. Expired / Refund Otomatis — dipanggil Cron Job tiap 5 menit
// ------------------------------------------------------------
export async function checkExpiredSupports() {
  const expiredList = await db.support.findMany({
    where: { status: "WAITING", expiresAt: { lt: new Date() } },
    take: 200,
    include: { receiver: true },
  });

  let processed = 0;
  for (const s of expiredList) {
    try {
      await db.$transaction(async (tx) => {
        const cur = await tx.support.findUnique({ where: { id: s.id } });
        if (!cur || cur.status !== "WAITING") return;

        const sender = await tx.user.update({
          where: { id: s.senderId },
          data: {
            kreditTerkunci: { decrement: s.amount },
            kreditTersedia: { increment: s.amount }, // uang kembali 100%
          },
        });

        await tx.support.update({
          where: { id: s.id },
          data: { status: "EXPIRED" },
        });

        await tx.ledger.create({
          data: {
            userId: s.senderId,
            type: "REFUND",
            amount: +s.amount,
            balanceAfter: sender.kreditTersedia,
            description: `Refund: Support ke @${s.receiver.username} tidak dibalas dalam 24 jam`,
            referenceId: s.id,
          },
        });

        if (s.globalSupportId) {
          await tx.globalSupport.update({
            where: { id: s.globalSupportId },
            data: { totalExpired: { increment: 1 }, totalRefunded: { increment: s.amount } },
          });
        }
        processed++;
      });
    } catch {
      // lanjut ke support berikutnya
    }
  }
  return { expired: processed };
}

// ------------------------------------------------------------
// 5. Withdraw — satu-satunya uang keluar
// ------------------------------------------------------------
export async function withdraw(userId: string, amount: number) {
  const cfg = await getSettings();
  if (!Number.isInteger(amount) || amount < cfg.minWithdraw) {
    throw new Error(`Minimal Cairkan Kredit Rp ${cfg.minWithdraw.toLocaleString("id-ID")}.`);
  }

  const user = await db.user.findUnique({ where: { id: userId } });
  if (!user) throw new Error("User tidak ditemukan.");
  if (user.isBanned) throw new Error("Akun kamu diblokir. Hubungi admin.");
  if (user.kycStatus !== "VERIFIED") {
    throw new Error("Verifikasi KTP dulu untuk Cairkan Kredit.");
  }
  if (user.kreditTersedia < amount) {
    throw new Error("Kredit tidak cukup untuk dicairkan.");
  }
  if (!user.bankAccount || !user.bankName) {
    throw new Error("Lengkapi data rekening di Settings KYC dulu.");
  }

  const fee = user.isPro ? 0 : cfg.withdrawFee; // PRO: withdraw gratis
  const payout = await dokuPayout(amount - fee, user.bankAccount); // MOCK di MVP
  if (!payout.success) throw new Error("Payout gagal. Coba lagi.");

  return db.$transaction(async (tx) => {
    const updated = await tx.user.update({
      where: { id: userId },
      data: { kreditTersedia: { decrement: amount } },
    });
    await tx.ledger.create({
      data: {
        userId,
        type: "WITHDRAW",
        amount: -amount,
        balanceAfter: updated.kreditTersedia,
        description: `Cairkan Kredit ke ${user.bankName} ••••${user.bankAccount!.slice(-4)} (biaya Rp ${fee}, diterima Rp ${amount - fee}) — ${payout.payoutId}`,
      },
    });
    return { received: amount - fee, fee, payoutId: payout.payoutId, balanceAfter: updated.kreditTersedia };
  });
}

// ------------------------------------------------------------
// 6. Global Support — sebar Support ke banyak Creator sekaligus
// ------------------------------------------------------------
export async function createGlobalSupport(
  creatorId: string,
  totalBudget: number,
  perCreatorAmount: number,
  targetCountRequested: number,
  targetCategory: string,
  message: string
) {
  const cfg = await getSettings();
  if (!Number.isInteger(perCreatorAmount) || perCreatorAmount < cfg.minSupport) {
    throw new Error(`Per Creator minimal Rp ${cfg.minSupport.toLocaleString("id-ID")}.`);
  }
  if (!Number.isInteger(totalBudget) || totalBudget < 10000) {
    throw new Error("Total Budget minimal Rp 10.000.");
  }

  const count = Math.floor(totalBudget / perCreatorAmount);
  if (count < 1) throw new Error("Total Budget tidak cukup untuk 1 Creator.");
  const charge = count * perCreatorAmount;

  const check = validateMessage(message);
  if (!check.valid) throw new Error(check.error ?? "Pesan tidak valid.");

  // Cari target Creator sesuai targetCategory: random (ALL/RANDOM) atau top
  const where: Prisma.UserWhereInput = {
    role: "USER",
    isBanned: false,
    id: { not: creatorId },
  };
  if (targetCategory === "PRO_ONLY") where.isPro = true;
  else if (targetCategory !== "ALL" && targetCategory !== "RANDOM") {
    where.category = targetCategory;
  }
  // Kalau nominal per creator tinggi, hanya Creator Verified yang boleh menerima
  if (perCreatorAmount > cfg.highAmountThreshold) where.isVerified = true;

  const pool = await db.user.findMany({
    where,
    orderBy: { totalEarned: "desc" },
    select: { id: true },
  });
  if (pool.length === 0) {
    throw new Error("Tidak ada Creator yang cocok dengan target ini.");
  }

  let targetIds: string[];
  const shuffled = [...pool].sort(() => Math.random() - 0.5);
  if (targetCategory === "ALL" || targetCategory === "RANDOM") {
    targetIds = shuffled.slice(0, count).map((u) => u.id);
  } else {
    targetIds = pool.slice(0, count).map((u) => u.id); // top by totalEarned
  }

  const sender = await db.user.findUnique({ where: { id: creatorId } });
  if (!sender) throw new Error("User tidak ditemukan.");
  if (sender.kreditTersedia < charge) {
    throw new Error(`Kredit tidak cukup. Butuh Rp ${charge.toLocaleString("id-ID")}.`);
  }

  const gs = await db.globalSupport.create({
    data: {
      creatorId,
      totalBudget: charge,
      perCreatorAmount,
      targetCount: 0,
      targetCategory,
      message,
    },
  });

  let sent = 0;
  for (const receiverId of targetIds) {
    try {
      await sendSupport(creatorId, receiverId, perCreatorAmount, message, "GLOBAL_SUPPORT", gs.id);
      sent++;
    } catch {
      // skip target yang gagal, lanjut ke berikutnya
    }
  }

  if (sent === 0) {
    await db.globalSupport.delete({ where: { id: gs.id } });
    throw new Error("Tidak ada Support yang berhasil terkirim.");
  }

  await db.globalSupport.update({
    where: { id: gs.id },
    data: { targetCount: sent },
  });

  return { globalSupportId: gs.id, sent, charge: sent * perCreatorAmount };
}

// ------------------------------------------------------------
// 7. ADMIN — koreksi saldo manual & refund paksa (selalu menulis Ledger)
// ------------------------------------------------------------

/** Tambah/kurangi Kredit Tersedia user. amount positif = tambah, negatif = kurangi. */
export async function adminAdjustBalance(userId: string, amount: number, reason: string) {
  if (!Number.isInteger(amount) || amount === 0) throw new Error("Nominal harus bilangan bulat selain 0.");
  if (Math.abs(amount) > 100_000_000) throw new Error("Maksimal koreksi Rp 100.000.000 per aksi.");
  if (reason.trim().length < 5) throw new Error("Alasan koreksi wajib diisi (min. 5 karakter).");

  return db.$transaction(async (tx) => {
    const user = await tx.user.findUnique({ where: { id: userId } });
    if (!user) throw new Error("User tidak ditemukan.");
    if (user.kreditTersedia + amount < 0) throw new Error("Saldo tidak boleh jadi negatif.");
    const updated = await tx.user.update({
      where: { id: userId },
      data: { kreditTersedia: { increment: amount } },
    });
    await tx.ledger.create({
      data: {
        userId,
        type: "ADJUSTMENT",
        amount,
        balanceAfter: updated.kreditTersedia,
        description: `Koreksi admin: ${reason.trim().slice(0, 200)}`,
      },
    });
    return { balanceAfter: updated.kreditTersedia };
  });
}

/** Refund 100% Support yang masih WAITING sebelum waktunya (mis. sengketa). */
export async function adminRefundSupport(supportId: string, reason: string) {
  if (reason.trim().length < 5) throw new Error("Alasan refund wajib diisi (min. 5 karakter).");
  return db.$transaction(async (tx) => {
    const s = await tx.support.findUnique({ where: { id: supportId }, include: { receiver: true } });
    if (!s) throw new Error("Support tidak ditemukan.");
    if (s.status !== "WAITING") throw new Error("Hanya Support berstatus Menunggu Balasan yang bisa direfund.");
    const sender = await tx.user.update({
      where: { id: s.senderId },
      data: { kreditTerkunci: { decrement: s.amount }, kreditTersedia: { increment: s.amount } },
    });
    await tx.support.update({ where: { id: s.id }, data: { status: "REFUNDED" } });
    await tx.ledger.create({
      data: {
        userId: s.senderId,
        type: "REFUND",
        amount: +s.amount,
        balanceAfter: sender.kreditTersedia,
        description: `Refund admin: Support ke @${s.receiver.username} (${reason.trim().slice(0, 150)})`,
        referenceId: s.id,
      },
    });
    if (s.globalSupportId) {
      await tx.globalSupport.update({
        where: { id: s.globalSupportId },
        data: { totalRefunded: { increment: s.amount } },
      });
    }
    return { refunded: s.amount };
  });
}
