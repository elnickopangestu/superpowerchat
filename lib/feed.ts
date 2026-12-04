import { db } from "@/lib/prisma";
import { runExpiry } from "@/lib/social";

export { engagementMap } from "@/lib/engage";

export const statusInclude = {
  author: { select: { id: true, username: true, name: true, isVerified: true, isPro: true, blueForever: true, avatarUrl: true } },
} as const;

/** ID status yang sudah di-claim oleh viewer (untuk menyembunyikan kotak claim). */
export async function claimedSet(viewerId: string | null | undefined, statusIds: string[]) {
  if (!viewerId || !statusIds.length) return new Set<string>();
  const rows = await db.claim.findMany({ where: { claimerId: viewerId, statusId: { in: statusIds } }, select: { statusId: true } });
  return new Set(rows.map((r) => r.statusId));
}

export async function followingIds(userId: string): Promise<string[]> {
  const rows = await db.follow.findMany({ where: { followerId: userId }, select: { followingId: true } });
  return rows.map((r) => r.followingId);
}

/** Pengecekan kedaluwarsa saat dibaca (cron Vercel Hobby hanya sekali sehari). */
export async function lazyExpire() {
  await runExpiry().catch(() => {});
}

/** Status yang di-repost oleh sekumpulan user (untuk Home dan profil). */
export async function repostedStatuses(userIds: string[], take = 30) {
  if (!userIds.length) return [];
  const rows = await db.statusRepost.findMany({ where: { userId: { in: userIds } }, orderBy: { createdAt: "desc" }, take });
  if (!rows.length) return [];
  const [statuses, users] = await Promise.all([
    db.status.findMany({ where: { id: { in: [...new Set(rows.map((r) => r.statusId))] } }, include: statusInclude }),
    db.user.findMany({ where: { id: { in: [...new Set(rows.map((r) => r.userId))] } }, select: { id: true, username: true } }),
  ]);
  const sm = new Map(statuses.map((x) => [x.id, x]));
  const um = new Map(users.map((u) => [u.id, u.username]));
  return rows
    .map((r) => ({ s: sm.get(r.statusId), at: r.createdAt, by: um.get(r.userId) ?? "" }))
    .filter((r): r is { s: NonNullable<typeof r.s>; at: Date; by: string } => !!r.s);
}
