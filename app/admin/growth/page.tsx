import Link from "next/link";
import { db } from "@/lib/prisma";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge, Flash, inputCls, PageHeader, Stat, Table } from "@/components/admin/ui";
import { postOfficialAction } from "@/app/admin/actions";
import { formatRupiah, formatTanggal, formatTanggalWaktu } from "@/lib/utils";

const COHORT_DAYS = 14;
const WIB = 7 * 3600 * 1000;
const dayKey = (d: Date) => new Date(d.getTime() + WIB).toISOString().slice(0, 10);

const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "–");

export default async function AdminGrowthPage({ searchParams }: { searchParams: { ok?: string; err?: string } }) {
  const since = new Date(Date.now() - COHORT_DAYS * 86400000);
  const real = { role: "USER", username: { not: "superpowerchat" } } as const;

  const official = await db.user.findUnique({ where: { username: "superpowerchat" }, select: { id: true, isVerified: true, name: true } });
  const [totalUsers, topupGroups, senderGroups, repliedGroups, cohort, soon, idle, recentPosts] = await Promise.all([
    db.user.count({ where: real }),
    db.ledger.groupBy({ by: ["userId"], where: { type: "TOPUP", user: real } }),
    db.support.groupBy({ by: ["senderId"], where: { sender: real } }),
    db.support.groupBy({ by: ["senderId"], where: { status: "REPLIED", sender: real } }),
    db.user.findMany({ where: { ...real, createdAt: { gte: since } }, select: { id: true, createdAt: true } }),
    // Janji 24 jam: Support yang hampir kedaluwarsa tanpa balasan
    db.support.findMany({
      where: { status: "WAITING", expiresAt: { lt: new Date(Date.now() + 6 * 3600 * 1000) } },
      orderBy: { expiresAt: "asc" }, take: 10,
      include: { receiver: { select: { id: true, username: true } }, sender: { select: { username: true } } },
    }),
    // Daftar > 1 hari lalu tapi belum pernah top up
    db.user.findMany({
      where: { ...real, createdAt: { lt: new Date(Date.now() - 86400000) }, ledgers: { none: { type: "TOPUP" } } },
      orderBy: { createdAt: "desc" }, take: 10,
      select: { id: true, username: true, email: true, createdAt: true, category: true },
    }),
    official
      ? db.status.findMany({ where: { authorId: official.id }, orderBy: { createdAt: "desc" }, take: 5, select: { id: true, body: true, createdAt: true, viewCount: true } })
      : Promise.resolve([]),
  ]);

  const topped = topupGroups.length;
  const sent = senderGroups.length;
  const replied = repliedGroups.length;

  // Kohort harian: berapa pendaftar hari itu yang sudah top up / kirim Support
  const ids = cohort.map((u) => u.id);
  const [cTop, cSent] = ids.length
    ? await Promise.all([
        db.ledger.groupBy({ by: ["userId"], where: { type: "TOPUP", userId: { in: ids } } }),
        db.support.groupBy({ by: ["senderId"], where: { senderId: { in: ids } } }),
      ])
    : [[], []];
  const topSet = new Set(cTop.map((g) => g.userId));
  const sentSet = new Set(cSent.map((g) => g.senderId));
  const rows = new Map<string, { signup: number; top: number; sent: number }>();
  for (let i = 0; i < COHORT_DAYS; i++) rows.set(dayKey(new Date(Date.now() - i * 86400000)), { signup: 0, top: 0, sent: 0 });
  for (const u of cohort) {
    const r = rows.get(dayKey(u.createdAt));
    if (!r) continue;
    r.signup++;
    if (topSet.has(u.id)) r.top++;
    if (sentSet.has(u.id)) r.sent++;
  }

  return (
    <>
      <PageHeader title="Growth" desc="Pantau pertumbuhan awal, dorong pengguna yang mandek, dan siarkan pengumuman dari akun resmi." />
      <Flash ok={searchParams.ok} err={searchParams.err} />

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Stat label="Pengguna terdaftar" value={totalUsers.toLocaleString("id-ID")} />
        <Stat label="Pernah top up" value={`${topped}`} sub={`${pct(topped, totalUsers)} dari pendaftar`} tone="primary" />
        <Stat label="Pernah kirim Support" value={`${sent}`} sub={`${pct(sent, topped)} dari yang top up`} />
        <Stat label="Pernah dapat balasan" value={`${replied}`} sub={`${pct(replied, sent)} dari yang kirim`} tone="gold" />
      </div>

      <div className="mt-6 grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Akun resmi @superpowerchat</CardTitle>
            <CardDescription>
              {official ? (
                <>Centang biru {official.isVerified ? "aktif" : "belum aktif"}. Akun ini tidak punya password, jadi hanya bisa memposting lewat panel ini.</>
              ) : (
                "Akun belum dibuat."
              )}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form action={postOfficialAction} className="grid gap-3">
              <textarea name="body" required minLength={5} maxLength={500} rows={4} className={inputCls + " h-auto py-2"} placeholder="Tulis pengumuman, tips, atau pembaruan produk (maks. 500 karakter)" />
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs text-ink-muted">Posting biasa di profil dan pengikut. Tidak mengeluarkan uang dan tidak masuk Global.</span>
                <Button type="submit" disabled={!official}>Posting</Button>
              </div>
            </form>
            {recentPosts.length > 0 && (
              <ul className="mt-4 space-y-2 border-t border-border pt-3 text-sm">
                {recentPosts.map((p) => (
                  <li key={p.id} className="flex justify-between gap-3">
                    <span className="line-clamp-2 text-ink-muted">{p.body}</span>
                    <span className="shrink-0 text-xs text-ink-subtle">{formatTanggalWaktu(p.createdAt)} · {p.viewCount} lihat</span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Panduan peluncuran awal</CardTitle>
            <CardDescription>Taktik yang bisa dijalankan dari data di halaman ini.</CardDescription>
          </CardHeader>
          <CardContent>
            <ol className="list-decimal space-y-2 pl-5 text-sm text-ink-muted">
              <li><b className="text-ink">Undang creator asli dulu.</b> Ajak 20–50 kreator nyata lewat DM langsung. Tanpa creator yang membalas, tidak ada yang mau membayar.</li>
              <li><b className="text-ink">Jaga janji 24 jam.</b> Pantau daftar “hampir kedaluwarsa” di bawah dan ingatkan creatornya sebelum refund terjadi.</li>
              <li><b className="text-ink">Dorong top up pertama.</b> Hubungi pendaftar yang belum top up (daftar di bawah), pakai akun resmi untuk sapaan umum.</li>
              <li><b className="text-ink">Umumkan lewat @superpowerchat.</b> Fitur baru, creator pilihan minggu ini, dan cerita balasan yang berkesan.</li>
              <li><b className="text-ink">Ukur kohort harian.</b> Lihat tabel kohort: berapa persen pendaftar hari itu yang top up dan kirim Support.</li>
            </ol>
          </CardContent>
        </Card>
      </div>

      <h2 className="mb-2 mt-8 text-lg font-bold">Kohort pendaftar {COHORT_DAYS} hari</h2>
      <Table head={["Tanggal daftar (WIB)", "Daftar", "Sudah top up", "Sudah kirim Support"]}>
        {[...rows.entries()].map(([d, r]) => (
          <tr key={d}>
            <td className="px-4 py-2.5">{formatTanggal(d)}</td>
            <td className="px-4 py-2.5 tabular-nums">{r.signup}</td>
            <td className="px-4 py-2.5 tabular-nums">{r.top} <span className="text-ink-subtle">({pct(r.top, r.signup)})</span></td>
            <td className="px-4 py-2.5 tabular-nums">{r.sent} <span className="text-ink-subtle">({pct(r.sent, r.signup)})</span></td>
          </tr>
        ))}
      </Table>

      <div className="mt-8 grid gap-4 xl:grid-cols-2">
        <div>
          <h2 className="mb-2 text-lg font-bold">Hampir kedaluwarsa (&lt; 6 jam)</h2>
          <Table head={["Creator", "Dari", "Nominal", "Batas"]}>
            {soon.length === 0 && <tr><td colSpan={4} className="px-4 py-6 text-center text-ink-muted">Tidak ada. Semua Support aman.</td></tr>}
            {soon.map((s) => (
              <tr key={s.id}>
                <td className="px-4 py-2.5"><Link href={`/admin/akun/${s.receiver.id}`} className="font-semibold text-primary-ink hover:underline">@{s.receiver.username}</Link></td>
                <td className="px-4 py-2.5">@{s.sender.username}</td>
                <td className="px-4 py-2.5 tabular-nums">{formatRupiah(s.amount)}</td>
                <td className="whitespace-nowrap px-4 py-2.5"><Badge tone={s.expiresAt.getTime() < Date.now() ? "red" : "gold"}>{formatTanggalWaktu(s.expiresAt)}</Badge></td>
              </tr>
            ))}
          </Table>
        </div>
        <div>
          <h2 className="mb-2 text-lg font-bold">Daftar tapi belum top up</h2>
          <Table head={["Akun", "Daftar", ""]}>
            {idle.length === 0 && <tr><td colSpan={3} className="px-4 py-6 text-center text-ink-muted">Semua pendaftar lama sudah top up.</td></tr>}
            {idle.map((u) => (
              <tr key={u.id}>
                <td className="px-4 py-2.5"><p className="font-semibold">@{u.username}</p><p className="text-xs text-ink-muted">{u.email}</p></td>
                <td className="whitespace-nowrap px-4 py-2.5 text-ink-muted">{formatTanggal(u.createdAt)}</td>
                <td className="px-4 py-2.5"><Link href={`/admin/akun/${u.id}`} className="font-semibold text-primary-ink hover:underline">Lihat →</Link></td>
              </tr>
            ))}
          </Table>
        </div>
      </div>
    </>
  );
}
