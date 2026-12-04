import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge, Flash, inputCls, PageHeader, Stat, Table } from "@/components/admin/ui";
import {
  adjustBalanceAction, editProfileAction, resetPasswordAction, setKycAction, setProAction, setRoleAction,
  toggleBanAction, toggleBlueForeverAction, toggleVerifiedAction,
} from "@/app/admin/actions";
import { formatLedgerAmount, formatRupiah, formatTanggal, formatTanggalWaktu, STATUS_LABEL } from "@/lib/utils";

function Act({ action, userId, children, ...rest }: { action: (f: FormData) => Promise<void>; userId: string; children: React.ReactNode; [k: string]: unknown }) {
  const { variant, name, value } = rest as { variant?: "outline" | "destructive" | "secondary"; name?: string; value?: string };
  return (
    <form action={action}>
      <input type="hidden" name="userId" value={userId} />
      {name && <input type="hidden" name={name} value={value} />}
      <Button type="submit" size="sm" variant={variant ?? "outline"}>{children}</Button>
    </form>
  );
}

export default async function AdminUserDetail({ params, searchParams }: { params: { id: string }; searchParams: { ok?: string; err?: string } }) {
  const me = await requireAdmin();
  const u = await db.user.findUnique({ where: { id: params.id } });
  if (!u) notFound();

  const [ledger, sent, received] = await Promise.all([
    db.ledger.findMany({ where: { userId: u.id }, orderBy: { createdAt: "desc" }, take: 10 }),
    db.support.findMany({ where: { senderId: u.id }, orderBy: { createdAt: "desc" }, take: 5, include: { receiver: { select: { username: true } } } }),
    db.support.findMany({ where: { receiverId: u.id }, orderBy: { createdAt: "desc" }, take: 5, include: { sender: { select: { username: true } } } }),
  ]);
  const self = u.id === me.id;
  const path = `/admin/akun/${u.id}`;

  return (
    <>
      <Link href="/admin/akun" className="mb-3 inline-block text-sm font-semibold text-primary-ink">← Semua akun</Link>
      <PageHeader title={`@${u.username}`} desc={`${u.name} · ${u.email} · terdaftar ${formatTanggal(u.createdAt)}`}>
        <div className="flex flex-wrap gap-1.5">
          {u.role === "ADMIN" && <Badge tone="gold">ADMIN</Badge>}
          {u.blueForever && <Badge tone="blue">Biru permanen</Badge>}
          {u.isVerified && !u.blueForever && <Badge tone={u.isPro ? "blue" : "slate"}>{u.isPro ? "Centang biru (PRO)" : "Centang abu-abu (KYC)"}</Badge>}
          {u.isPro && <Badge tone="gold">PRO</Badge>}
          {u.isBanned && <Badge tone="red">DIBLOKIR</Badge>}
          <Badge>KYC: {u.kycStatus}</Badge>
        </div>
      </PageHeader>
      <Flash ok={searchParams.ok} err={searchParams.err} />

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Stat label="Kredit tersedia" value={formatRupiah(u.kreditTersedia)} tone="primary" />
        <Stat label="Kredit terkunci" value={formatRupiah(u.kreditTerkunci)} tone="gold" />
        <Stat label="Total pendapatan" value={formatRupiah(u.totalEarned)} sub={`Balasan ${u.responseRate}% · rata-rata ${u.avgResponseMinutes} mnt`} />
        <Stat label="Total mengirim Support" value={formatRupiah(u.totalSupported)} sub={`Rating ${u.rating.toFixed(1)} (${u.ratingCount})`} />
      </div>

      <div className="mt-6 grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Tindakan akun</CardTitle><CardDescription>Semua tindakan dicatat di Log Aktivitas.</CardDescription></CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Act action={toggleVerifiedAction} userId={u.id}>{u.isVerified ? "Cabut centang abu-abu (KYC)" : "Beri centang abu-abu (KYC)"}</Act>
              <Act action={toggleBlueForeverAction} userId={u.id}>{u.blueForever ? "Cabut biru permanen" : "Beri biru permanen"}</Act>
              <Act action={setProAction} userId={u.id}>{u.isPro ? "Cabut PRO" : "Beri PRO 30 hari"}</Act>
              <Act action={resetPasswordAction} userId={u.id}>Reset password</Act>
              {!self && u.role !== "ADMIN" && (
                <Act action={toggleBanAction} userId={u.id} variant={u.isBanned ? "outline" : "destructive"}>{u.isBanned ? "Buka blokir" : "Blokir akun"}</Act>
              )}
              {!self && <Act action={setRoleAction} userId={u.id} name="role" value={u.role === "ADMIN" ? "USER" : "ADMIN"} variant="secondary">{u.role === "ADMIN" ? "Turunkan ke User" : "Jadikan Admin"}</Act>}
            </div>
            <div>
              <p className="mb-2 text-sm font-semibold text-ink">Status KYC</p>
              <div className="flex flex-wrap gap-2">
                <Act action={setKycAction} userId={u.id} name="status" value="VERIFIED">Setujui KYC</Act>
                <Act action={setKycAction} userId={u.id} name="status" value="REJECTED">Tolak</Act>
                <Act action={setKycAction} userId={u.id} name="status" value="NONE">Reset</Act>
              </div>
              {(u.ktpPhotoUrl || u.selfieUrl) && (
                <div className="mt-3 grid grid-cols-2 gap-3 text-xs text-ink-muted">
                  {u.ktpPhotoUrl && <div><p className="mb-1">Foto KTP · {u.ktpNumber}</p>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={u.ktpPhotoUrl} alt="KTP" className="max-h-44 rounded-lg border" /></div>}
                  {u.selfieUrl && <div><p className="mb-1">Selfie</p>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={u.selfieUrl} alt="Selfie" className="max-h-44 rounded-lg border" /></div>}
                </div>
              )}
              {u.bankName && <p className="mt-2 text-xs text-ink-muted">Rekening: {u.bankName} ••••{(u.bankAccount ?? "").slice(-4)} a.n. {u.bankHolder}</p>}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Edit profil</CardTitle></CardHeader>
          <CardContent>
            <form action={editProfileAction} className="grid gap-3">
              <input type="hidden" name="userId" value={u.id} />
              <label className="text-sm"><span className="mb-1 block font-semibold">Nama</span><input name="name" defaultValue={u.name} required maxLength={60} className={inputCls} /></label>
              <label className="text-sm"><span className="mb-1 block font-semibold">Bio</span><textarea name="bio" defaultValue={u.bio ?? ""} maxLength={300} rows={2} className={inputCls + " h-auto py-2"} /></label>
              <label className="text-sm"><span className="mb-1 block font-semibold">Harga Personal Chat (Rp)</span><input name="chatPrice" type="number" defaultValue={u.chatPrice} required className={inputCls} /></label>
              <div><Button type="submit">Simpan profil</Button></div>
            </form>
          </CardContent>
        </Card>
      </div>

      <Card className="mt-4">
        <CardHeader><CardTitle>Koreksi saldo</CardTitle></CardHeader>
        <CardContent>
          <form action={adjustBalanceAction} className="grid gap-3 sm:grid-cols-[auto_1fr_2fr_auto]">
            <input type="hidden" name="userId" value={u.id} />
            <input type="hidden" name="returnTo" value={path} />
            <select name="direction" className={inputCls}><option value="credit">Tambah</option><option value="debit">Kurangi</option></select>
            <input name="amount" type="number" min={1} max={100000000} required placeholder="Nominal Rp" className={inputCls} />
            <input name="reason" required minLength={5} placeholder="Alasan (wajib)" className={inputCls} />
            <Button type="submit" variant="secondary">Terapkan</Button>
          </form>
        </CardContent>
      </Card>

      <h2 className="mb-2 mt-8 text-lg font-bold">Ledger terbaru</h2>
      <Table head={["Waktu", "Tipe", "Nominal", "Saldo setelah", "Keterangan"]}>
        {ledger.length === 0 && <tr><td colSpan={5} className="px-4 py-6 text-center text-ink-muted">Belum ada transaksi.</td></tr>}
        {ledger.map((l) => (
          <tr key={l.id}>
            <td className="whitespace-nowrap px-4 py-2.5 text-ink-muted">{formatTanggalWaktu(l.createdAt)}</td>
            <td className="px-4 py-2.5"><Badge>{l.type}</Badge></td>
            <td className={`whitespace-nowrap px-4 py-2.5 font-semibold tabular-nums ${l.amount < 0 ? "text-danger" : "text-success"}`}>{formatLedgerAmount(l.amount)}</td>
            <td className="whitespace-nowrap px-4 py-2.5 tabular-nums">{formatRupiah(l.balanceAfter)}</td>
            <td className="max-w-sm truncate px-4 py-2.5 text-ink-muted" title={l.description}>{l.description}</td>
          </tr>
        ))}
      </Table>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <div>
          <h2 className="mb-2 text-sm font-bold text-ink">Support dikirim</h2>
          <Table head={["Ke", "Nominal", "Status"]}>
            {sent.map((s) => (<tr key={s.id}><td className="px-4 py-2.5">@{s.receiver.username}</td><td className="px-4 py-2.5 tabular-nums">{formatRupiah(s.amount)}</td><td className="px-4 py-2.5">{STATUS_LABEL[s.status]?.split(" · ")[0] ?? s.status}</td></tr>))}
            {sent.length === 0 && <tr><td colSpan={3} className="px-4 py-4 text-center text-ink-muted">Belum ada.</td></tr>}
          </Table>
        </div>
        <div>
          <h2 className="mb-2 text-sm font-bold text-ink">Support diterima</h2>
          <Table head={["Dari", "Nominal", "Status"]}>
            {received.map((s) => (<tr key={s.id}><td className="px-4 py-2.5">@{s.sender.username}</td><td className="px-4 py-2.5 tabular-nums">{formatRupiah(s.amount)}</td><td className="px-4 py-2.5">{STATUS_LABEL[s.status]?.split(" · ")[0] ?? s.status}</td></tr>))}
            {received.length === 0 && <tr><td colSpan={3} className="px-4 py-4 text-center text-ink-muted">Belum ada.</td></tr>}
          </Table>
        </div>
      </div>
    </>
  );
}
