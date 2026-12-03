import Link from "next/link";
import { Trophy, Medal, LayoutGrid, List } from "lucide-react";
import { CreatorTable, SupporterTable, type ViewMode } from "@/components/LeaderboardTable";
import { getTopCreators, getTopSupporters, periodStart, type Period } from "@/lib/leaderboard";
import type { Key } from "@/lib/i18n/dict";
import { cn } from "@/lib/utils";
import { getT } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

const TABS = [{ key: "creator" }, { key: "supporter" }];
const PERIODS: { key: Period }[] = [{ key: "today" }, { key: "week" }, { key: "month" }, { key: "all" }];
const CATEGORIES = [{ key: "ALL" }, { key: "GAMING" }, { key: "MASAK" }, { key: "EDUKASI" }, { key: "MUSIK" }, { key: "BISNIS" }];

type SP = { tab?: string; period?: string; category?: string; pro?: string; view?: string };

function Pill({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link href={href} className={cn("tab-link", active && "tab-link-active")}>
      {children}
    </Link>
  );
}

export default async function LeaderboardPage({ searchParams }: { searchParams: SP }) {
  const t = getT();
  const tab = TABS.some((x) => x.key === searchParams.tab) ? searchParams.tab! : "creator";
  const period: Period = PERIODS.some((p) => p.key === searchParams.period) ? (searchParams.period as Period) : "all";
  const category = CATEGORIES.some((c) => c.key === searchParams.category) ? searchParams.category! : "ALL";
  const proOnly = searchParams.pro === "1";
  const view: ViewMode = searchParams.view === "list" ? "list" : "grid";

  const since = periodStart(period);
  const href = (o: { tab?: string; period?: string; category?: string; pro?: boolean; view?: ViewMode }) => {
    const p = new URLSearchParams({
      tab: o.tab ?? tab,
      period: o.period ?? period,
      category: o.category ?? category,
      view: o.view ?? view,
    });
    if (o.pro ?? proOnly) p.set("pro", "1");
    return `/leaderboard?${p.toString()}`;
  };

  const [creators, supporters] = await Promise.all([
    tab === "creator"
      ? getTopCreators({ since, category, proOnly, limit: 25 })
      : Promise.resolve([]),
    tab === "supporter"
      ? getTopSupporters({ since, category, proOnly, limit: 25 })
      : Promise.resolve([]),
  ]);

  return (
    <div className="mx-auto max-w-5xl space-y-5 px-4 md:px-6 py-8">
      <div className="flex items-center gap-2">
        <Trophy size={24} className="text-warning" />
        <h1 className="text-[28px] font-extrabold leading-[34px] tracking-[-0.015em]">{t("lb.title")}</h1>
      </div>

      {/* Kartu kontrol: tab, filter, dan pilihan tampilan */}
      <section className="card space-y-3 p-4 sm:p-5" aria-label={t("lb.filter")}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {TABS.map((tb) => (
              <Pill key={tb.key} href={href({ tab: tb.key })} active={tab === tb.key}>
                {tb.key === "creator" && <Trophy size={14} className="mr-1 inline" />}
                {tb.key === "supporter" && <Medal size={14} className="mr-1 inline" />}
                {t(`lb.tab.${tb.key}` as Key)}
              </Pill>
            ))}
          </div>

          {/* Toggle tampilan Grid / List */}
          <div
            role="group"
            aria-label={t("lb.view")}
            className="inline-flex rounded-md bg-surface-sunken p-1"
          >
            {([
              { key: "grid", label: t("lb.grid"), Icon: LayoutGrid },
              { key: "list", label: t("lb.list"), Icon: List },
            ] as const).map(({ key, label, Icon }) => (
              <Link
                key={key}
                href={href({ view: key })}
                aria-pressed={view === key}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-sm px-3 py-1.5 text-sm font-semibold transition-colors",
                  view === key ? "bg-surface text-primary-ink shadow-sm" : "text-ink-muted hover:text-ink"
                )}
              >
                <Icon size={15} /> {label}
              </Link>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wide text-ink-muted">{t("lb.period")}</span>
          {PERIODS.map((p) => (
            <Pill key={p.key} href={href({ period: p.key })} active={period === p.key}>
              {t(`lb.period.${p.key}` as Key)}
            </Pill>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wide text-ink-muted">{t("lb.category")}</span>
          {CATEGORIES.map((c) => (
            <Pill key={c.key} href={href({ category: c.key })} active={category === c.key}>
              {t(`lb.cat.${c.key}` as Key)}
            </Pill>
          ))}
          <Pill href={href({ pro: !proOnly })} active={proOnly}>
            {t("lb.proOnly")}
          </Pill>
        </div>
      </section>

      {tab === "creator" ? (
        <CreatorTable rows={creators} view={view} />
      ) : (
        <SupporterTable rows={supporters} view={view} />
      )}
    </div>
  );
}
