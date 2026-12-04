import { notFound } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { Avatar } from "@/components/Avatar";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { Badge } from "@/components/ui/form";
import { SupportForm } from "@/components/SupportForm";
import { formatRupiah, formatTanggalWaktu } from "@/lib/utils";

export const dynamic = "force-dynamic";

// Support Page (PRD 5.5): versi publik untuk dishare ke bio Instagram.
// Banner + warna custom kalau PRO, kalau tidak pakai template standar biru.
export default async function SupportPageView({
  params,
}: {
  params: { username: string };
}) {
  const user = await db.user.findUnique({ where: { username: params.username } });
  if (!user || user.role === "ADMIN") notFound();

  const session = await getServerSession(authOptions);
  const myBalance = session
    ? (await db.user.findUnique({ where: { id: session.user.id } }))?.kreditTersedia ?? null
    : null;
  const isSelf = session?.user?.id === user.id;

  const replied = await db.support.findMany({
    where: { receiverId: user.id, status: "REPLIED" },
    orderBy: { repliedAt: "desc" },
    take: 10,
    include: { sender: { select: { username: true, name: true, avatarUrl: true } } },
  });


  return (
    <div className="mx-auto max-w-3xl px-4 md:px-6 py-8">
      {/* Banner */}
      <div className="overflow-hidden rounded-lg">
        {user.isPro && user.supportPageBanner ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={user.supportPageBanner} alt="Banner Support Page" className="h-44 w-full object-cover sm:h-56" />
        ) : (
          <div
            className="stage flex h-44 items-end p-6 sm:h-56"
          >
            <div className="relative">
              <div className="text-[11px] font-bold uppercase tracking-[0.08em] opacity-90">
                Support Page{user.isPro ? " · PRO" : ""}
              </div>
              <div className="text-2xl font-extrabold sm:text-3xl">Support @{user.username}</div>
            </div>
          </div>
        )}
      </div>

      {/* Kartu creator */}
      <div className="mt-[-2rem] px-4">
        <div className="card p-5">
          <div className="flex flex-wrap items-center gap-3">
            <Avatar name={user.name} username={user.username} src={user.avatarUrl} size={56} className="ring-4 ring-[var(--surface)]" />
            <div className="min-w-0 flex-1">
              <h1 className="flex flex-wrap items-center gap-2 text-xl font-extrabold">
                {user.name}
                {user.isVerified && (
                  <VerifiedBadge size={20} pro={user.isPro || user.blueForever} />
                )}
                {user.isPro && <Badge tone="gold">PRO</Badge>}
              </h1>
              <p className="text-sm text-ink-muted">@{user.username}</p>
            </div>
            <div className="text-right">
              <div className="text-xs text-ink-muted">Mulai dari</div>
              <div className="text-xl font-extrabold text-primary-ink">{formatRupiah(user.supportPagePrice)}</div>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink-muted">
            <span>Rating {user.rating.toFixed(1)} ({user.ratingCount})</span>
            <span>Response Rate {user.responseRate}%</span>
            <span>Rata-rata balas {user.avgResponseMinutes} menit</span>
          </div>
          {user.bio && <p className="mt-3 text-sm text-ink-muted">{user.bio}</p>}
          <p className="mt-3 text-xs text-ink-muted">
            Pasang link ini di bio Instagram kamu:{" "}
            <span className="font-mono text-ink-muted">/support/{user.username}</span>
          </p>
        </div>
      </div>

      {/* Form Support Page */}
      <div className="mt-6">
        <h2 className="mb-3 text-lg font-bold">Kirim Support (nominal bebas, minimal Rp1.000)</h2>
        <SupportForm
          receiverUsername={user.username}
          type="SUPPORT_PAGE"
          price={user.supportPagePrice}
          myBalance={myBalance}
          isLoggedIn={!!session}
          isSelf={isSelf}
        />
      </div>

      {/* Bukti sosial */}
      <div className="mt-8">
        <h2 className="mb-3 text-lg font-bold">Support Terakhir yang Sudah Dibalas</h2>
        <div className="space-y-3">
          {replied.length === 0 && (
            <p className="card p-6 text-center text-sm text-ink-muted">
              Belum ada Support yang dibalas. Jadi yang pertama!
            </p>
          )}
          {replied.map((s) => (
            <div key={s.id} className="card p-4 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Avatar name={s.sender.name} username={s.sender.username} src={s.sender.avatarUrl} size={26} />
                  <span className="text-xs font-semibold text-ink-muted">@{s.sender.username}</span>
                </div>
                <span className="text-sm font-bold text-primary-ink">{formatRupiah(s.amount)}</span>
              </div>
              <p className="mt-2 text-sm text-ink">{s.message}</p>
              <p className="mt-2 rounded-md bg-success-soft p-2 text-sm text-success">
                <span className="font-semibold">Balasan:</span> {s.replyMessage}
              </p>
              <div className="mt-2 text-xs text-ink-muted">{formatTanggalWaktu(s.createdAt)}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
