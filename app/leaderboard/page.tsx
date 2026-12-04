import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { Tabs, PageTitle } from "@/components/social/Tabs";
import { topCreatorsByEarn, topSupporters } from "@/lib/social";
import { getT } from "@/lib/i18n/server";
import { formatRupiah } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function LeaderboardPage({ searchParams }: { searchParams: { tab?: string } }) {
  const t = getT();
  const tab = searchParams.tab === "creator" ? "creator" : "supporter";
  const rows = tab === "creator" ? await topCreatorsByEarn(100) : await topSupporters(100);
  return (
    <div className="mx-auto max-w-[640px]">
      <PageTitle>{t("t.leaderboard")}</PageTitle>
      <div className="mt-2" />
      <Tabs
        items={[
          { href: "/leaderboard", label: t("lb.supporters"), active: tab === "supporter" },
          { href: "/leaderboard?tab=creator", label: t("lb.creators"), active: tab === "creator" },
        ]}
      />
      {rows.length === 0 ? (
        <p className="px-6 py-16 text-center text-sm text-ink-muted">{t("s.empty")}</p>
      ) : (
        <ol>
          {rows.map((r) => (
            <li key={r.id}>
              <Link href={`/profile/${r.username}`} className="flex items-center gap-3 border-b border-border px-4 py-3 hover:bg-surface-sunken md:px-6">
                <span className="w-8 text-center font-mono text-sm font-bold text-ink-muted">{r.rank}</span>
                <Avatar name={r.name} username={r.username} src={(r as any).avatarUrl} size={40} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-sm md:text-[15px] font-bold text-ink">{r.name}</span>
                    {r.isVerified && <VerifiedBadge size={14} pro={r.isPro || r.blueForever} />}
                  </div>
                  <p className="truncate text-sm text-ink-muted">@{r.username}</p>
                </div>
                <span className="font-mono text-sm font-bold text-ink">{formatRupiah(r.total)}</span>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
