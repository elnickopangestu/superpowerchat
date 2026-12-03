import Link from "next/link";
import { cn } from "@/lib/utils";

export function PageHeader({ title, desc, children }: { title: string; desc?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-extrabold text-ink">{title}</h1>
        {desc && <p className="mt-1 text-sm text-ink-muted">{desc}</p>}
      </div>
      {children}
    </div>
  );
}

/** Pesan hasil aksi (?ok= / ?err=) dari server action. */
export function Flash({ ok, err }: { ok?: string; err?: string }) {
  if (!ok && !err) return null;
  return (
    <div
      role="status"
      className={cn(
        "mb-5 break-words rounded-md border px-4 py-3 text-sm font-medium",
        err ? "border-danger bg-danger-soft text-danger" : "border-success bg-success-soft text-success"
      )}
    >
      {err ?? ok}
    </div>
  );
}

export function Stat({
  label,
  value,
  sub,
  tone = "default",
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: "default" | "primary" | "gold" | "danger";
}) {
  const color = { default: "text-ink", primary: "text-primary-ink", gold: "text-warning", danger: "text-danger" }[tone];
  return (
    <div className="rounded-lg border border-border bg-surface p-4 shadow-sm">
      <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">{label}</p>
      <p className={cn("mt-1 whitespace-nowrap text-[clamp(0.95rem,4.4vw,1.5rem)] font-extrabold tabular-nums", color)}>{value}</p>
      {sub && <p className="mt-0.5 text-xs text-ink-muted">{sub}</p>}
    </div>
  );
}

/** Grafik batang sederhana (SVG, tanpa library). */
export function BarChart({
  data,
  format = (n) => String(n),
  color = "var(--accent)",
}: {
  data: { label: string; value: number }[];
  format?: (n: number) => string;
  color?: string;
}) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const W = 600;
  const H = 140;
  const bw = W / data.length;
  const total = data.reduce((a, d) => a + d.value, 0);
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H + 18}`} className="h-44 w-full" role="img" aria-label="Grafik batang">
        {data.map((d, i) => {
          const h = Math.max(d.value > 0 ? 2 : 0, (d.value / max) * H);
          return (
            <g key={d.label}>
              <title>{`${d.label}: ${format(d.value)}`}</title>
              <rect x={i * bw + 2} y={H - h} width={Math.max(1, bw - 4)} height={h} rx={2} style={{ fill: color }} opacity={d.value ? 1 : 0.25} />
            </g>
          );
        })}
        <line x1="0" y1={H + 0.5} x2={W} y2={H + 0.5} stroke="var(--border)" />
        <text x="0" y={H + 14} fontSize="10" fill="var(--ink-muted)">{data[0]?.label}</text>
        <text x={W} y={H + 14} fontSize="10" fill="var(--ink-muted)" textAnchor="end">{data[data.length - 1]?.label}</text>
      </svg>
      <p className="mt-1 text-xs text-ink-muted">Total periode: <b className="text-ink">{format(total)}</b> · puncak harian {format(max)}</p>
    </div>
  );
}

export function Table({ head, children }: { head: string[]; children: React.ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-border bg-surface shadow-sm">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead className="border-b border-border bg-surface-sunken text-xs uppercase tracking-wide text-ink-muted">
          <tr>
            {head.map((h) => (
              <th key={h} className="px-4 py-3 font-semibold">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">{children}</tbody>
      </table>
    </div>
  );
}

export function Pager({ base, page, hasNext }: { base: string; page: number; hasNext: boolean }) {
  const href = (p: number) => `${base}${base.includes("?") ? "&" : "?"}page=${p}`;
  return (
    <div className="mt-4 flex items-center justify-between text-sm">
      {page > 1 ? <Link href={href(page - 1)} className="font-semibold text-primary-ink">← Sebelumnya</Link> : <span />}
      <span className="text-ink-muted">Halaman {page}</span>
      {hasNext ? <Link href={href(page + 1)} className="font-semibold text-primary-ink">Berikutnya →</Link> : <span />}
    </div>
  );
}

export function Badge({ children, tone = "slate" }: { children: React.ReactNode; tone?: "slate" | "green" | "red" | "blue" | "gold" }) {
  const c = {
    slate: "bg-surface-sunken text-ink",
    green: "bg-success-soft text-success",
    red: "bg-danger-soft text-danger",
    blue: "bg-primary-soft text-primary-ink",
    gold: "bg-warning-soft text-warning",
  }[tone];
  return <span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-semibold", c)}>{children}</span>;
}

export const inputCls =
  "h-10 w-full rounded-md border border-border-strong bg-surface px-3 text-sm focus:outline-none focus:ring-2 focus:ring-accent";
