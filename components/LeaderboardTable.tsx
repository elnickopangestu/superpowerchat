import { Avatar } from "@/components/Avatar";
import { Badge } from "@/components/ui/form";
import { formatRupiah } from "@/lib/utils";
import type { CreatorRow, SupporterRow, WarRow } from "@/lib/leaderboard";

function VerifiedMark() {
  return (
    <span title="Terverifikasi" className="text-blue-500" aria-label="Centang Biru">
      ✓
    </span>
  );
}

function ProBadge() {
  return <Badge tone="gold">PRO</Badge>;
}

// Tabel Leaderboard (PRD 5.7): Rank, Avatar, Nama, statistik, Badge.
export function CreatorTable({ rows, showEarned = true }: { rows: CreatorRow[]; showEarned?: boolean }) {
  if (rows.length === 0) {
    return <p className="rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-500">Belum ada data.</p>;
  }
  return (
    <div className="overflow-x-auto rounded-2xl border border-slate-200">
      <table className="w-full min-w-[560px] text-left text-sm">
        <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
          <tr>
            <th className="px-4 py-3">Rank</th>
            <th className="px-4 py-3">Creator</th>
            <th className="px-4 py-3 text-right">Total Dibalas</th>
            <th className="px-4 py-3 text-right">Response Rate</th>
            {showEarned && <th className="px-4 py-3 text-right">Total Earned</th>}
            <th className="px-4 py-3">Badge</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((r, i) => (
            <tr key={r.id} className="bg-white hover:bg-slate-50">
              <td className="px-4 py-3 font-bold text-slate-400">#{i + 1}</td>
              <td className="px-4 py-3">
                <div className="flex items-center gap-2">
                  <Avatar name={r.name} username={r.username} size={30} />
                  <div className="leading-tight">
                    <div className="font-semibold text-slate-900">
                      {r.name} {r.isVerified && <VerifiedMark />}
                    </div>
                    <div className="text-xs text-slate-400">@{r.username}</div>
                  </div>
                </div>
              </td>
              <td className="px-4 py-3 text-right font-medium">{r.replied}</td>
              <td className="px-4 py-3 text-right font-medium">{r.responseRate}%</td>
              {showEarned && <td className="px-4 py-3 text-right font-bold text-emerald-700">{formatRupiah(r.earned)}</td>}
              <td className="px-4 py-3">{r.isPro ? <ProBadge /> : <span className="text-xs text-slate-300">—</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function SupporterTable({ rows }: { rows: SupporterRow[] }) {
  if (rows.length === 0) {
    return <p className="rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-500">Belum ada data.</p>;
  }
  return (
    <div className="overflow-x-auto rounded-2xl border border-slate-200">
      <table className="w-full min-w-[560px] text-left text-sm">
        <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
          <tr>
            <th className="px-4 py-3">Rank</th>
            <th className="px-4 py-3">Supporter</th>
            <th className="px-4 py-3 text-right">Total Support</th>
            <th className="px-4 py-3 text-right">Nominal</th>
            <th className="px-4 py-3 text-right">Jumlah Creator Dibantu</th>
            <th className="px-4 py-3">Badge</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((r, i) => (
            <tr key={r.id} className="bg-white hover:bg-slate-50">
              <td className="px-4 py-3 font-bold text-slate-400">#{i + 1}</td>
              <td className="px-4 py-3">
                <div className="flex items-center gap-2">
                  <Avatar name={r.name} username={r.username} size={30} />
                  <div className="leading-tight">
                    <div className="font-semibold text-slate-900">
                      {r.name} {r.isVerified && <VerifiedMark />}
                    </div>
                    <div className="text-xs text-slate-400">@{r.username}</div>
                  </div>
                </div>
              </td>
              <td className="px-4 py-3 text-right font-medium">{r.totalSupport}</td>
              <td className="px-4 py-3 text-right font-bold text-primary-dark">{formatRupiah(r.totalNominal)}</td>
              <td className="px-4 py-3 text-right font-medium">{r.creatorsHelped}</td>
              <td className="px-4 py-3">{r.isPro ? <ProBadge /> : <span className="text-xs text-slate-300">—</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function WarTable({ rows }: { rows: WarRow[] }) {
  if (rows.length === 0) {
    return (
      <p className="rounded-xl bg-white/90 p-6 text-center text-sm text-slate-500">
        Belum ada poin bulan ini. Jadilah yang pertama!
      </p>
    );
  }
  return (
    <div className="overflow-x-auto rounded-2xl border border-white/30 bg-white shadow-md">
      <table className="w-full min-w-[520px] text-left text-sm">
        <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
          <tr>
            <th className="px-4 py-3">Rank</th>
            <th className="px-4 py-3">Creator</th>
            <th className="px-4 py-3 text-right">Supporter Unik</th>
            <th className="px-4 py-3 text-right">Total Support</th>
            <th className="px-4 py-3 text-right">Poin</th>
            <th className="px-4 py-3">Badge</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((r, i) => (
            <tr key={r.id} className="hover:bg-slate-50">
              <td className="px-4 py-3">
                <span className={i === 0 ? "text-lg font-extrabold text-gold" : "font-bold text-slate-400"}>
                  {i === 0 ? "🏆" : ""} #{i + 1}
                </span>
              </td>
              <td className="px-4 py-3">
                <div className="flex items-center gap-2">
                  <Avatar name={r.name} username={r.username} size={30} />
                  <div className="leading-tight">
                    <div className="font-semibold text-slate-900">
                      {r.name} {r.isVerified && <VerifiedMark />}
                    </div>
                    <div className="text-xs text-slate-400">@{r.username}</div>
                  </div>
                </div>
              </td>
              <td className="px-4 py-3 text-right font-medium">{r.uniqueSupporters}</td>
              <td className="px-4 py-3 text-right font-medium">{formatRupiah(r.totalNominal)}</td>
              <td className="px-4 py-3 text-right text-base font-extrabold text-primary-dark">{r.points}</td>
              <td className="px-4 py-3">{r.isPro ? <ProBadge /> : <span className="text-xs text-slate-300">—</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
