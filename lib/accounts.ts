// Ganti akun (switch account): userId boleh pindah ke linkedUserId bila ada baris LinkedAccount.
// Bukti kepemilikan = password akun target saat menautkan (atau ditautkan admin lewat database).
import { db } from "@/lib/prisma";

export async function listLinked(userId: string) {
  const links = await db.linkedAccount.findMany({ where: { userId }, orderBy: { createdAt: "asc" } });
  if (!links.length) return [];
  const users = await db.user.findMany({
    where: { id: { in: links.map((l) => l.linkedUserId) }, isBanned: false },
    select: { id: true, username: true, name: true, isVerified: true },
  });
  const um = new Map(users.map((u) => [u.id, u]));
  return links.map((l) => um.get(l.linkedUserId)).filter(Boolean) as { id: string; username: string; name: string; isVerified: boolean }[];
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
