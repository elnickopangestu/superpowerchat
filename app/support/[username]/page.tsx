import { notFound } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { Avatar } from "@/components/Avatar";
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
    include: { sender: { select: { username: true, name: true } } },
  });

  const color = user.supportPageColor || "#1E90FF";

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      {/* Banner */}
      <div className="overflow-hidden rounded-2xl shadow-md">
        {user.isPro && user.supportPageBanner ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={user.supportPageBanner} alt="Banner Support Page" className="h-44 w-full object-cover sm:h-56" />
        ) : (
          <div
            className="flex h-44 items-end p-6 sm:h-56"
            style={{
              background: user.isPro
                ? `linear-gradient(135deg, ${color} 0%, #1E90FFcc 60%, #0b3d91 100%)`
                : "linear-gradient(135deg, #1E90FF 0%, #0b3d91 100%)",
            }}
          >
            <div className="text-white">
              <div className="text-xs font-bold uppercase tracking-widest opacity-80">
                Support Page{user.isPro ? " · PRO" : ""}
              </div>
              <div className="text-2xl font-extrabold sm:text-3xl">Support @{user.username}</div>
            </div>
          </div>
        )}
      </div>

      {/* Kartu creator */}
      <div className="mt-[-2rem] px-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center gap-3">
            <Avatar name={user.name} username={user.username} size={56} className="ring-4 ring-white" />
            <div className="min-w-0 flex-1">
              <h1 className="flex flex-wrap items-center gap-2 text-xl font-extrabold">
                {user.name}
                {user.isVerified && (
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-blue-500 text-xs font-bold text-white" title="Terverifikasi">✓</span>
                )}
                {user.isPro && <Badge tone="gold">★ PRO</Badge>}
              </h1>
              <p className="text-sm text-slate-500">@{user.username}</p>
            </div>
            <div className="text-right">
              <div className="text-xs text-slate-400">Mulai dari</div>
              <div className="text-xl font-extrabold text-primary-dark">{formatRupiah(user.supportPagePrice)}</div>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-600">
            <span>★ {user.rating.toFixed(1)} ({user.ratingCount})</span>
            <span>Response Rate {user.responseRate}%</span>
            <span>Rata-rata balas {user.avgResponseMinutes} menit</span>
          </div>
          {user.bio && <p className="mt-3 text-sm text-slate-600">{user.bio}</p>}
          <p className="mt-3 text-xs text-slate-400">
            Pasang link ini di bio Instagram kamu:{" "}
            <span className="font-mono text-slate-500">/support/{user.username}</span>
          </p>
        </div>
      </div>

      {/* Form Support Page */}
      <div className="mt-6">
        <h2 className="mb-3 text-lg font-bold">Kirim Support (nominal bebas, minimal Rp 1.000)</h2>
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
            <p className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-400">
              Belum ada Support yang dibalas. Jadi yang pertama!
            </p>
          )}
          {replied.map((s) => (
            <div key={s.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Avatar name={s.sender.name} username={s.sender.username} size={26} />
                  <span className="text-xs font-semibold text-slate-600">@{s.sender.username}</span>
                </div>
                <span className="text-sm font-bold text-primary-dark">{formatRupiah(s.amount)}</span>
              </div>
              <p className="mt-2 text-sm text-slate-700">{s.message}</p>
              <p className="mt-2 rounded-xl bg-emerald-50 p-2 text-sm text-emerald-800">
                <span className="font-semibold">Balasan:</span> {s.replyMessage}
              </p>
              <div className="mt-2 text-xs text-slate-400">{formatTanggalWaktu(s.createdAt)}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
