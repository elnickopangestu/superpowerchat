import { db } from "@/lib/prisma";

export const SEARCH_CATEGORIES = ["GAMING", "MASAK", "EDUKASI", "MUSIK", "BISNIS", "LAINNYA"];

// Postgres butuh mode "insensitive" agar pencarian tidak peka huruf besar/kecil.
// SQLite (dev lokal) tidak mendukung opsi itu, tapi LIKE-nya sudah case-insensitive.
const isSqlite = (process.env.DATABASE_URL || "").startsWith("file:");
const textMatch = (q: string) =>
  isSqlite ? { contains: q } : { contains: q, mode: "insensitive" as const };

export type SearchResult = {
  username: string;
  name: string;
  bio: string | null;
  category: string;
  isVerified: boolean;
  isPro: boolean;
  chatPrice: number;
  rating: number;
  ratingCount: number;
};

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

  return db.user.findMany({
    where: {
      role: "USER",
      ...(cat ? { category: cat } : {}),
      ...(query ? { OR: [{ username: textMatch(query) }, { name: textMatch(query) }] } : {}),
    },
    select: {
      username: true,
      name: true,
      bio: true,
      category: true,
      isVerified: true,
      isPro: true,
      chatPrice: true,
      rating: true,
      ratingCount: true,
    },
    orderBy: [{ isVerified: "desc" }, { isPro: "desc" }, { totalEarned: "desc" }, { createdAt: "asc" }],
    take: limit,
  });
}
