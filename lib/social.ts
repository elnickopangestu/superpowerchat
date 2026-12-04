// ============================================================
// lib/social.ts — Status, Global (Earn), Claim, Follow, Pesan, Notifikasi
// Semua perubahan uang memakai db.$transaction + guard atomik
// (updateMany bersyarat) supaya tidak ada dobel claim / dobel refund.
// Setiap perubahan kredit WAJIB menulis baris Ledger.
// ============================================================

import { db } from "@/lib/prisma";
import { validateMessage } from "@/lib/filter";
import { ensurePlatformUser } from "@/lib/ledger";
import { getSettings } from "@/lib/settings";

export const MIN_PER_CLAIM = 100; // Rp100 per orang (bisa lebih)
export const MIN_GLOBAL_TARGET = 100; // minimal 100 orang
export const MIN_GLOBAL_BUDGET = 10000; // minimal Rp10.000
export const GLOBAL_EXPIRY_HOURS = 24;
export const CONV_EXPIRY_HOURS = 24;
export const MIN_REPLY_WORDS = 2;
export const BIO_MAX = 500;

export function countWords(s: string): number {
  return (s || "").trim().split(/\s+/).filter(Boolean).length;
}

const hours = (h: number) => h * 3600 * 1000;

// ------------------------------------------------------------
// Notifikasi + mention
// ------------------------------------------------------------
type NotifInput = {
  userId: string;
  actorId?: string | null;
  type: "FOLLOW" | "CLAIM" | "EARN" | "MENTION" | "DONATION" | "MESSAGE" | "LIKE" | "COMMENT" | "REPOST";
  statusId?: string | null;
  amount?: number;
  text?: string;
};

export async function notify(tx: Pick<typeof db, "notification">, n: NotifInput) {
  if (n.actorId && n.actorId === n.userId) return;
  await tx.notification.create({
    data: {
      userId: n.userId,
      actorId: n.actorId ?? null,
      type: n.type,
      statusId: n.statusId ?? null,
      amount: n.amount ?? 0,
      text: (n.text ?? "").slice(0, 140),
    },
  });
}

export function extractMentions(text: string): string[] {
  const out = new Set<string>();
  for (const m of text.matchAll(/(^|\s)@([A-Za-z0-9_]{3,20})/g)) out.add(m[2]);
  return [...out].slice(0, 10);
}

export async function notifyMentions(
  tx: typeof db,
  actorId: string,
  text: string,
  statusId: string | null,
  skip: string[] = []
) {
  const names = extractMentions(text);
  if (!names.length) return;
  const users = await tx.user.findMany({ where: { OR: names.map((u) => ({ username: u })) }, select: { id: true } });
  for (const u of users) {
    if (skip.includes(u.id)) continue;
    await notify(tx, { userId: u.id, actorId, type: "MENTION", statusId, text });
  }
}

// ------------------------------------------------------------
// Status
// ------------------------------------------------------------
export async function createStatus(
  authorId: string,
  body: string,
  global?: { perClaimAmount: number; targetCount: number } | null
) {
  const check = validateMessage(body);
  if (!check.valid) throw new Error(check.error ?? "Status tidak valid.");
  const text = body.trim();
  const status = await db.status.create({ data: { authorId, body: text } });
  await notifyMentions(db, authorId, text, status.id);
  if (global) await sendToGlobal(status.id, authorId, global.perClaimAmount, global.targetCount);
  return status;
}

/** Kirim status ke Global: potong saldo donatur (atomik), aktif 24 jam. */
export async function sendToGlobal(statusId: string, userId: string, perClaimAmount: number, targetCount: number) {
  if (!Number.isInteger(perClaimAmount) || perClaimAmount < MIN_PER_CLAIM) {
    throw new Error("Minimal Rp100 per orang.");
  }
  if (!Number.isInteger(targetCount) || targetCount < MIN_GLOBAL_TARGET) {
    throw new Error("Minimal untuk 100 orang.");
  }
  const budget = perClaimAmount * targetCount;
  if (budget < MIN_GLOBAL_BUDGET) throw new Error("Support Global minimal Rp10.000.");
  if (budget > 1_000_000_000) throw new Error("Nominal terlalu besar.");

  return db.$transaction(async (tx) => {
    const s = await tx.status.findUnique({ where: { id: statusId } });
    if (!s || s.authorId !== userId) throw new Error("Status tidak ditemukan.");
    if (s.isGlobal) throw new Error("Status ini sudah dikirim ke Global.");

    // Potong saldo hanya jika cukup (guard atomik).
    const dec = await tx.user.updateMany({
      where: { id: userId, kreditTersedia: { gte: budget } },
      data: { kreditTersedia: { decrement: budget } },
    });
    if (dec.count !== 1) throw new Error("Kredit tidak cukup. Top Up dulu.");
    const user = await tx.user.findUnique({ where: { id: userId } });

    // Guard: hanya satu proses yang bisa mengubah isGlobal false -> true.
    const upd = await tx.status.updateMany({
      where: { id: statusId, isGlobal: false },
      data: {
        isGlobal: true,
        perClaimAmount,
        targetCount,
        budget,
        globalState: "ACTIVE",
        globalExpiresAt: new Date(Date.now() + hours(GLOBAL_EXPIRY_HOURS)),
      },
    });
    if (upd.count !== 1) throw new Error("Status ini sudah dikirim ke Global.");

    await tx.ledger.create({
      data: {
        userId,
        type: "GLOBAL_SEND",
        amount: -budget,
        balanceAfter: user!.kreditTersedia,
        description: `Send to Global: ${targetCount} orang × Rp${perClaimAmount}`,
        referenceId: statusId,
      },
    });
    return { statusId, budget };
  });
}

/**
 * Support langsung dari halaman profil kreator.
 * Dana dipotong dari saldo pengirim, dibuat status (tampil di feeds pengirim) yang hanya
 * bisa di-claim kreator tujuan selama 24 jam (balas minimal 2 kata, Rp penuh tanpa fee).
 * Sisa yang tidak di-claim dikembalikan oleh expireGlobals().
 */
export async function supportFromProfile(senderId: string, receiverUsername: string, amount: number, message: string) {
  if (!Number.isInteger(amount) || amount < MIN_PER_CLAIM) throw new Error("Minimal Support Rp100.");
  if (amount > 1_000_000_000) throw new Error("Nominal terlalu besar.");
  const check = validateMessage(message);
  if (!check.valid) throw new Error(check.error ?? "Pesan tidak valid.");
  const text = message.trim();
  const receiver = await db.user.findUnique({ where: { username: receiverUsername } });
  if (!receiver || receiver.username === "platform") throw new Error("Creator tidak ditemukan.");
  if (receiver.id === senderId) throw new Error("Tidak bisa kirim Support ke diri sendiri.");

  return db.$transaction(async (tx) => {
    const dec = await tx.user.updateMany({
      where: { id: senderId, kreditTersedia: { gte: amount } },
      data: { kreditTersedia: { decrement: amount } },
    });
    if (dec.count !== 1) throw new Error("Kredit tidak cukup. Top Up dulu.");
    const sender = await tx.user.findUnique({ where: { id: senderId } });
    const status = await tx.status.create({
      data: {
        authorId: senderId,
        body: text,
        targetUserId: receiver.id,
        perClaimAmount: amount,
        targetCount: 1,
        budget: amount,
        globalState: "ACTIVE",
        globalExpiresAt: new Date(Date.now() + hours(GLOBAL_EXPIRY_HOURS)),
      },
    });
    await tx.ledger.create({
      data: {
        userId: senderId,
        type: "SUPPORT_SENT",
        amount: -amount,
        balanceAfter: sender!.kreditTersedia,
        description: `Support ke @${receiver.username}`,
        referenceId: status.id,
      },
    });
    await notify(tx, { userId: receiver.id, actorId: senderId, type: "DONATION", statusId: status.id, amount, text });
    return { statusId: status.id, amount };
  });
}

// ------------------------------------------------------------
// Claim: balas minimal 2 kata, dapat uang per orang
// ------------------------------------------------------------
export async function claimStatus(statusId: string, claimerId: string, reply: string) {
  const text = (reply || "").trim();
  if (countWords(text) < MIN_REPLY_WORDS) throw new Error("Balasan minimal 2 kata.");
  const check = validateMessage(text);
  if (!check.valid) throw new Error(check.error ?? "Balasan tidak valid.");

  try {
    return await db.$transaction(async (tx) => {
      const s = await tx.status.findUnique({ where: { id: statusId } });
      if (!s || (!s.isGlobal && !s.targetUserId)) throw new Error("Status tidak ditemukan.");
      if (s.authorId === claimerId) throw new Error("Tidak bisa claim status sendiri.");
      if (s.targetUserId && s.targetUserId !== claimerId) throw new Error("Support ini ditujukan untuk akun lain.");
      const now = new Date();
      if (s.globalState !== "ACTIVE" || !s.globalExpiresAt || s.globalExpiresAt <= now) {
        throw new Error("Status ini sudah berakhir.");
      }

      // Guard kuota: hanya naik bila masih ada slot dan belum kedaluwarsa.
      const slot = await tx.status.updateMany({
        where: {
          id: statusId,
          globalState: "ACTIVE",
          globalExpiresAt: { gt: now },
          claimedCount: { lt: s.targetCount },
        },
        data: { claimedCount: { increment: 1 } },
      });
      if (slot.count !== 1) throw new Error("Kuota status ini sudah habis.");

      // Unique (statusId, claimerId) menolak claim ganda (rollback seluruh transaksi).
      await tx.claim.create({
        data: { statusId, claimerId, replyBody: text, amount: s.perClaimAmount },
      });
      // Semua balasan masuk ke komentar (balasan claim ditandai isClaim).
      await tx.comment.create({ data: { statusId, authorId: claimerId, body: text, isClaim: true } });

      const claimer = await tx.user.update({
        where: { id: claimerId },
        data: { kreditTersedia: { increment: s.perClaimAmount }, totalEarned: { increment: s.perClaimAmount } },
      });
      await tx.ledger.create({
        data: {
          userId: claimerId,
          type: "CLAIM_EARN",
          amount: s.perClaimAmount,
          balanceAfter: claimer.kreditTersedia,
          description: s.targetUserId ? "Claim Support dari profil" : "Claim status Global",
          referenceId: statusId,
        },
      });
      await tx.user.update({ where: { id: s.authorId }, data: { totalSupported: { increment: s.perClaimAmount } } });

      const filled = await tx.status.findUnique({ where: { id: statusId }, select: { claimedCount: true, targetCount: true } });
      if (filled && filled.claimedCount >= filled.targetCount) {
        await tx.status.updateMany({ where: { id: statusId, globalState: "ACTIVE" }, data: { globalState: "FULL" } });
      }

      await notify(tx, { userId: claimerId, actorId: s.authorId, type: "EARN", statusId, amount: s.perClaimAmount, text: "Claim berhasil" });
      await notify(tx, { userId: s.authorId, actorId: claimerId, type: "CLAIM", statusId, amount: s.perClaimAmount, text });
      await notifyMentions(tx as typeof db, claimerId, text, statusId, [s.authorId]);
      return { amount: s.perClaimAmount };
    });
  } catch (e: any) {
    if (e?.code === "P2002") throw new Error("Kamu sudah claim status ini.");
    throw e;
  }
}

/** Kedaluwarsa 24 jam: sisa budget yang belum diclaim kembali ke donatur (sekali saja). */
export async function expireGlobals(limit = 50) {
  const due = await db.status.findMany({
    where: { globalState: "ACTIVE", globalExpiresAt: { lte: new Date() } },
    select: { id: true },
    take: limit,
  });
  let n = 0;
  for (const { id } of due) {
    await db.$transaction(async (tx) => {
      // Guard: hanya satu proses yang berhasil mengubah ACTIVE -> EXPIRED.
      const g = await tx.status.updateMany({ where: { id, globalState: "ACTIVE" }, data: { globalState: "EXPIRED" } });
      if (g.count !== 1) return;
      const s = await tx.status.findUnique({ where: { id } });
      if (!s) return;
      const refund = s.budget - s.claimedCount * s.perClaimAmount;
      if (refund > 0) {
        const u = await tx.user.update({ where: { id: s.authorId }, data: { kreditTersedia: { increment: refund } } });
        await tx.status.update({ where: { id }, data: { refundedAmount: refund } });
        await tx.ledger.create({
          data: {
            userId: s.authorId,
            type: "GLOBAL_REFUND",
            amount: refund,
            balanceAfter: u.kreditTersedia,
            description: "Sisa budget Global dikembalikan",
            referenceId: id,
          },
        });
        await notify(tx, { userId: s.authorId, type: "EARN", statusId: id, amount: refund, text: "Sisa budget dikembalikan" });
      }
      n++;
    });
  }
  return n;
}

// ------------------------------------------------------------
// Follow
// ------------------------------------------------------------
export async function toggleFollow(followerId: string, targetUsername: string) {
  const target = await db.user.findUnique({ where: { username: targetUsername } });
  if (!target) throw new Error("Pengguna tidak ditemukan.");
  if (target.id === followerId) throw new Error("Tidak bisa follow diri sendiri.");
  const existing = await db.follow.findUnique({
    where: { followerId_followingId: { followerId, followingId: target.id } },
  });
  if (existing) {
    await db.follow.delete({ where: { id: existing.id } });
    return { following: false };
  }
  try {
    await db.follow.create({ data: { followerId, followingId: target.id } });
    await notify(db, { userId: target.id, actorId: followerId, type: "FOLLOW" });
  } catch (e: any) {
    if (e?.code !== "P2002") throw e;
  }
  return { following: true };
}

// ------------------------------------------------------------
// Views: unik per penonton per status
// ------------------------------------------------------------
export async function recordViews(statusIds: string[], viewerKey: string) {
  const ids = [...new Set(statusIds)].slice(0, 50);
  let added = 0;
  for (const statusId of ids) {
    try {
      await db.$transaction(async (tx) => {
        const st = await tx.status.findUnique({ where: { id: statusId }, select: { id: true } });
        if (!st) return;
        await tx.statusView.create({ data: { statusId, viewerKey } });
        await tx.status.update({ where: { id: statusId }, data: { viewCount: { increment: 1 } } });
        added++;
      });
    } catch (e: any) {
      if (e?.code !== "P2002") throw e;
    }
  }
  return added;
}

// ------------------------------------------------------------
// Pesan (teks saja)
//  REQUEST : pengirim bayar rate card penerima, uang dikunci (escrow) maks 24 jam.
//  VIP     : penerima membalas >= 2 kata -> uang cair (80% penerima / 20% platform).
//            Setelah itu setiap pesan pengirim bayar rate card langsung; penerima gratis.
//  EXPIRED : tidak dibalas 24 jam -> uang kembali 100%.
// ------------------------------------------------------------
async function lockFromSender(tx: any, senderId: string, amount: number, convId: string) {
  const dec = await tx.user.updateMany({
    where: { id: senderId, kreditTersedia: { gte: amount } },
    data: { kreditTersedia: { decrement: amount }, kreditTerkunci: { increment: amount } },
  });
  if (dec.count !== 1) throw new Error("Kredit tidak cukup. Top Up dulu.");
  const u = await tx.user.findUnique({ where: { id: senderId } });
  await tx.ledger.create({
    data: { userId: senderId, type: "MESSAGE_SENT", amount: -amount, balanceAfter: u.kreditTersedia, description: "Pesan (dikunci sampai dibalas)", referenceId: convId },
  });
}

async function payRecipient(tx: any, fromId: string, toId: string, amount: number, convId: string, fromLocked: boolean) {
  const fee = Math.floor((amount * (await getSettings(tx)).feePercent) / 100);
  const net = amount - fee;
  if (fromLocked) {
    await tx.user.update({ where: { id: fromId }, data: { kreditTerkunci: { decrement: amount } } });
  } else {
    const dec = await tx.user.updateMany({
      where: { id: fromId, kreditTersedia: { gte: amount } },
      data: { kreditTersedia: { decrement: amount } },
    });
    if (dec.count !== 1) throw new Error("Kredit tidak cukup. Top Up dulu.");
    const f = await tx.user.findUnique({ where: { id: fromId } });
    await tx.ledger.create({
      data: { userId: fromId, type: "MESSAGE_SENT", amount: -amount, balanceAfter: f.kreditTersedia, description: "Pesan VIP", referenceId: convId },
    });
  }
  const r = await tx.user.update({
    where: { id: toId },
    data: { kreditTersedia: { increment: net }, totalEarned: { increment: net } },
  });
  await tx.ledger.create({
    data: { userId: toId, type: "MESSAGE_RECEIVED", amount: net, balanceAfter: r.kreditTersedia, description: "Pesan diterima", referenceId: convId },
  });
  const platform = await ensurePlatformUser(tx);
  const p = await tx.user.update({ where: { id: platform.id }, data: { kreditTersedia: { increment: fee } } });
  await tx.ledger.create({
    data: { userId: platform.id, type: "FEE", amount: fee, balanceAfter: p.kreditTersedia, description: "Fee 20% pesan", referenceId: convId },
  });
  return net;
}

export async function startOrSendMessage(senderId: string, recipientUsername: string, body: string) {
  const check = validateMessage(body);
  if (!check.valid) throw new Error(check.error ?? "Pesan tidak valid.");
  const text = body.trim();
  const recipient = await db.user.findUnique({ where: { username: recipientUsername } });
  if (!recipient) throw new Error("Pengguna tidak ditemukan.");
  if (recipient.id === senderId) throw new Error("Tidak bisa kirim pesan ke diri sendiri.");
  const price = recipient.chatPrice;

  return db.$transaction(async (tx) => {
    let conv = await tx.conversation.findUnique({
      where: { initiatorId_recipientId: { initiatorId: senderId, recipientId: recipient.id } },
    });
    if (!conv) {
      conv = await tx.conversation.create({
        data: { initiatorId: senderId, recipientId: recipient.id, state: "REQUEST", expiresAt: new Date(Date.now() + hours(CONV_EXPIRY_HOURS)) },
      });
    } else if (conv.state === "REQUEST" && conv.expiresAt > new Date()) {
      throw new Error("Menunggu balasan. Pesan berikutnya bisa dikirim setelah dibalas.");
    }

    if (conv.state === "VIP") {
      await tx.directMessage.create({ data: { conversationId: conv.id, authorId: senderId, body: text, amount: price } });
      await payRecipient(tx, senderId, recipient.id, price, conv.id, false);
      await tx.conversation.update({ where: { id: conv.id }, data: { lastMessageAt: new Date() } });
    } else {
      // Permintaan baru (atau diajukan ulang setelah EXPIRED): uang dikunci 24 jam.
      await lockFromSender(tx, senderId, price, conv.id);
      await tx.directMessage.create({ data: { conversationId: conv.id, authorId: senderId, body: text, amount: price } });
      await tx.conversation.update({
        where: { id: conv.id },
        data: { state: "REQUEST", expiresAt: new Date(Date.now() + hours(CONV_EXPIRY_HOURS)), lastMessageAt: new Date() },
      });
    }
    await notify(tx, { userId: recipient.id, actorId: senderId, type: "MESSAGE", amount: price, text });
    return { conversationId: conv.id, state: conv.state === "VIP" ? "VIP" : "REQUEST", amount: price };
  });
}

export async function replyMessage(conversationId: string, userId: string, body: string) {
  const text = (body || "").trim();
  const check = validateMessage(text);
  if (!check.valid) throw new Error(check.error ?? "Pesan tidak valid.");

  const conv = await db.conversation.findUnique({ where: { id: conversationId } });
  if (!conv) throw new Error("Percakapan tidak ditemukan.");
  if (conv.initiatorId === userId) {
    // Pengirim lanjut mengirim di percakapan VIP: bayar rate card penerima.
    const r = await db.user.findUnique({ where: { id: conv.recipientId } });
    if (!r) throw new Error("Pengguna tidak ditemukan.");
    return startOrSendMessage(userId, r.username, text);
  }
  if (conv.recipientId !== userId) throw new Error("Tidak punya akses.");

  return db.$transaction(async (tx) => {
    const c = await tx.conversation.findUnique({ where: { id: conversationId } });
    if (!c) throw new Error("Percakapan tidak ditemukan.");
    if (c.state === "VIP") {
      await tx.directMessage.create({ data: { conversationId, authorId: userId, body: text } });
      await tx.conversation.update({ where: { id: conversationId }, data: { lastMessageAt: new Date() } });
      await notify(tx, { userId: c.initiatorId, actorId: userId, type: "MESSAGE", text });
      return { state: "VIP" };
    }
    if (c.state !== "REQUEST" || c.expiresAt <= new Date()) throw new Error("Permintaan ini sudah kedaluwarsa.");
    if (countWords(text) < MIN_REPLY_WORDS) throw new Error("Balasan minimal 2 kata.");

    // Guard: hanya satu balasan yang boleh mengubah REQUEST -> VIP (cairkan uang sekali).
    const g = await tx.conversation.updateMany({
      where: { id: conversationId, state: "REQUEST", expiresAt: { gt: new Date() } },
      data: { state: "VIP", lastMessageAt: new Date() },
    });
    if (g.count !== 1) throw new Error("Permintaan ini sudah diproses.");
    const first = await tx.directMessage.findFirst({
      where: { conversationId, authorId: c.initiatorId },
      orderBy: { createdAt: "desc" },
    });
    await tx.directMessage.create({ data: { conversationId, authorId: userId, body: text } });
    const amount = first?.amount ?? 0;
    const net = await payRecipient(tx, c.initiatorId, userId, amount, conversationId, true);
    await notify(tx, { userId, actorId: c.initiatorId, type: "EARN", amount: net, text: "Pesan dibalas" });
    await notify(tx, { userId: c.initiatorId, actorId: userId, type: "MESSAGE", text });
    return { state: "VIP" };
  });
}

/** Kembalikan uang pesan yang tidak dibalas 24 jam (sekali saja per percakapan). */
export async function expireConversations(limit = 50) {
  const due = await db.conversation.findMany({
    where: { state: "REQUEST", expiresAt: { lte: new Date() } },
    select: { id: true },
    take: limit,
  });
  for (const { id } of due) {
    await db.$transaction(async (tx) => {
      const g = await tx.conversation.updateMany({ where: { id, state: "REQUEST" }, data: { state: "EXPIRED" } });
      if (g.count !== 1) return;
      const c = await tx.conversation.findUnique({ where: { id } });
      const m = await tx.directMessage.findFirst({ where: { conversationId: id, authorId: c!.initiatorId }, orderBy: { createdAt: "desc" } });
      const amount = m?.amount ?? 0;
      if (amount > 0) {
        const u = await tx.user.update({
          where: { id: c!.initiatorId },
          data: { kreditTerkunci: { decrement: amount }, kreditTersedia: { increment: amount } },
        });
        await tx.ledger.create({
          data: { userId: c!.initiatorId, type: "REFUND", amount, balanceAfter: u.kreditTersedia, description: "Pesan tidak dibalas 24 jam, uang kembali", referenceId: id },
        });
        await notify(tx, { userId: c!.initiatorId, type: "EARN", amount, text: "Uang kembali 100%" });
      }
    });
  }
}

/** Dipanggil saat halaman dibuka + cron harian. */
export async function runExpiry() {
  await expireGlobals();
  await expireConversations();
}

// ------------------------------------------------------------
// Profil & leaderboard
// ------------------------------------------------------------
export async function profileStats(userId: string) {
  const [views, followers, following, user] = await Promise.all([
    db.status.aggregate({ where: { authorId: userId }, _sum: { viewCount: true } }),
    db.follow.count({ where: { followingId: userId } }),
    db.follow.count({ where: { followerId: userId } }),
    db.user.findUnique({ where: { id: userId }, select: { totalEarned: true } }),
  ]);
  return { views: views._sum.viewCount ?? 0, followers, following, earned: user?.totalEarned ?? 0 };
}

/** Top 100 supporter: total uang yang benar-benar terpakai di status Global. */
export async function topSupporters(limit = 100) {
  const rows = await db.status.groupBy({
    by: ["authorId"],
    where: { isGlobal: true },
    _sum: { budget: true, refundedAmount: true },
  });
  const ranked = rows
    .map((r) => ({ userId: r.authorId, total: (r._sum.budget ?? 0) - (r._sum.refundedAmount ?? 0) }))
    .filter((r) => r.total > 0)
    .sort((a, b) => b.total - a.total)
    .slice(0, limit);
  const users = await db.user.findMany({
    where: { id: { in: ranked.map((r) => r.userId) } },
    select: { id: true, username: true, name: true, isVerified: true, isPro: true, blueForever: true, avatarUrl: true },
  });
  const map = new Map(users.map((u) => [u.id, u]));
  return ranked.flatMap((r, i) => (map.get(r.userId) ? [{ rank: i + 1, total: r.total, ...map.get(r.userId)! }] : []));
}

/** Top 100 creator: dari total earn. */
export async function topCreatorsByEarn(limit = 100) {
  const users = await db.user.findMany({
    where: { role: "USER", totalEarned: { gt: 0 } },
    orderBy: { totalEarned: "desc" },
    take: limit,
    select: { id: true, username: true, name: true, isVerified: true, isPro: true, blueForever: true, totalEarned: true },
  });
  return users.map((u, i) => ({ rank: i + 1, total: u.totalEarned, ...u }));
}

/** Leaderboard "yang support kita": pengirim Claim-nya status kita tidak termasuk; yang dihitung
 *  adalah siapa yang membayar kita (pesan berbayar). Ditambah donatur yang statusnya kita claim. */
export async function myTopSupporters(userId: string, limit = 20) {
  const [claims, msgs] = await Promise.all([
    db.claim.findMany({ where: { claimerId: userId }, select: { amount: true, status: { select: { authorId: true } } } }),
    db.directMessage.findMany({
      where: { amount: { gt: 0 }, conversation: { recipientId: userId, state: { in: ["VIP"] } } },
      select: { amount: true, authorId: true },
    }),
  ]);
  const totals = new Map<string, number>();
  for (const c of claims) totals.set(c.status.authorId, (totals.get(c.status.authorId) ?? 0) + c.amount);
  for (const m of msgs) totals.set(m.authorId, (totals.get(m.authorId) ?? 0) + m.amount);
  const ranked = [...totals.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit);
  const users = await db.user.findMany({
    where: { id: { in: ranked.map(([id]) => id) } },
    select: { id: true, username: true, name: true, isVerified: true, isPro: true, blueForever: true, avatarUrl: true },
  });
  const map = new Map(users.map((u) => [u.id, u]));
  return ranked.flatMap(([id, total], i) => (map.get(id) ? [{ rank: i + 1, total, ...map.get(id)! }] : []));
}
