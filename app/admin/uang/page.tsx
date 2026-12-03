import Link from "next/link";
import { db } from "@/lib/prisma";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge, Flash, inputCls, PageHeader, Pager, Stat, Table } from "@/components/admin/ui";
import { adjustBalanceAction, refundSupportAction, resolvePayoutAction, syncPayoutAction, updateSettingsAction } from "@/app/admin/actions";
import { getSettings, SETTING_META, type SettingKey } from "@/lib/settings";
import { formatLedgerAmount, formatRupiah, formatTanggalWaktu } from "@/lib/utils";

const PAGE_SIZE = 20;
const TYPES = ["TOPUP", "WITHDRAW", "WITHDRAW_REFUND", "SUPPORT_SENT", "SUPPORT_RECEIVED", "FEE", "REFUND", "PRO_PAYMENT", "ADJUSTMENT"];

export default async function AdminMoneyPage({
  searchParams,
}: {
  searchParams: { ok?: string; err?: string; type?: string; page?: string };
}) {
  const cfg = await getSettings();
  const type = TYPES.includes(searchParams.type ?? "") ? searchParams.type! : undefined;
  const page = Math.max(1, Number(searchParams.page) || 1);
  const since30 = new Date(Date.now() - 30 * 86400000);

  const [fee30, feeAll, topup30, wd30, float, waiting, ledger, wdRefund30, stuckPayouts] = await Promise.all([
    db.ledger.aggregate({ where: { type: "FEE", createdAt: { gte: since30 } }, _sum: { amount: true } }),
    db.ledger.aggregate({ where: { type: "FEE" }, _sum: { amount: true } }),
    db.ledger.aggregate({ where: { type: "TOPUP", createdAt: { gte: since30 } }, _sum: { amount: true } }),
    db.ledger.aggregate({ where: { type: "WITHDRAW", createdAt: { gte: since30 } }, _sum: { amount: true } }),
    db.user.aggregate({ where: { role: "USER" }, _sum: { kreditTersedia: true, kreditTerkunci: true } }),
    db.support.findMany({
      where: { status: "WAITING" }, orderBy: { expiresAt: "asc" }, take: 15,
      include: { sender: { select: { username: true } }, receiver: { select: { username: true } } },
    }),
    db.ledger.findMany({
      where: type ? { type } : {}, orderBy: { createdAt: "desc" }, take: PAGE_SIZE + 1, skip: (page - 1) * PAGE_SIZE,
      include: { user: { select: { id: true, username: true } } },
    }),
    db.ledger.aggregate({ where: { type: "WITHDRAW_REFUND", createdAt: { gte: since30 } }, _sum: { amount: true } }),
    db.payout.findMany({
      where: { status: { in: ["UNKNOWN", "REQUESTED", "PROCESSING"] } },
      orderBy: { createdAt: "asc" }, take: 20,
    }),
  ]);
  const payoutUsers = new Map(
    (await db.user.findMany({ where: { id: { in: stuckPayouts.map((p) => p.userId) } }, select: { id: true, username: true } })).map((u) => [u.id, u.username])
  );
  const hasNext = ledger.length > PAGE_SIZE;
  const rows = ledger.slice(0, PAGE_SIZE);

  return (
    <>
      <PageHeader title="Pengaturan Uang" desc="Tarif platform, koreksi saldo, refund, dan seluruh buku besar (Ledger)." />
      <Flash ok={searchParams.ok} err={searchParams.err} />

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Stat label="Fee 30 hari" value={formatRupiah(fee30._sum.amount ?? 0)} tone="primary" sub={`Total: ${formatRupiah(feeAll._sum.amount ?? 0)}`} />
        <Stat label="Top up 30 hari" value={formatRupiah(topup30._sum.amount ?? 0)} />
        <Stat label="Cairkan 30 hari (bersih)" value={formatRupiah(Math.max(0, Math.abs(wd30._sum.amount ?? 0) - (wdRefund30._sum.amount ?? 0)))} />
        <Stat label="Saldo user (tersedia + terkunci)" value={formatRupiah((float._sum.kreditTersedia ?? 0) + (float._sum.kreditTerkunci ?? 0))} sub={`Terkunci ${formatRupiah(float._sum.kreditTerkunci ?? 0)}`} tone="gold" />
      </div>

      <div className="mt-6 grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Tarif &amp; batas</CardTitle>
            <CardDescription>Berlaku untuk transaksi baru. Support yang sudah dikirim memakai tarif saat dikirim.</CardDescription>
          </CardHeader>
          <CardContent>
            <form action={updateSettingsAction} className="grid gap-3 sm:grid-cols-2">
              {(Object.keys(SETTING_META) as SettingKey[]).map((k) => (
                <label key={k} className="text-sm">
                  <span className="mb-1 block font-semibold text-ink">{SETTING_META[k].label} ({SETTING_META[k].unit})</span>
                  <input name={k} type="number" required min={SETTING_META[k].min} max={SETTING_META[k].max} defaultValue={cfg[k]} className={inputCls} />
                  <span className="mt-0.5 block text-xs text-ink-muted">{SETTING_META[k].hint}</span>
                </label>
              ))}
              <div className="sm:col-span-2">
                <Button type="submit">Simpan pengaturan</Button>
                <span className="ml-3 text-xs text-ink-muted">Saat ini: Creator {100 - cfg.feePercent}% · Platform {cfg.feePercent}%</span>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Koreksi saldo manual</CardTitle>
            <CardDescription>Menambah/mengurangi Kredit Tersedia. Selalu tercatat di Ledger (ADJUSTMENT) dan Log Aktivitas.</CardDescription>
          </CardHeader>
          <CardContent>
            <form action={adjustBalanceAction} className="grid gap-3 sm:grid-cols-2">
              <input type="hidden" name="returnTo" value="/admin/uang" />
              <label className="text-sm sm:col-span-2">
                <span className="mb-1 block font-semibold text-ink">User (username, email, atau ID)</span>
                <input name="userId" required className={inputCls} placeholder="@budi" />
              </label>
              <label className="text-sm">
                <span className="mb-1 block font-semibold text-ink">Arah</span>
                <select name="direction" className={inputCls}>
                  <option value="credit">Tambah saldo</option>
                  <option value="debit">Kurangi saldo</option>
                </select>
              </label>
              <label className="text-sm">
                <span className="mb-1 block font-semibold text-ink">Nominal (Rp)</span>
                <input name="amount" type="number" min={1} max={100000000} required className={inputCls} />
              </label>
              <label className="text-sm sm:col-span-2">
                <span className="mb-1 block font-semibold text-ink">Alasan (wajib)</span>
                <input name="reason" required minLength={5} className={inputCls} placeholder="Mis. kompensasi gagal top up" />
              </label>
              <div className="sm:col-span-2"><Button type="submit" variant="secondary">Terapkan koreksi</Button></div>
            </form>
          </CardContent>
        </Card>
      </div>

      <h2 className="mb-1 mt-8 text-lg font-bold">Payout yang belum selesai</h2>
      <p className="mb-2 text-sm text-ink-muted">
        &ldquo;Hasil tidak pasti&rdquo; berarti permintaan ke Iris tidak jelas berhasil atau tidak. Periksa dashboard Iris (cari catatan <code>SPC-WD-[id]</code>)
        sebelum menandai gagal (Kredit dikembalikan) atau selesai.
      </p>
      <Table head={["Pengguna", "Nominal", "Status", "Tindakan"]}>
        {stuckPayouts.length === 0 && <tr><td colSpan={4} className="px-4 py-6 text-center text-ink-muted">Tidak ada payout yang menggantung.</td></tr>}
        {stuckPayouts.map((p) => (
          <tr key={p.id} className={p.status === "UNKNOWN" ? "bg-warning-soft/40" : ""}>
            <td className="px-4 py-2.5">
              <Link href={`/admin/akun/${p.userId}`} className="font-semibold text-primary-ink hover:underline">@{payoutUsers.get(p.userId) ?? "?"}</Link>
              <p className="text-xs text-ink-muted">{p.bankName} ••••{p.bankAccount.slice(-4)} · {p.id}</p>
            </td>
            <td className="whitespace-nowrap px-4 py-2.5 tabular-nums">{formatRupiah(p.net)}</td>
            <td className="px-4 py-2.5">
              <Badge tone={p.status === "UNKNOWN" ? "red" : "gold"}>{p.status === "UNKNOWN" ? "Hasil tidak pasti" : p.status}</Badge>
              <p className="text-xs text-ink-muted">{formatTanggalWaktu(p.createdAt)}{p.gatewayStatus ? ` · ${p.gatewayStatus}` : ""}</p>
            </td>
            <td className="px-4 py-2.5">
              <div className="flex flex-col gap-2">
                {p.irisRef && (
                  <form action={syncPayoutAction}>
                    <input type="hidden" name="payoutId" value={p.id} />
                    <Button type="submit" size="sm" variant="outline">Cek status</Button>
                  </form>
                )}
                <form action={resolvePayoutAction} className="flex flex-wrap items-center gap-2">
                  <input type="hidden" name="payoutId" value={p.id} />
                  <input name="reason" required minLength={5} placeholder="Alasan / bukti" className={inputCls + " h-9 w-40"} />
                  <Button type="submit" name="outcome" value="failed" size="sm" variant="destructive">Gagal + refund</Button>
                  <Button type="submit" name="outcome" value="completed" size="sm" variant="secondary">Tandai selesai</Button>
                </form>
              </div>
            </td>
          </tr>
        ))}
      </Table>

      <h2 className="mb-2 mt-8 text-lg font-bold">Support menunggu balasan (paling cepat kedaluwarsa)</h2>
      <Table head={["Dari → Ke", "Nominal", "Kedaluwarsa", "Refund paksa"]}>
        {waiting.length === 0 && <tr><td colSpan={4} className="px-4 py-6 text-center text-ink-muted">Tidak ada Support yang menunggu.</td></tr>}
        {waiting.map((s) => (
          <tr key={s.id}>
            <td className="px-4 py-2.5">@{s.sender.username} → @{s.receiver.username}</td>
            <td className="px-4 py-2.5 tabular-nums">{formatRupiah(s.amount)}</td>
            <td className="px-4 py-2.5">{formatTanggalWaktu(s.expiresAt)}</td>
            <td className="px-4 py-2.5">
              <form action={refundSupportAction} className="flex gap-2">
                <input type="hidden" name="supportId" value={s.id} />
                <input name="reason" required minLength={5} placeholder="Alasan" className={inputCls + " h-9"} />
                <Button type="submit" size="sm" variant="destructive">Refund</Button>
              </form>
            </td>
          </tr>
        ))}
      </Table>

      <div className="mb-2 mt-8 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">Buku besar (Ledger)</h2>
        <div className="flex flex-wrap gap-1.5">
          <Link href="/admin/uang" className={`rounded-full px-3 py-1 text-xs font-semibold ${!type ? "bg-primary text-on-primary" : "bg-surface-sunken text-ink-muted"}`}>Semua</Link>
          {TYPES.map((t) => (
            <Link key={t} href={`/admin/uang?type=${t}`} className={`rounded-full px-3 py-1 text-xs font-semibold ${type === t ? "bg-primary text-on-primary" : "bg-surface-sunken text-ink-muted"}`}>{t}</Link>
          ))}
        </div>
      </div>
      <Table head={["Waktu", "User", "Tipe", "Nominal", "Saldo setelah", "Keterangan"]}>
        {rows.map((l) => (
          <tr key={l.id}>
            <td className="whitespace-nowrap px-4 py-2.5 text-ink-muted">{formatTanggalWaktu(l.createdAt)}</td>
            <td className="px-4 py-2.5"><Link href={`/admin/akun/${l.user.id}`} className="font-semibold text-primary-ink hover:underline">@{l.user.username}</Link></td>
            <td className="px-4 py-2.5"><Badge tone={l.type === "FEE" ? "gold" : l.type === "ADJUSTMENT" ? "red" : "slate"}>{l.type}</Badge></td>
            <td className={`whitespace-nowrap px-4 py-2.5 font-semibold tabular-nums ${l.amount < 0 ? "text-danger" : "text-success"}`}>{formatLedgerAmount(l.amount)}</td>
            <td className="whitespace-nowrap px-4 py-2.5 tabular-nums">{formatRupiah(l.balanceAfter)}</td>
            <td className="max-w-xs truncate px-4 py-2.5 text-ink-muted" title={l.description}>{l.description}</td>
          </tr>
        ))}
      </Table>
      <Pager base={type ? `/admin/uang?type=${type}` : "/admin/uang"} page={page} hasNext={hasNext} />
    </>
  );
}
