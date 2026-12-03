import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { Badge } from "@/components/ui/form";
import { cn, formatRupiah } from "@/lib/utils";
import type { CreatorRow, SupporterRow, WarRow } from "@/lib/leaderboard";

export type ViewMode = "grid" | "list";

type Person = {
  username: string;
  name: string;
  isVerified: boolean;
  isPro: boolean;
};

type Stat = { label: string; value: string | number; strong?: boolean; tone?: string };

function VerifiedMark() {
  return (
    <span
      title="Terverifikasi"
      aria-label="Centang Biru"
      className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-blue-500 text-[10px] font-bold text-white"
    >
      ✓
    </span>
  );
}

const MEDAL = ["🥇", "🥈", "🥉"];

function RankBadge({ index, large }: { index: number; large?: boolean }) {
  const top = index < 3;
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full font-extrabold",
        large ? "h-10 w-10 text-lg" : "h-8 w-8 text-sm",
        index === 0 && "bg-amber-100 text-amber-700",
        index === 1 && "bg-slate-200 text-slate-600",
        index === 2 && "bg-orange-100 text-orange-700",
        !top && "bg-slate-100 text-slate-500"
      )}
      aria-label={`Peringkat ${index + 1}`}
    >
      {top ? MEDAL[index] : index + 1}
    </span>
  );
}

function EmptyCard({ text }: { text: string }) {
  return (
    <div className="card border-dashed p-8 text-center text-sm text-slate-500">{text}</div>
  );
}

/** Satu kartu leaderboard, tampil sebagai grid (vertikal) atau list (horizontal). */
function RankCard({
  index,
  person,
  stats,
  view,
}: {
  index: number;
  person: Person;
  stats: Stat[];
  view: ViewMode;
}) {
  const nameBlock = (
    <div className="min-w-0 leading-tight">
      <div className="flex items-center gap-1.5">
        <span className="truncate font-bold text-slate-900">{person.name}</span>
        {person.isVerified && <VerifiedMark />}
        {person.isPro && <Badge tone="gold">PRO</Badge>}
      </div>
      <div className="truncate text-xs text-slate-400">@{person.username}</div>
    </div>
  );

  if (view === "grid") {
    return (
      <Link
        href={`/profile/${person.username}`}
        className={cn(
          "card card-hover relative flex flex-col items-center p-5 text-center",
          index === 0 && "ring-2 ring-amber-300"
        )}
      >
        <div className="absolute left-3 top-3">
          <RankBadge index={index} />
        </div>
        <Avatar name={person.name} username={person.username} size={64} />
        <div className="mt-3 w-full">
          <div className="flex items-center justify-center gap-1.5">
            <span className="truncate font-bold text-slate-900">{person.name}</span>
            {person.isVerified && <VerifiedMark />}
          </div>
          <div className="truncate text-xs text-slate-400">@{person.username}</div>
          {person.isPro && (
            <div className="mt-1.5">
              <Badge tone="gold">★ PRO</Badge>
            </div>
          )}
        </div>
        <dl className="mt-4 grid w-full grid-cols-2 gap-2">
          {stats.map((s) => (
            <div
              key={s.label}
              className={cn("rounded-2xl bg-slate-50 px-2 py-2", s.strong && "col-span-2 bg-primary-soft")}
            >
              <dd className={cn("text-sm font-extrabold", s.tone ?? "text-slate-900", s.strong && "text-base")}>
                {s.value}
              </dd>
              <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">{s.label}</dt>
            </div>
          ))}
        </dl>
      </Link>
    );
  }

  return (
    <Link
      href={`/profile/${person.username}`}
      className={cn("card card-hover flex items-center gap-3 p-3 sm:gap-4 sm:p-4", index === 0 && "ring-2 ring-amber-300")}
    >
      <RankBadge index={index} large />
      <Avatar name={person.name} username={person.username} size={44} />
      <div className="min-w-0 flex-1">{nameBlock}</div>
      <dl className="hidden shrink-0 items-center gap-2 sm:flex">
        {stats.map((s) => (
          <div
            key={s.label}
            className={cn("min-w-[84px] rounded-xl bg-slate-50 px-3 py-1.5 text-right", s.strong && "bg-primary-soft")}
          >
            <dd className={cn("text-sm font-extrabold", s.tone ?? "text-slate-900")}>{s.value}</dd>
            <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">{s.label}</dt>
          </div>
        ))}
      </dl>
      {/* Ringkasan di layar kecil */}
      <div className="shrink-0 text-right sm:hidden">
        <div className={cn("text-sm font-extrabold", stats.find((s) => s.strong)?.tone ?? "text-slate-900")}>
          {(stats.find((s) => s.strong) ?? stats[0]).value}
        </div>
        <div className="text-[10px] uppercase text-slate-400">{(stats.find((s) => s.strong) ?? stats[0]).label}</div>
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
export function CreatorTable({
  rows,
  showEarned = true,
  view = "list",
}: {
  rows: CreatorRow[];
  showEarned?: boolean;
  view?: ViewMode;
}) {
  if (rows.length === 0) return <EmptyCard text="Belum ada data." />;
  return (
    <CardList view={view}>
      {rows.map((r, i) => {
        const stats: Stat[] = [
          { label: "Dibalas", value: r.replied },
          { label: "Resp. Rate", value: `${r.responseRate}%` },
        ];
        if (showEarned) stats.push({ label: "Total Earned", value: formatRupiah(r.earned), strong: true, tone: "text-emerald-700" });
        return <RankCard key={r.id} index={i} person={r} stats={stats} view={view} />;
      })}
    </CardList>
  );
}

export function SupporterTable({ rows, view = "list" }: { rows: SupporterRow[]; view?: ViewMode }) {
  if (rows.length === 0) return <EmptyCard text="Belum ada data." />;
  return (
    <CardList view={view}>
      {rows.map((r, i) => (
        <RankCard
          key={r.id}
          index={i}
          person={r}
          view={view}
          stats={[
            { label: "Support", value: r.totalSupport },
            { label: "Creator", value: r.creatorsHelped },
            { label: "Nominal", value: formatRupiah(r.totalNominal), strong: true, tone: "text-primary-dark" },
          ]}
        />
      ))}
    </CardList>
  );
}

export function WarTable({ rows, view = "list" }: { rows: WarRow[]; view?: ViewMode }) {
  if (rows.length === 0) {
    return <EmptyCard text="Belum ada poin bulan ini. Jadilah yang pertama!" />;
  }
  return (
    <CardList view={view}>
      {rows.map((r, i) => (
        <RankCard
          key={r.id}
          index={i}
          person={r}
          view={view}
          stats={[
            { label: "Supporter Unik", value: r.uniqueSupporters },
            { label: "Total Support", value: formatRupiah(r.totalNominal) },
            { label: "Poin", value: r.points, strong: true, tone: "text-primary-dark" },
          ]}
        />
      ))}
    </CardList>
  );
}
