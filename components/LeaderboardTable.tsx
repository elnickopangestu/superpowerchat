import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { Badge } from "@/components/ui/form";
import { cn, formatRupiah } from "@/lib/utils";
import { getT } from "@/lib/i18n/server";
import type { CreatorRow, SupporterRow, WarRow } from "@/lib/leaderboard";

export type ViewMode = "grid" | "list";

type Person = {
  username: string;
  name: string;
  isVerified: boolean;
  isPro: boolean; blueForever: boolean;
};

type Stat = { label: string; value: string | number; strong?: boolean; tone?: string };


function RankBadge({ index, large, label }: { index: number; large?: boolean; label: string }) {
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full font-mono font-bold",
        large ? "h-10 w-10 text-base" : "h-8 w-8 text-sm",
        index === 0 && "bg-primary text-on-primary",
        index > 0 && index < 3 && "bg-primary-soft text-primary-ink",
        index >= 3 && "bg-surface-sunken text-ink-muted"
      )}
      aria-label={`${label} ${index + 1}`}
    >
      {index + 1}
    </span>
  );
}

function EmptyCard({ text }: { text: string }) {
  return (
    <div className="card border-dashed p-8 text-center text-sm text-ink-muted">{text}</div>
  );
}

/** Satu kartu leaderboard, tampil sebagai grid (vertikal) atau list (horizontal). */
function RankCard({
  index,
  person,
  stats,
  view,
  rankLabel,
}: {
  rankLabel: string;
  index: number;
  person: Person;
  stats: Stat[];
  view: ViewMode;
}) {
  const nameBlock = (
    <div className="min-w-0 leading-tight">
      <div className="flex items-center gap-1.5">
        <span className="truncate font-bold text-ink">{person.name}</span>
        {person.isVerified && <VerifiedBadge size={16} pro={person.isPro || person.blueForever} />}
        {person.isPro && <Badge tone="gold">PRO</Badge>}
      </div>
      <div className="truncate text-xs text-ink-muted">@{person.username}</div>
    </div>
  );

  if (view === "grid") {
    return (
      <Link
        href={`/profile/${person.username}`}
        className={cn(
          "card card-hover relative flex flex-col items-center p-5 text-center",
          index === 0 && "border-primary"
        )}
      >
        <div className="absolute left-3 top-3">
          <RankBadge index={index} label={rankLabel} />
        </div>
        <Avatar name={person.name} username={person.username} src={(person as any).avatarUrl} size={64} />
        <div className="mt-3 w-full">
          <div className="flex items-center justify-center gap-1.5">
            <span className="truncate font-bold text-ink">{person.name}</span>
            {person.isVerified && <VerifiedBadge size={16} pro={person.isPro || person.blueForever} />}
          </div>
          <div className="truncate text-xs text-ink-muted">@{person.username}</div>
          {person.isPro && (
            <div className="mt-1.5">
              <Badge tone="gold">PRO</Badge>
            </div>
          )}
        </div>
        <dl className="mt-4 grid w-full grid-cols-2 gap-2">
          {stats.map((s) => (
            <div
              key={s.label}
              className={cn("rounded-lg bg-surface-sunken px-2 py-2", s.strong && "col-span-2 bg-primary-soft")}
            >
              <dd className={cn("font-mono text-sm font-bold", s.tone ?? "text-ink", s.strong && "text-base")}>
                {s.value}
              </dd>
              <dt className="text-[10px] font-semibold uppercase tracking-wide text-ink-muted">{s.label}</dt>
            </div>
          ))}
        </dl>
      </Link>
    );
  }

  return (
    <Link
      href={`/profile/${person.username}`}
      className={cn("card card-hover flex items-center gap-3 p-3 sm:gap-4 sm:p-4", index === 0 && "border-primary")}
    >
      <RankBadge index={index} large label={rankLabel} />
      <Avatar name={person.name} username={person.username} src={(person as any).avatarUrl} size={44} />
      <div className="min-w-0 flex-1">{nameBlock}</div>
      <dl className="hidden shrink-0 items-center gap-2 sm:flex">
        {stats.map((s) => (
          <div
            key={s.label}
            className={cn("min-w-[84px] rounded-md bg-surface-sunken px-3 py-1.5 text-right", s.strong && "bg-primary-soft")}
          >
            <dd className={cn("font-mono text-sm font-bold", s.tone ?? "text-ink")}>{s.value}</dd>
            <dt className="text-[10px] font-semibold uppercase tracking-wide text-ink-muted">{s.label}</dt>
          </div>
        ))}
      </dl>
      {/* Ringkasan di layar kecil */}
      <div className="shrink-0 text-right sm:hidden">
        <div className={cn("font-mono text-sm font-bold", stats.find((s) => s.strong)?.tone ?? "text-ink")}>
          {(stats.find((s) => s.strong) ?? stats[0]).value}
        </div>
        <div className="text-[10px] uppercase text-ink-muted">{(stats.find((s) => s.strong) ?? stats[0]).label}</div>
      </div>
    </Link>
  );
}

function CardList({ view, children }: { view: ViewMode; children: React.ReactNode }) {
  return (
    <div
      className={cn(
        view === "grid" ? "grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 lg:grid-cols-3" : "flex flex-col gap-3"
      )}
    >
      {children}
    </div>
  );
}

// Leaderboard (PRD 5.7): Rank, Avatar, Nama, statistik, Badge — kini card by card.
export async function CreatorTable({
  rows,
  showEarned = true,
  view = "list",
}: {
  rows: CreatorRow[];
  showEarned?: boolean;
  view?: ViewMode;
}) {
  const t = getT();
  if (rows.length === 0) return <EmptyCard text={t("lb.empty")} />;
  return (
    <CardList view={view}>
      {rows.map((r, i) => {
        const stats: Stat[] = [
          { label: t("lb.replied"), value: r.replied },
          { label: t("lb.rate"), value: `${r.responseRate}%` },
        ];
        if (showEarned) stats.push({ label: t("lb.earned"), value: formatRupiah(r.earned), strong: true, tone: "text-success" });
        return <RankCard key={r.id} index={i} person={r} stats={stats} view={view} rankLabel={t("lb.rank")} />;
      })}
    </CardList>
  );
}

export async function SupporterTable({ rows, view = "list" }: { rows: SupporterRow[]; view?: ViewMode }) {
  const t = getT();
  if (rows.length === 0) return <EmptyCard text={t("lb.empty")} />;
  return (
    <CardList view={view}>
      {rows.map((r, i) => (
        <RankCard
          key={r.id}
          index={i}
          person={r}
          view={view}
          rankLabel={t("lb.rank")}
          stats={[
            { label: t("lb.support"), value: r.totalSupport },
            { label: t("lb.creator"), value: r.creatorsHelped },
            { label: t("lb.nominal"), value: formatRupiah(r.totalNominal), strong: true, tone: "text-primary-ink" },
          ]}
        />
      ))}
    </CardList>
  );
}

export async function WarTable({ rows, view = "list" }: { rows: WarRow[]; view?: ViewMode }) {
  const t = getT();
  if (rows.length === 0) {
    return <EmptyCard text={t("lb.warEmpty")} />;
  }
  return (
    <CardList view={view}>
      {rows.map((r, i) => (
        <RankCard
          key={r.id}
          index={i}
          person={r}
          view={view}
          rankLabel={t("lb.rank")}
          stats={[
            { label: t("lb.unique"), value: r.uniqueSupporters },
            { label: t("lb.totalSupport"), value: formatRupiah(r.totalNominal) },
            { label: t("lb.points"), value: r.points, strong: true, tone: "text-primary-ink" },
          ]}
        />
      ))}
    </CardList>
  );
}
