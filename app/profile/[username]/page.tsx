import Link from "next/link";
import { notFound } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { Avatar } from "@/components/Avatar";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { buttonClasses } from "@/components/ui/button";
import { FollowButton } from "@/components/social/FollowButton";
import { StatusCard } from "@/components/social/StatusCard";
import { Tabs } from "@/components/social/Tabs";
import { ViewBeacon } from "@/components/social/ViewBeacon";
import { claimedSet, engagementMap, lazyExpire, repostedStatuses, statusInclude } from "@/lib/feed";
import { myTopSupporters, profileStats } from "@/lib/social";
import { getT } from "@/lib/i18n/server";
import { cn, formatRupiah, rupiahSingkat } from "@/lib/utils";

export const dynamic = "force-dynamic";

const nf = (n: number) => new Intl.NumberFormat("id-ID").format(n);

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex-1 text-center">
      <div className="font-mono text-base font-bold text-ink">{value}</div>
      <div className="text-xs font-semibold text-ink-muted">{label}</div>
    </div>
  );
}

export default async function ProfilePage({ params, searchParams }: { params: { username: string }; searchParams: { tab?: string } }) {
  const t = getT();
  const session = await getServerSession(authOptions);
  const me = session?.user?.id ?? null;
  const user = await db.user.findUnique({
    where: { username: params.username },
    select: { id: true, username: true, name: true, bio: true, isVerified: true, isPro: true, blueForever: true, role: true, avatarUrl: true },
  });
  if (!user || user.username === "platform") notFound();
  await lazyExpire();
  const isMe = me === user.id;
  const tab = searchParams.tab === "lb" ? "lb" : "feeds";
  const stats = await profileStats(user.id);
  const isFollowing = me && !isMe ? !!(await db.follow.findUnique({ where: { followerId_followingId: { followerId: me, followingId: user.id } } })) : false;

  // Feeds: status sendiri + status Global yang di-claim (menempel selamanya), diurutkan waktu.
  const [own, claims, reposts] =
    tab === "feeds"
      ? await Promise.all([
          db.status.findMany({ where: { authorId: user.id }, orderBy: { createdAt: "desc" }, take: 50, include: statusInclude }),
          db.claim.findMany({ where: { claimerId: user.id }, orderBy: { createdAt: "desc" }, take: 50, include: { status: { include: statusInclude } } }),
          repostedStatuses([user.id], 50),
        ])
      : [[], [], []];
  const feed = [
    ...own.map((s) => ({ s, at: s.createdAt, pinned: false })),
    ...claims.map((c) => ({ s: c.status, at: c.createdAt, pinned: true })),
    ...(reposts as { s: any; at: Date; by: string }[]).map((r) => ({ s: r.s, at: r.at, pinned: false, by: r.by })),
  ].sort((a, b) => +b.at - +a.at);
  const claimed = await claimedSet(me, feed.map((f) => f.s.id));
  const eng = await engagementMap(feed.map((f) => f.s.id), me);
  const supporters = tab === "lb" ? await myTopSupporters(user.id) : [];
  const base = `/profile/${user.username}`;

  return (
    <div className="mx-auto max-w-[640px]">
      {/* Mobile first: header profil rata tengah (foto, nama, @username, bio, tombol, statistik) */}
      <section className="px-4 pt-6 text-center md:px-6">
        <div className="flex justify-center">
          {isMe ? (
            <Link href="/settings/profile" aria-label={t("p.edit")} className="rounded-full">
              <Avatar name={user.name} username={user.username} src={user.avatarUrl} size={96} />
            </Link>
          ) : (
            <Avatar name={user.name} username={user.username} src={user.avatarUrl} size={96} />
          )}
        </div>
        <h1 className="mt-3 flex items-center justify-center gap-1.5 text-xl font-extrabold tracking-tight text-ink md:text-2xl">
          <span className="truncate">{user.name}</span>
          {user.isVerified && <VerifiedBadge size={20} className="shrink-0" pro={user.isPro || user.blueForever} />}
        </h1>
        <p className="text-sm text-ink-muted md:text-[15px]">@{user.username}</p>
        {user.bio && (
          <p className="mx-auto mt-3 max-w-[36ch] whitespace-pre-wrap break-words text-sm leading-5 text-ink md:text-[15px] md:leading-6">{user.bio}</p>
        )}
        <div className="mt-4 flex gap-2">
          {isMe ? (
            <>
              <Link href="/settings/profile" className={cn(buttonClasses("secondary"), "flex-1")}>{t("p.edit")}</Link>
              <Link href="/insights" className={cn(buttonClasses("secondary"), "flex-1")}>{t("p.insight")}</Link>
            </>
          ) : (
            <>
              <Link href={`/support/${user.username}`} className={cn(buttonClasses("default"), "flex-1")}>{t("p.support")}</Link>
              <Link href={me ? `/messages/new/${user.username}` : "/login"} className={cn(buttonClasses("secondary"), "flex-1")}>{t("p.message")}</Link>
              <FollowButton username={user.username} initial={isFollowing} loggedIn={!!me} />
            </>
          )}
        </div>
        <dl className="mt-4 flex rounded-lg border border-border py-3 text-center">
          <Stat value={nf(stats.views)} label={t("p.views")} />
          <Stat value={nf(stats.followers)} label={t("p.followers")} />
          <Stat value={rupiahSingkat(stats.earned)} label={t("p.earned")} />
        </dl>
      </section>
      <div className="mt-4" />
      <Tabs
        items={[
          { href: base, label: t("p.feeds"), active: tab === "feeds" },
          { href: `${base}?tab=lb`, label: t("p.lb"), active: tab === "lb" },
        ]}
      />
      {tab === "feeds" ? (
        feed.length === 0 ? (
          <p className="px-6 py-16 text-center text-sm text-ink-muted">{t("s.empty")}</p>
        ) : (
          feed.map((f) => <StatusCard key={f.s.id + (f.pinned ? "p" : "") + ((f as any).by ?? "")} s={f.s} viewerId={me} claimed={claimed.has(f.s.id)} pinned={f.pinned} eng={eng.get(f.s.id)} repostedBy={(f as any).by || undefined} />)
        )
      ) : supporters.length === 0 ? (
        <p className="px-6 py-16 text-center text-sm text-ink-muted">{t("s.empty")}</p>
      ) : (
        <ol>
          {supporters.map((r) => (
            <li key={r.id}>
              <Link href={`/profile/${r.username}`} className="flex items-center gap-3 border-b border-border px-4 py-3 md:px-6">
                <span className="w-8 text-center font-mono text-sm font-bold text-ink-muted">{r.rank}</span>
                <Avatar name={r.name} username={r.username} src={(r as any).avatarUrl} size={40} />
                <span className="min-w-0 flex-1 truncate font-bold text-ink">@{r.username}</span>
                <span className="font-mono text-sm font-bold text-ink">{formatRupiah(r.total)}</span>
              </Link>
            </li>
          ))}
        </ol>
      )}
      <ViewBeacon ids={feed.map((f) => f.s.id)} />
    </div>
  );
}
