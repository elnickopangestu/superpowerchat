import Link from "next/link";
import { db } from "@/lib/prisma";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart, Badge, PageHeader, Stat, Table } from "@/components/admin/ui";
import { formatRupiah, KATEGORI_LABEL, rupiahSingkat, STATUS_LABEL } from "@/lib/utils";

const DAYS = 30;
const WIB = 7 * 3600 * 1000;
const dayKey = (d: Date) => new Date(d.getTime() + WIB).toISOString().slice(5, 10); // MM-DD (WIB)

function emptySeries() {
  const out: { label: string; value: number }[] = [];
  for (let i = DAYS - 1; i >= 0; i--) out.push({ label: dayKey(new Date(Date.now() - i * 86400000)), value: 0 });
  return out;
}
function fill(series: { label: string; value: number }[], rows: { at: Date; v: number }[]) {
  const idx = new Map(series.map((s, i) => [s.label, i]));
  for (const r of rows) {
    const i = idx.get(dayKey(r.at));
    if (i !== undefined) series[i].value += r.v;
  }
  return series;
}

export default async function AdminAnalyticsPage() {
  const since = new Date(Date.now() - DAYS * 86400000);
  const since7 = new Date(Date.now() - 7 * 86400000);

  const [
    totalUsers, newUsers7, bannedCount, verifiedCount, proCount, kycPending,
    byStatus, byCategory, recentUsers, recentSupports, recentLedger,
    sumTopup, sumFee, sumWithdraw, sumWdRefund, float, topCreators, topSupporters,
  ] = await Promise.all([
    db.user.count({ where: { role: "USER" } }),
    db.user.count({ where: { role: "USER", createdAt: { gte: since7 } } }),
    db.user.count({ where: { isBanned: true } }),
    db.user.count({ where: { isVerified: true, role: "USER" } }),
    db.user.count({ where: { isPro: true } }),
    db.user.count({ where: { kycStatus: "PENDING" } }),
    db.support.groupBy({ by: ["status"], _count: { _all: true }, _sum: { amount: true } }),
    db.user.groupBy({ by: ["category"], where: { role: "USER" }, _count: { _all: true } }),
    db.user.findMany({ where: { role: "USER", createdAt: { gte: since } }, select: { createdAt: true } }),
    db.support.findMany({ where: { createdAt: { gte: since } }, select: { createdAt: true, amount: true } }),
    db.ledger.findMany({
      where: { createdAt: { gte: since }, type: { in: ["FEE", "TOPUP"] } },
      select: { createdAt: true, amount: true, type: true },
    }),
    db.ledger.aggregate({ where: { type: "TOPUP" }, _sum: { amount: true } }),
    db.ledger.aggregate({ where: { type: "FEE" }, _sum: { amount: true } }),
    db.ledger.aggregate({ where: { type: "WITHDRAW" }, _sum: { amount: true } }),
    db.ledger.aggregate({ where: { type: "WITHDRAW_REFUND" }, _sum: { amount: true } }),
    db.user.aggregate({ where: { role: "USER" }, _sum: { kreditTersedia: true, kreditTerkunci: true } }),
    db.user.findMany({
      where: { role: "USER" }, orderBy: { totalEarned: "desc" }, take: 5,
      select: { id: true, username: true, name: true, totalEarned: true, isVerified: true, responseRate: true },
    }),
    db.user.findMany({
      where: { role: "USER" }, orderBy: { totalSupported: "desc" }, take: 5,
      select: { id: true, username: true, name: true, totalSupported: true },
    }),
  ]);

  const signups = fill(emptySeries(), recentUsers.map((u) => ({ at: u.createdAt, v: 1 })));
  const supportsCount = fill(emptySeries(), recentSupports.map((s) => ({ at: s.createdAt, v: 1 })));
  const gmv = fill(emptySeries(), recentSupports.map((s) => ({ at: s.createdAt, v: s.amount })));
  const revenue = fill(emptySeries(), recentLedger.filter((l) => l.type === "FEE").map((l) => ({ at: l.createdAt, v: l.amount })));
  const topups = fill(emptySeries(), recentLedger.filter((l) => l.type === "TOPUP").map((l) => ({ at: l.createdAt, v: l.amount })));

  const st = (s: string) => byStatus.find((b) => b.status === s);
  const count = (s: string) => st(s)?._count._all ?? 0;
  const replied = count("REPLIED");
  const failed = count("EXPIRED") + count("REFUNDED");
  const decided = replied + failed;
  const replyRate = decided ? Math.round((replied / decided) * 1000) / 10 : 100;
  const totalSupports = byStatus.reduce((a, b) => a + b._count._all, 0);
  const catMax = Math.max(1, ...byCategory.map((c) => c._count._all));

  return (
    <>
      <PageHeader title="Analitik" desc={`Ringkasan platform · grafik ${DAYS} hari terakhir (WIB)`} />

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Stat label="Pendapatan platform" value={formatRupiah(sumFee._sum.amount ?? 0)} sub="Total fee dari Support dibalas" tone="primary" />
        <Stat label="Total top up" value={formatRupiah(sumTopup._sum.amount ?? 0)} sub={`Dicairkan: ${formatRupiah(Math.max(0, Math.abs(sumWithdraw._sum.amount ?? 0) - (sumWdRefund._sum.amount ?? 0)))}`} />
        <Stat label="Pengguna" value={totalUsers.toLocaleString("id-ID")} sub={`+${newUsers7} dalam 7 hari`} />
        <Stat label="Tingkat balasan" value={`${replyRate}%`} sub={`${replied} dibalas · ${failed} refund`} tone={replyRate < 80 ? "danger" : "default"} />
        <Stat label="Kredit tersedia (user)" value={rupiahSingkat(float._sum.kreditTersedia ?? 0)} sub="Kewajiban platform ke user" />
        <Stat label="Kredit terkunci" value={rupiahSingkat(float._sum.kreditTerkunci ?? 0)} sub={`${count("WAITING")} Support menunggu balasan`} tone="gold" />
        <Stat label="Creator Verified / PRO" value={`${verifiedCount} / ${proCount}`} sub={`${kycPending} KYC menunggu`} />
        <Stat label="Akun diblokir" value={String(bannedCount)} tone={bannedCount ? "danger" : "default"} />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card><CardHeader><CardTitle>Pendapatan platform per hari</CardTitle></CardHeader>
          <CardContent><BarChart data={revenue} format={formatRupiah} color="var(--warning)" /></CardContent></Card>
        <Card><CardHeader><CardTitle>Top up per hari</CardTitle></CardHeader>
          <CardContent><BarChart data={topups} format={formatRupiah} /></CardContent></Card>
        <Card><CardHeader><CardTitle>Volume Support (nilai) per hari</CardTitle></CardHeader>
          <CardContent><BarChart data={gmv} format={formatRupiah} color="var(--success)" /></CardContent></Card>
        <Card><CardHeader><CardTitle>Support terkirim per hari</CardTitle></CardHeader>
          <CardContent><BarChart data={supportsCount} color="var(--tier-7)" /></CardContent></Card>
        <Card><CardHeader><CardTitle>Pendaftar baru per hari</CardTitle></CardHeader>
          <CardContent><BarChart data={signups} color="var(--primary)" /></CardContent></Card>

        <Card>
          <CardHeader><CardTitle>Status Support (semua waktu: {totalSupports})</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {["WAITING", "REPLIED", "EXPIRED", "REFUNDED"].map((s) => (
              <div key={s} className="flex items-center justify-between text-sm">
                <span className="text-ink-muted">{STATUS_LABEL[s]}</span>
                <span className="font-semibold tabular-nums">{count(s)} · {rupiahSingkat(st(s)?._sum.amount ?? 0)}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Creator per kategori</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {byCategory.sort((a, b) => b._count._all - a._count._all).map((c) => (
              <div key={c.category} className="text-sm">
                <div className="mb-1 flex justify-between">
                  <span className="text-ink-muted">{KATEGORI_LABEL[c.category] ?? c.category}</span>
                  <span className="font-semibold tabular-nums">{c._count._all}</span>
                </div>
                <div className="h-2 rounded-full bg-surface-sunken">
                  <div className="h-2 rounded-full bg-primary" style={{ width: `${(c._count._all / catMax) * 100}%` }} />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <div>
            <h2 className="mb-2 text-sm font-bold text-ink">Top Creator (pendapatan)</h2>
            <Table head={["Creator", "Pendapatan", "Balas"]}>
              {topCreators.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-2.5"><Link href={`/admin/akun/${u.id}`} className="font-semibold text-primary-ink hover:underline">@{u.username}</Link>{u.isVerified && <span className="ml-1"><Badge tone="blue">✓</Badge></span>}</td>
                  <td className="px-4 py-2.5 tabular-nums">{formatRupiah(u.totalEarned)}</td>
                  <td className="px-4 py-2.5 tabular-nums">{u.responseRate}%</td>
                </tr>
              ))}
            </Table>
          </div>
          <div>
            <h2 className="mb-2 text-sm font-bold text-ink">Top Supporter (total kirim)</h2>
            <Table head={["Supporter", "Total Support"]}>
              {topSupporters.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-2.5"><Link href={`/admin/akun/${u.id}`} className="font-semibold text-primary-ink hover:underline">@{u.username}</Link></td>
                  <td className="px-4 py-2.5 tabular-nums">{formatRupiah(u.totalSupported)}</td>
                </tr>
              ))}
            </Table>
          </div>
        </div>
      </div>
    </>
  );
}
