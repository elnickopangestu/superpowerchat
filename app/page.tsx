import Link from "next/link";
import {
  MessageSquare,
  Globe2,
  LayoutGrid,
  Trophy,
  Medal,
  ShieldCheck,
  Clock,
  RefreshCcw,
} from "lucide-react";
import { CreatorTable, SupporterTable } from "@/components/LeaderboardTable";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { Avatar } from "@/components/Avatar";
import { StatusCard } from "@/components/social/StatusCard";
import { ViewBeacon } from "@/components/social/ViewBeacon";
import { claimedSet, followingIds, lazyExpire, statusInclude } from "@/lib/feed";
import { getT } from "@/lib/i18n/server";
import type { Key } from "@/lib/i18n/dict";
import { unstable_cache } from "next/cache";
import { getTopCreators, getTopSupporters } from "@/lib/leaderboard";

// Data landing sama untuk semua pengunjung: simpan 60 dtk supaya tidak query ulang tiap kunjungan.
const cachedTopCreators = unstable_cache(() => getTopCreators({ limit: 5 }), ["landing-top-creators"], { revalidate: 60 });
const cachedTopSupporters = unstable_cache(() => getTopSupporters({ limit: 5 }), ["landing-top-supporters"], { revalidate: 60 });

export const dynamic = "force-dynamic";

const FEATURES: { icon: typeof MessageSquare; title: Key; desc: Key }[] = [
  { icon: MessageSquare, title: "home.f1.title", desc: "home.f1.desc" },
  { icon: LayoutGrid, title: "home.f2.title", desc: "home.f2.desc" },
  { icon: Globe2, title: "home.f3.title", desc: "home.f3.desc" },
];

async function Landing() {
  const t = getT();
  const [topCreators, topSupporters] = await Promise.all([
    cachedTopCreators(),
    cachedTopSupporters(),
  ]);

  return (
    <div>
      {/* Hero: stage kobalt (splash), solid tanpa gradien */}
      <section className="mx-auto max-w-content px-4 pt-6 md:px-6">
        <div className="stage rounded-lg px-6 py-14 text-center sm:py-20">
          <h1 className="relative mx-auto max-w-3xl text-4xl font-extrabold leading-tight tracking-[-0.03em] sm:text-[56px] sm:leading-[60px]">
            {t("home.title")}
          </h1>
          <p className="relative mx-auto mt-4 max-w-2xl text-base font-medium opacity-90 sm:text-lg">
            {t("home.sub")}
          </p>
          <div className="relative mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/register"
              className="inline-flex h-[52px] items-center justify-center rounded-full bg-on-splash px-6 text-[15px] font-bold text-splash"
            >
              {t("home.cta1")}
            </Link>
            <Link
              href="/register"
              className="inline-flex h-[52px] items-center justify-center rounded-full border border-on-splash px-6 text-[15px] font-bold text-on-splash"
            >
              {t("home.cta2")}
            </Link>
          </div>
          <div className="relative mx-auto mt-8 flex max-w-2xl flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm font-semibold">
            <span className="inline-flex items-center gap-1.5">
              <Clock size={15} /> {t("home.b1")}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <RefreshCcw size={15} /> {t("home.b2")}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck size={15} /> {t("home.b3")}
            </span>
          </div>
        </div>
      </section>

      {/* 3 Card Fitur */}
      <section className="mx-auto max-w-content px-4 md:px-6 py-12">
        <div className="grid gap-4 md:grid-cols-3">
          {FEATURES.map((f) => (
            <div key={f.title} className="card p-6 shadow-sm">
              <span className="flex h-11 w-11 items-center justify-center rounded-sm bg-primary-soft text-primary-ink">
                <f.icon size={22} />
              </span>
              <h3 className="mt-4 text-lg font-bold text-ink">{t(f.title)}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-muted">{t(f.desc)}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Leaderboard Preview: Top 5 Creator + Top 5 Supporter */}
      <section className="mx-auto max-w-content px-4 md:px-6 pb-8">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[28px] font-extrabold leading-[34px] tracking-[-0.015em]">{t("home.top")}</h2>
          <Link href="/leaderboard" className="inline-flex items-center gap-1 text-sm font-semibold text-primary-ink hover:underline">
            <Trophy size={16} /> {t("home.seeAll")}
          </Link>
        </div>
        <div className="grid gap-5 lg:grid-cols-2">
          <div>
            <div className="mb-3 flex items-center gap-2 text-sm font-bold text-ink">
              <Trophy size={16} className="text-warning" /> {t("home.top5c")}
            </div>
            <CreatorTable rows={topCreators} view="list" />
          </div>
          <div>
            <div className="mb-3 flex items-center gap-2 text-sm font-bold text-ink">
              <Medal size={16} className="text-primary-ink" /> {t("home.top5s")}
            </div>
            <SupporterTable rows={topSupporters} view="list" />
          </div>
        </div>
      </section>
    </div>
  );
}

/** Setelah masuk, halaman pertama adalah Home: status kamu + orang yang kamu follow. */
export default async function HomePage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return <Landing />;
  const t = getT();
  const me = session.user.id;
  const [, following] = await Promise.all([lazyExpire(), followingIds(me)]);
  const ids = [me, ...following];
  const statuses = await db.status.findMany({
    where: { authorId: { in: ids } },
    orderBy: { createdAt: "desc" },
    take: 50,
    include: statusInclude,
  });
  const claimed = await claimedSet(me, statuses.map((x) => x.id));
  const name = session.user.name || session.user.username;
  return (
    <div className="mx-auto max-w-[640px]">
      <Link href="/create" className="flex items-center gap-3 border-b border-border px-4 py-4 md:px-6">
        <Avatar name={name} username={session.user.username} size={40} />
        <span className="text-[15px] text-ink-subtle">{t("c.placeholder")}</span>
      </Link>
      {statuses.length === 0 ? (
        <div className="px-6 py-16 text-center text-sm text-ink-muted">
          <p>{t("s.empty")}</p>
          <p className="mt-1">{t("s.emptyFollow")}</p>
          <Link href="/global" className="mt-4 inline-block font-bold text-primary-ink">
            {t("t.global")} →
          </Link>
        </div>
      ) : (
        statuses.map((x) => <StatusCard key={x.id} s={x} viewerId={me} claimed={claimed.has(x.id)} />)
      )}
      <ViewBeacon ids={statuses.map((x) => x.id)} />
    </div>
  );
}
