import Link from "next/link";
import { Trophy, Medal } from "lucide-react";
import { CreatorTable, SupporterTable } from "@/components/LeaderboardTable";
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

type SP = { tab?: string; period?: string; category?: string; pro?: string };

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

  const since = periodStart(period);
  const base = `/leaderboard?tab=${tab}&period=${period}${proOnly ? "&pro=1" : ""}`;

  const [creators, supporters] = await Promise.all([
    tab === "creator"
      ? getTopCreators({ since, category, proOnly, limit: 25 })
      : Promise.resolve([]),
    tab === "supporter"
      ? getTopSupporters({ since, category, proOnly, limit: 25 })
      : Promise.resolve([]),
  ]);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <div className="flex items-center gap-2">
        <Trophy size={24} className="text-gold" />
        <h1 className="text-3xl font-extrabold tracking-tight">Leaderboard</h1>
      </div>

      {/* Tab Top Creator / Top Supporter */}
      <div className="mt-5 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <Pill key={t.key} href={`/leaderboard?tab=${t.key}&period=${period}&category=${category}${proOnly ? "&pro=1" : ""}`} active={tab === t.key}>
            {t.key === "creator" && <Trophy size={14} className="mr-1 inline" />}
            {t.key === "supporter" && <Medal size={14} className="mr-1 inline" />}
            {t.label}
          </Pill>
        ))}
      </div>

      {/* Filter waktu */}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="text-xs font-bold uppercase tracking-wide text-slate-400">Periode:</span>
        {PERIODS.map((p) => (
          <Pill key={p.key} href={`/leaderboard?tab=${tab}&period=${p.key}&category=${category}${proOnly ? "&pro=1" : ""}`} active={period === p.key}>
            {p.label}
          </Pill>
        ))}
      </div>

      {/* Filter kategori + PRO */}
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <span className="text-xs font-bold uppercase tracking-wide text-slate-400">Kategori:</span>
        {CATEGORIES.map((c) => (
          <Pill key={c.key} href={`/leaderboard?tab=${tab}&period=${period}&category=${c.key}${proOnly ? "&pro=1" : ""}`} active={category === c.key}>
            {c.label}
          </Pill>
        ))}
        <Pill href={`/leaderboard?tab=${tab}&period=${period}&category=${category}${proOnly ? "" : "&pro=1"}`} active={proOnly}>
          Hanya PRO
        </Pill>
      </div>

      <div className="mt-6">
        {tab === "creator" ? (
          <CreatorTable rows={creators} />
        ) : (
          <SupporterTable rows={supporters} />
        )}
      </div>
    </div>
  );
}
