import { db } from "@/lib/prisma";

export const SEARCH_CATEGORIES = ["GAMING", "MASAK", "EDUKASI", "MUSIK", "BISNIS", "LAINNYA"];

// Postgres butuh mode "insensitive" agar pencarian tidak peka huruf besar/kecil.
// SQLite (dev lokal) tidak mendukung opsi itu, tapi LIKE-nya sudah case-insensitive.
const isSqlite = (process.env.DATABASE_URL || "").startsWith("file:");
export const textMatch = (q: string) =>
  isSqlite ? { contains: q } : { contains: q, mode: "insensitive" as const };

export type SearchResult = {
  id: string;
  avatarUrl: string | null;
  username: string;
  name: string;
  bio: string | null;
  category: string;
  isVerified: boolean;
  isPro: boolean; blueForever: boolean;
  chatPrice: number;
  rating: number;
  ratingCount: number;
  followers: number;
};

const SELECT = {
  id: true,
  avatarUrl: true,
  username: true,
  name: true,
  bio: true,
  category: true,
  isVerified: true,
  isPro: true,
  blueForever: true,
  chatPrice: true,
  rating: true,
  ratingCount: true,
} as const;

// Akun sistem (pencatat fee) tidak boleh muncul di pencarian. Admin/pemilik tetap bisa dicari.
const NOT_SYSTEM = { username: { not: "platform" } } as const;

async function withFollowers<T extends { id: string }>(rows: T[]): Promise<(T & { followers: number })[]> {
  if (!rows.length) return [];
  const g = await db.follow.groupBy({ by: ["followingId"], where: { followingId: { in: rows.map((r) => r.id) } }, _count: { _all: true } });
  const m = new Map(g.map((x) => [x.followingId, x._count._all]));
  return rows.map((r) => ({ ...r, followers: m.get(r.id) ?? 0 }));
}

/** Saran akun untuk halaman Cari saat belum mengetik (verified dan berpenghasilan teratas). */
export async function suggestedUsers({ limit = 12, excludeId }: { limit?: number; excludeId?: string | null } = {}): Promise<SearchResult[]> {
  const rows = await db.user.findMany({
    where: { ...NOT_SYSTEM, ...(excludeId ? { id: { not: excludeId } } : {}) },
    select: SELECT,
    orderBy: [{ blueForever: "desc" }, { isPro: "desc" }, { isVerified: "desc" }, { totalEarned: "desc" }, { createdAt: "asc" }],
    take: limit,
  });
  return withFollowers(rows);
}

/** Cari user/creator berdasarkan nama atau username, opsional difilter kategori. */
export async function searchUsers({
  q,
  category,
  limit = 30,
}: {
  q: string;
  category?: string;
  limit?: number;
}): Promise<SearchResult[]> {
  const query = q.trim().replace(/^@/, "").slice(0, 60);
  const cat = category && SEARCH_CATEGORIES.includes(category) ? category : undefined;
  if (!query && !cat) return [];

  const rows = await db.user.findMany({
    where: {
      ...NOT_SYSTEM,
      ...(cat ? { category: cat } : {}),
      ...(query ? { OR: [{ username: textMatch(query) }, { name: textMatch(query) }] } : {}),
    },
    select: SELECT,
    orderBy: [{ blueForever: "desc" }, { isPro: "desc" }, { isVerified: "desc" }, { totalEarned: "desc" }, { createdAt: "asc" }],
    take: limit,
  });
  return withFollowers(rows);
}
