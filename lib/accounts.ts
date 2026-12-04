// Ganti akun (switch account): userId boleh pindah ke linkedUserId bila ada baris LinkedAccount.
// Bukti kepemilikan = password akun target saat menautkan (atau ditautkan admin lewat database).
import { db } from "@/lib/prisma";

export async function listLinked(userId: string) {
  const links = await db.linkedAccount.findMany({ where: { userId }, orderBy: { createdAt: "asc" } });
  if (!links.length) return [];
  const users = await db.user.findMany({
    where: { id: { in: links.map((l) => l.linkedUserId) }, isBanned: false },
    select: { id: true, username: true, name: true, isVerified: true, isPro: true, blueForever: true, avatarUrl: true },
  });
  const um = new Map(users.map((u) => [u.id, u]));
  const unread = await db.notification.groupBy({
    by: ["userId"],
    where: { userId: { in: [...um.keys()] }, readAt: null },
    _count: { _all: true },
  });
  const um2 = new Map(unread.map((g) => [g.userId, g._count._all]));
  return links
    .map((l) => um.get(l.linkedUserId))
    .filter(Boolean)
    .map((u) => ({ ...u!, unread: um2.get(u!.id) ?? 0 })) as { id: string; username: string; name: string; isVerified: boolean; isPro: boolean; blueForever: boolean; unread: number; avatarUrl: string | null }[];
}

/** Total notifikasi belum dibaca di akun-akun lain (untuk titik merah di pemicu ganti akun). */
export async function otherAccountsUnread(userId: string): Promise<number> {
  const links = await db.linkedAccount.findMany({ where: { userId }, select: { linkedUserId: true } });
  if (!links.length) return 0;
  return db.notification.count({ where: { userId: { in: links.map((l) => l.linkedUserId) }, readAt: null } });
}

export async function linkPair(a: string, b: string) {
  for (const [userId, linkedUserId] of [[a, b], [b, a]]) {
    await db.linkedAccount.upsert({
      where: { userId_linkedUserId: { userId, linkedUserId } },
      update: {},
      create: { userId, linkedUserId },
    });
  }
}

export async function unlinkPair(a: string, b: string) {
  await db.linkedAccount.deleteMany({ where: { OR: [{ userId: a, linkedUserId: b }, { userId: b, linkedUserId: a }] } });
}
