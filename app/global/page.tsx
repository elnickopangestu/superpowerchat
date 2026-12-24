import Link from "next/link";
import { Search, Trophy } from "lucide-react";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { StatusCard } from "@/components/social/StatusCard";
import { GlobalRow } from "@/components/social/GlobalRow";
import { SearchBar, PageTitle } from "@/components/social/Tabs";
import { ViewBeacon } from "@/components/social/ViewBeacon";
import { claimedSet, engagementMap, followingIds, lazyExpire, statusInclude } from "@/lib/feed";
import { getT } from "@/lib/i18n/server";
import { textMatch } from "@/lib/search";

export const dynamic = "force-dynamic";

export default async function GlobalPage({ searchParams }: { searchParams: { q?: string } }) {
  const t = getT();
  const session = await getServerSession(authOptions);
  const me = session?.user?.id ?? null;
  const q = (searchParams.q ?? "").trim().slice(0, 60);
  await lazyExpire();

  const now = new Date();
  const activeGlobal = { isGlobal: true, globalState: "ACTIVE", globalExpiresAt: { gt: now } };
  const friends = me ? await followingIds(me) : [];
  // Yang boleh tampil: status Global yang aktif, atau status dari orang yang kamu ikuti.
  const visible = { OR: [activeGlobal, { authorId: { in: friends.length ? friends : ["-"] } }] };
  // Pencarian: tidak peka huruf besar/kecil (Postgres) dan DIGABUNG dengan AND,
  // supaya batasan "yang boleh tampil" tidak tertimpa (sebelumnya status pribadi orang lain ikut muncul).
  const search = q ? { OR: [{ body: textMatch(q) }, { author: { username: textMatch(q) } }, { author: { name: textMatch(q) } }] } : null;
  const where = search ? { AND: [visible, search] } : visible;

  const statuses = await db.status.findMany({ where, orderBy: { createdAt: "desc" }, take: 50, include: statusInclude });
  const claimed = await claimedSet(me, statuses.map((s) => s.id));
  const eng = await engagementMap(statuses.map((s) => s.id), me);

  return (
    <div className="mx-auto max-w-[640px]">
      <PageTitle
        right={
          <span className="flex">
            <Link href="/search" aria-label={t("nav.search")} className="flex h-11 w-11 items-center justify-center rounded-full text-ink hover:bg-surface-sunken">
              <Search size={22} />
            </Link>
            <Link href="/leaderboard" aria-label={t("t.leaderboard")} className="flex h-11 w-11 items-center justify-center rounded-full text-ink hover:bg-surface-sunken">
              <Trophy size={22} />
            </Link>
          </span>
        }
      >
        {t("t.global")}
      </PageTitle>
      <SearchBar placeholder={t("g.search")} q={q} />
      {!q && <GlobalRow loggedIn={!!me} />}
      {statuses.length === 0 ? (
        <p className="px-6 py-16 text-center text-sm text-ink-muted">{t("s.empty")}</p>
      ) : (
        statuses.map((s) => <StatusCard key={s.id} s={s} viewerId={me} claimed={claimed.has(s.id)} eng={eng.get(s.id)} />)
      )}
      <ViewBeacon ids={statuses.map((s) => s.id)} />
    </div>
  );
}
