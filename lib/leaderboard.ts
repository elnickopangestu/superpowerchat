// Agregasi leaderboard & Support War (dipakai landing, /leaderboard, /support-war)
import { db } from "@/lib/prisma";

export type Period = "today" | "week" | "month" | "all";

export function periodStart(period: Period): Date | null {
  const now = new Date();
  switch (period) {
    case "today":
      return new Date(now.getFullYear(), now.getMonth(), now.getDate());
    case "week":
      return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    case "month":
      return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    default:
      return null;
  }
}

export type CreatorRow = {
  id: string;
  username: string;
  name: string;
  avatarUrl: string | null;
  isVerified: boolean;
  isPro: boolean; blueForever: boolean;
  replied: number;
  responseRate: number;
  earned: number;
};

export async function getTopCreators(opts: {
  since?: Date | null;
  category?: string | null;
  proOnly?: boolean;
  limit?: number;
}): Promise<CreatorRow[]> {
  const { since, category, proOnly, limit = 10 } = opts;
  const where: any = {};
  if (since) where.createdAt = { gte: since };
  if (category && category !== "ALL") where.receiver = { category };
  if (proOnly) where.receiver = { ...(where.receiver || {}), isPro: true };

  const supports = await db.support.findMany({
    where,
    select: {
      receiverId: true,
      creatorAmount: true,
      status: true,
      receiver: {
        select: {
          id: true,
          username: true,
          name: true,
          avatarUrl: true,
          isVerified: true,
          isPro: true,
          blueForever: true,
        },
      },
    },
  });

  const map = new Map<string, CreatorRow & { expired: number }>();
  for (const s of supports) {
    const row =
      map.get(s.receiverId) ??
      ({
        ...s.receiver,
        replied: 0,
        expired: 0,
        responseRate: 100,
        earned: 0,
      } as any);
    if (s.status === "REPLIED") {
      row.replied += 1;
      row.earned += s.creatorAmount;
    } else if (s.status === "EXPIRED") {
      row.expired += 1;
    }
    map.set(s.receiverId, row);
  }

  const rows = [...map.values()].map((r) => ({
    id: r.id,
    username: r.username,
    name: r.name,
    avatarUrl: r.avatarUrl,
    isVerified: r.isVerified,
    isPro: r.isPro,
    blueForever: r.blueForever,
    replied: r.replied,
    earned: r.earned,
    responseRate:
      r.replied + r.expired > 0
        ? Math.round((r.replied / (r.replied + r.expired)) * 1000) / 10
        : 100,
  }));

  rows.sort((a, b) => b.earned - a.earned || b.replied - a.replied);
  return rows.slice(0, limit);
}

export type SupporterRow = {
  id: string;
  username: string;
  name: string;
  avatarUrl: string | null;
  isVerified: boolean;
  isPro: boolean; blueForever: boolean;
  totalSupport: number;
  totalNominal: number;
  creatorsHelped: number;
};

export async function getTopSupporters(opts: {
  since?: Date | null;
  category?: string | null;
  proOnly?: boolean;
  limit?: number;
}): Promise<SupporterRow[]> {
  const { since, category, proOnly, limit = 10 } = opts;
  const where: any = {};
  if (since) where.createdAt = { gte: since };
  if (category && category !== "ALL") where.sender = { category };
  if (proOnly) where.sender = { ...(where.sender || {}), isPro: true };

  const supports = await db.support.findMany({
    where,
    select: {
      senderId: true,
      receiverId: true,
      amount: true,
      sender: {
        select: {
          id: true,
          username: true,
          name: true,
          avatarUrl: true,
          isVerified: true,
          isPro: true,
          blueForever: true,
        },
      },
    },
  });

  const map = new Map<string, SupporterRow & { receivers: Set<string> }>();
  for (const s of supports) {
    const row =
      map.get(s.senderId) ??
      ({
        ...s.sender,
        totalSupport: 0,
        totalNominal: 0,
        creatorsHelped: 0,
        receivers: new Set<string>(),
      } as any);
    row.totalSupport += 1;
    row.totalNominal += s.amount;
    row.receivers.add(s.receiverId);
    map.set(s.senderId, row);
  }

  const rows = [...map.values()].map((r) => ({
    id: r.id,
    username: r.username,
    name: r.name,
    avatarUrl: r.avatarUrl,
    isVerified: r.isVerified,
    isPro: r.isPro,
    blueForever: r.blueForever,
    totalSupport: r.totalSupport,
    totalNominal: r.totalNominal,
    creatorsHelped: r.receivers.size,
  }));

  rows.sort((a, b) => b.totalNominal - a.totalNominal || b.totalSupport - a.totalSupport);
  return rows.slice(0, limit);
}

export type WarRow = {
  id: string;
  username: string;
  name: string;
  avatarUrl: string | null;
  isVerified: boolean;
  isPro: boolean; blueForever: boolean;
  uniqueSupporters: number;
  totalNominal: number;
  points: number;
};

// Poin Support War: 1 Support dari 1 orang unik = 10 poin, 1 poin per Rp10.000
export async function getSupportWarStandings(limit = 10): Promise<WarRow[]> {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const supports = await db.support.findMany({
    where: { createdAt: { gte: monthStart }, status: { not: "REFUNDED" } },
    select: {
      receiverId: true,
      senderId: true,
      amount: true,
      receiver: {
        select: {
          id: true,
          username: true,
          name: true,
          avatarUrl: true,
          isVerified: true,
          isPro: true,
          blueForever: true,
        },
      },
    },
  });

  const map = new Map<string, WarRow & { senders: Set<string> }>();
  for (const s of supports) {
    const row =
      map.get(s.receiverId) ??
      ({
        ...s.receiver,
        uniqueSupporters: 0,
        totalNominal: 0,
        points: 0,
        senders: new Set<string>(),
      } as any);
    row.senders.add(s.senderId);
    row.totalNominal += s.amount;
    map.set(s.receiverId, row);
  }

  const rows = [...map.values()].map((r) => ({
    id: r.id,
    username: r.username,
    name: r.name,
    avatarUrl: r.avatarUrl,
    isVerified: r.isVerified,
    isPro: r.isPro,
    blueForever: r.blueForever,
    uniqueSupporters: r.senders.size,
    totalNominal: r.totalNominal,
    points: r.senders.size * 10 + Math.floor(r.totalNominal / 10000),
  }));

  rows.sort((a, b) => b.points - a.points || b.totalNominal - a.totalNominal);
  return rows.slice(0, limit);
}
