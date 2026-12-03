import Link from "next/link";
import { Trophy, Medal, LayoutGrid, List } from "lucide-react";
import { CreatorTable, SupporterTable, type ViewMode } from "@/components/LeaderboardTable";
import { getTopCreators, getTopSupporters, periodStart, type Period } from "@/lib/leaderboard";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

const TABS = [
  { key: "creator", label: "Top Creator" },
  { key: "supporter", label: "Top Supporter" },
];
const PERIODS: { key: Period; label: string }[] = [
  { key: "today", label: "Hari Ini" },
  { key: "week", label: "Minggu Ini" },
  { key: "month", label: "Bulan Ini" },
  { key: "all", label: "Semua Waktu" },
];
const CATEGORIES = [
  { key: "ALL", label: "Semua" },
  { key: "GAMING", label: "Gaming" },
  { key: "MASAK", label: "Masak" },
  { key: "EDUKASI", label: "Edukasi" },
  { key: "MUSIK", label: "Musik" },
  { key: "BISNIS", label: "Bisnis" },
];

type SP = { tab?: string; period?: string; category?: string; pro?: string; view?: string };

function Pill({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link href={href} className={cn("tab-link", active && "tab-link-active")}>
      {children}
    </Link>
  );
}

export default async function LeaderboardPage({ searchParams }: { searchParams: SP }) {
  const tab = TABS.some((t) => t.key === searchParams.tab) ? searchParams.tab! : "creator";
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
    <div className="mx-auto max-w-5xl space-y-5 px-4 py-8">
      <div className="flex items-center gap-2">
        <Trophy size={24} className="text-gold" />
        <h1 className="text-3xl font-extrabold tracking-tight">Leaderboard</h1>
      </div>

      {/* Kartu kontrol: tab, filter, dan pilihan tampilan */}
      <section className="card space-y-3 p-4 sm:p-5" aria-label="Filter leaderboard">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {TABS.map((t) => (
              <Pill key={t.key} href={href({ tab: t.key })} active={tab === t.key}>
                {t.key === "creator" && <Trophy size={14} className="mr-1 inline" />}
                {t.key === "supporter" && <Medal size={14} className="mr-1 inline" />}
                {t.label}
              </Pill>
            ))}
          </div>

          {/* Toggle tampilan Grid / List */}
          <div
            role="group"
            aria-label="Pilih tampilan"
            className="inline-flex rounded-xl bg-slate-100 p-1"
          >
            {([
              { key: "grid", label: "Grid", Icon: LayoutGrid },
              { key: "list", label: "List", Icon: List },
            ] as const).map(({ key, label, Icon }) => (
              <Link
                key={key}
                href={href({ view: key })}
                aria-pressed={view === key}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors",
                  view === key ? "bg-white text-primary shadow-sm" : "text-slate-500 hover:text-slate-800"
                )}
              >
                <Icon size={15} /> {label}
              </Link>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wide text-slate-400">Periode:</span>
          {PERIODS.map((p) => (
            <Pill key={p.key} href={href({ period: p.key })} active={period === p.key}>
              {p.label}
            </Pill>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wide text-slate-400">Kategori:</span>
          {CATEGORIES.map((c) => (
            <Pill key={c.key} href={href({ category: c.key })} active={category === c.key}>
              {c.label}
            </Pill>
          ))}
          <Pill href={href({ pro: !proOnly })} active={proOnly}>
            Hanya PRO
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
