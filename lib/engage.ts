// Interaksi status: like, simpan, repost, komentar bersarang, boost.
// Semua uang tetap lewat lib/social.ts (sendToGlobal); file ini tidak menyentuh saldo kecuali lewat sana.

import { db } from "@/lib/prisma";
import { validateMessage } from "@/lib/filter";
import { notify, notifyMentions, sendToGlobal } from "@/lib/social";

export type Eng = {
  likes: number;
  comments: number;
  reposts: number;
  liked: boolean;
  saved: boolean;
  reposted: boolean;
};

export const EMPTY_ENG: Eng = { likes: 0, comments: 0, reposts: 0, liked: false, saved: false, reposted: false };

/** Hitungan + status milik viewer untuk banyak status sekaligus (tanpa N+1). */
export async function engagementMap(statusIds: string[], viewerId?: string | null): Promise<Map<string, Eng>> {
  const map = new Map<string, Eng>();
  if (!statusIds.length) return map;
  for (const id of statusIds) map.set(id, { ...EMPTY_ENG });
  const inIds = { statusId: { in: statusIds } };
  const [likes, comments, reposts, mine] = await Promise.all([
    db.statusLike.groupBy({ by: ["statusId"], where: inIds, _count: { _all: true } }),
    db.comment.groupBy({ by: ["statusId"], where: inIds, _count: { _all: true } }),
    db.statusRepost.groupBy({ by: ["statusId"], where: inIds, _count: { _all: true } }),
    viewerId
      ? Promise.all([
          db.statusLike.findMany({ where: { ...inIds, userId: viewerId }, select: { statusId: true } }),
          db.statusSave.findMany({ where: { ...inIds, userId: viewerId }, select: { statusId: true } }),
          db.statusRepost.findMany({ where: { ...inIds, userId: viewerId }, select: { statusId: true } }),
        ])
      : Promise.resolve([[], [], []] as { statusId: string }[][]),
  ]);
  for (const g of likes) map.get(g.statusId)!.likes = g._count._all;
  for (const g of comments) map.get(g.statusId)!.comments = g._count._all;
  for (const g of reposts) map.get(g.statusId)!.reposts = g._count._all;
  for (const r of mine[0]) map.get(r.statusId)!.liked = true;
  for (const r of mine[1]) map.get(r.statusId)!.saved = true;
  for (const r of mine[2]) map.get(r.statusId)!.reposted = true;
  return map;
}

async function requireStatus(statusId: string) {
  const s = await db.status.findUnique({ where: { id: statusId }, select: { id: true, authorId: true, isGlobal: true, globalState: true, body: true } });
  if (!s) throw new Error("Status tidak ditemukan.");
  return s;
}

type Kind = "like" | "save" | "repost";

/** Toggle like / simpan / repost. Mengembalikan keadaan baru dan jumlah terbaru. */
export async function toggleEngage(kind: Kind, statusId: string, userId: string) {
  const s = await requireStatus(statusId);
  const key = { statusId_userId: { statusId, userId } };
  const repo = kind === "like" ? db.statusLike : kind === "save" ? db.statusSave : db.statusRepost;
  const existing = await (repo as any).findUnique({ where: key });
  let on: boolean;
  if (existing) {
    await (repo as any).delete({ where: { id: existing.id } }).catch(() => {});
    on = false;
  } else {
    if (kind === "repost" && s.authorId === userId) throw new Error("Tidak bisa repost status sendiri.");
    try {
      await (repo as any).create({ data: { statusId, userId } });
    } catch (e: any) {
      if (e?.code !== "P2002") throw e; // klik ganda: anggap sudah aktif
    }
    on = true;
    if (kind !== "save" && s.authorId !== userId) {
      await notify(db, {
        userId: s.authorId,
        actorId: userId,
        type: kind === "like" ? "LIKE" : "REPOST",
        statusId,
        text: kind === "like" ? "menyukai statusmu" : "me-repost statusmu",
      });
    }
  }
  const count = await (repo as any).count({ where: { statusId } });
  return { on, count };
}

/** Tambah komentar, atau balas komentar lain (parentId). Gratis, tanpa uang. */
export async function addComment(userId: string, statusId: string, body: string, parentId?: string | null) {
  const text = (body || "").trim();
  if (text.length < 1 || text.length > 500) throw new Error("Komentar 1–500 karakter.");
  const check = validateMessage(text);
  if (!check.valid) throw new Error(check.error ?? "Komentar tidak valid.");
  const s = await requireStatus(statusId);

  let parentAuthor: string | null = null;
  if (parentId) {
    const p = await db.comment.findUnique({ where: { id: parentId }, select: { statusId: true, authorId: true } });
    if (!p || p.statusId !== statusId) throw new Error("Komentar yang dibalas tidak ditemukan.");
    parentAuthor = p.authorId;
  }
  const c = await db.comment.create({ data: { statusId, authorId: userId, parentId: parentId ?? null, body: text } });

  const notified = new Set<string>([userId]);
  for (const to of [parentAuthor, s.authorId]) {
    if (!to || notified.has(to)) continue;
    notified.add(to);
    await notify(db, {
      userId: to,
      actorId: userId,
      type: "COMMENT",
      statusId,
      text: to === parentAuthor && parentId ? "membalas komentarmu" : "mengomentari statusmu",
    });
  }
  await notifyMentions(db, userId, text, statusId, [...notified]);
  return { id: c.id };
}

export async function deleteComment(userId: string, commentId: string) {
  const c = await db.comment.findUnique({ where: { id: commentId } });
  if (!c) throw new Error("Komentar tidak ditemukan.");
  if (c.isClaim) throw new Error("Balasan claim tidak bisa dihapus.");
  const s = await db.status.findUnique({ where: { id: c.statusId }, select: { authorId: true } });
  if (c.authorId !== userId && s?.authorId !== userId) throw new Error("Tidak diizinkan.");
  // hapus juga balasan di bawahnya (non-claim)
  await db.comment.deleteMany({ where: { OR: [{ id: commentId }, { parentId: commentId, isClaim: false }] } });
  return {};
}

/**
 * Boost: kirim status yang sudah berakhir di Global lagi.
 * Dibuat salinan status baru (boostOfId = asal) lalu dikirim lewat sendToGlobal,
 * jadi hitungan kuota, potong saldo, dan refund mengikuti logika Global yang sudah ada.
 */
export async function boostStatus(userId: string, statusId: string, perClaimAmount: number, targetCount: number) {
  const s = await db.status.findUnique({ where: { id: statusId } });
  if (!s || s.authorId !== userId) throw new Error("Status tidak ditemukan.");
  if (!s.isGlobal) throw new Error("Kirim ke Global dulu sebelum di-boost.");
  if (s.globalState === "ACTIVE") throw new Error("Status ini masih aktif di Global.");
  const copy = await db.status.create({ data: { authorId: userId, body: s.body, boostOfId: s.boostOfId ?? s.id } });
  try {
    const r = await sendToGlobal(copy.id, userId, perClaimAmount, targetCount);
    return { statusId: copy.id, budget: r.budget };
  } catch (e) {
    await db.status.delete({ where: { id: copy.id } }).catch(() => {});
    throw e;
  }
}
