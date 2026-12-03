import { db } from "@/lib/prisma";
import { runExpiry } from "@/lib/social";

export const statusInclude = {
  author: { select: { id: true, username: true, name: true, isVerified: true } },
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
