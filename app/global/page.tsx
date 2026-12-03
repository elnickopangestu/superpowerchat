import Link from "next/link";
import { Trophy } from "lucide-react";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { StatusCard } from "@/components/social/StatusCard";
import { Tabs, SearchBar, PageTitle } from "@/components/social/Tabs";
import { ViewBeacon } from "@/components/social/ViewBeacon";
import { claimedSet, engagementMap, followingIds, lazyExpire, statusInclude } from "@/lib/feed";
import { getT } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

export default async function GlobalPage({ searchParams }: { searchParams: { tab?: string; q?: string } }) {
  const t = getT();
  const session = await getServerSession(authOptions);
  const me = session?.user?.id ?? null;
  const tab = ["earn", "friends"].includes(searchParams.tab ?? "") ? (searchParams.tab as string) : "all";
  const q = (searchParams.q ?? "").trim().slice(0, 60);
  await lazyExpire();

  const now = new Date();
  const activeGlobal = { isGlobal: true, globalState: "ACTIVE", globalExpiresAt: { gt: now } };
  const friends = me ? await followingIds(me) : [];
  const search = q ? { OR: [{ body: { contains: q } }, { author: { username: { contains: q } } }, { author: { name: { contains: q } } }] } : {};

  let where: any;
  if (tab === "earn") where = { ...activeGlobal, ...(me ? { authorId: { not: me } } : {}), ...search };
  else if (tab === "friends") where = { authorId: { in: friends.length ? friends : ["-"] }, ...search };
  else where = { OR: [activeGlobal, { authorId: { in: friends.length ? friends : ["-"] } }], ...search };

  const statuses = await db.status.findMany({ where, orderBy: { createdAt: "desc" }, take: 50, include: statusInclude });
  const claimed = await claimedSet(me, statuses.map((s) => s.id));
  const eng = await engagementMap(statuses.map((s) => s.id), me);
  const href = (tb: string) => `/global?tab=${tb}${q ? `&q=${encodeURIComponent(q)}` : ""}`;

  return (
    <div className="mx-auto max-w-[640px]">
      <PageTitle
        right={
          <Link href="/leaderboard" aria-label={t("t.leaderboard")} className="flex h-11 w-11 items-center justify-center rounded-full text-ink hover:bg-surface-sunken">
            <Trophy size={22} />
          </Link>
        }
      >
        {t("t.global")}
      </PageTitle>
      <SearchBar placeholder={t("g.search")} q={q} hidden={{ tab }} />
      <Tabs
        items={[
          { href: href("all"), label: t("f.all"), active: tab === "all" },
          { href: href("earn"), label: `${t("f.earn")} ($)`, active: tab === "earn" },
          { href: href("friends"), label: t("f.friends"), active: tab === "friends" },
        ]}
      />
      {statuses.length === 0 ? (
        <p className="px-6 py-16 text-center text-sm text-ink-muted">{t("s.empty")}</p>
      ) : (
        statuses.map((s) => <StatusCard key={s.id} s={s} viewerId={me} claimed={claimed.has(s.id)} eng={eng.get(s.id)} />)
      )}
      <ViewBeacon ids={statuses.map((s) => s.id)} />
    </div>
  );
}
