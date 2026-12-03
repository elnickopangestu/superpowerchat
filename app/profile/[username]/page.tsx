import Link from "next/link";
import { notFound } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { Avatar } from "@/components/Avatar";
import { Badge } from "@/components/ui/form";
import { SupportForm } from "@/components/SupportForm";
import {
  formatRupiah,
  formatTanggal,
  formatTanggalWaktu,
  rupiahSingkat,
  KATEGORI_LABEL,
} from "@/lib/utils";

export const dynamic = "force-dynamic";

const KATEGORI_EMOJI: Record<string, string> = {
  GAMING: "🎮",
  MASAK: "🍳",
  EDUKASI: "📚",
  MUSIK: "🎵",
  BISNIS: "💼",
  LAINNYA: "✨",
};

// Komponen kartu profil -------------------------------------------------------

/** Kartu statistik kecil. */
function Stat({
  nilai,
  label,
  icon,
  title,
}: {
  nilai: string | number;
  label: string;
  icon: string;
  title?: string;
}) {
  return (
    <div className="card p-4 text-center" title={title}>
      <div className="text-xl">{icon}</div>
      <div className="mt-1 text-lg font-extrabold leading-tight sm:text-xl">{nilai}</div>
      <div className="text-xs font-medium text-slate-400">{label}</div>
    </div>
  );
}

/** Kartu info mini (ikon + teks). */
function InfoCard({ icon, title, text, gold }: { icon: string; title: string; text: string; gold?: boolean }) {
  return (
    <div className={"card flex items-center gap-3 p-4 " + (gold ? "border-amber-300 bg-amber-50" : "")}>
      <span
        className={
          "flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-lg " +
          (gold ? "bg-amber-100" : "bg-primary-soft")
        }
      >
        {icon}
      </span>
      <div className="min-w-0 leading-tight">
        <div className="truncate text-sm font-bold text-slate-900">{title}</div>
        <div className="truncate text-xs text-slate-500">{text}</div>
      </div>
    </div>
  );
}

/** Tab pill (POST / CHAT), server-side lewat searchParams. */
function TabLink({
  href,
  active,
  icon,
  label,
}: {
  href: string;
  active: boolean;
  icon: string;
  label: string;
}) {
  return (
    <Link
      href={href}
      className={
        "flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2.5 text-sm font-bold transition-colors " +
        (active ? "bg-primary text-white shadow-sm" : "text-slate-500 hover:bg-slate-100")
      }
    >
      <span>{icon}</span>
      {label}
    </Link>
  );
}

// Halaman profil card-by-card ----------------------------------------------

export default async function ProfilePage({
  params,
  searchParams,
}: {
  params: { username: string };
  searchParams: { tab?: string };
}) {
  const user = await db.user.findUnique({ where: { username: params.username } });
  if (!user || user.role === "ADMIN") notFound();

  const session = await getServerSession(authOptions);
  const myBalance = session
    ? (await db.user.findUnique({ where: { id: session.user.id } }))?.kreditTersedia ?? null
    : null;
  const isSelf = session?.user?.id === user.id;

  const [replied, repliedCount, receivedCount] = await Promise.all([
    db.support.findMany({
      where: { receiverId: user.id, status: "REPLIED" },
      orderBy: { repliedAt: "desc" },
      take: 12,
      include: { sender: { select: { username: true, name: true } } },
    }),
    db.support.count({ where: { receiverId: user.id, status: "REPLIED" } }),
    db.support.count({ where: { receiverId: user.id } }),
  ]);

  const tab = searchParams.tab === "chat" ? "chat" : "post";
  const base = `/profile/${user.username}`;
  const accent = user.supportPageColor || "#1E90FF";

  return (
    <div className="mx-auto max-w-4xl px-4 pb-16 sm:px-6">
      {/* Kartu profil utama */}
      <header className="card mt-6 overflow-hidden">
        <div
          className="h-28 sm:h-36"
          style={{ background: `linear-gradient(120deg, ${accent} 0%, #0b3d91 120%)` }}
          aria-hidden
        />
        <div className="px-5 pb-6 sm:px-8">
          <div className="-mt-12 flex flex-col items-center gap-4 sm:-mt-14 sm:flex-row sm:items-end sm:justify-between">
            <div className="rounded-full bg-white p-1.5 shadow-md">
              <Avatar name={user.name} username={user.username} size={96} />
            </div>
            {/* Tombol aksi */}
            <div className="flex flex-wrap justify-center gap-2">
              {isSelf ? (
                <>
                  <Link
                    href="/settings"
                    className="rounded-xl bg-primary px-4 py-2 text-sm font-bold text-white hover:bg-primary-dark"
                  >
                    Edit Profil
                  </Link>
                  <Link
                    href="/settings/price"
                    className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50"
                  >
                    Atur Harga
                  </Link>
                </>
              ) : (
                <Link
                  href={`${base}?tab=chat`}
                  className="rounded-xl bg-primary px-4 py-2 text-sm font-bold text-white hover:bg-primary-dark"
                >
                  💬 Kirim Chat · {formatRupiah(user.chatPrice)}
                </Link>
              )}
              <Link
                href={`/support/${user.username}`}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50"
              >
                Support Page →
              </Link>
            </div>
          </div>

          <div className="mt-4 text-center sm:text-left">
            <h1 className="flex flex-wrap items-center justify-center gap-2 text-2xl font-extrabold sm:justify-start">
              {user.name}
              {user.isVerified && (
                <span
                  className="flex h-5 w-5 items-center justify-center rounded-full bg-blue-500 text-xs font-bold text-white"
                  title="Terverifikasi"
                >
                  ✓
                </span>
              )}
              {user.isPro && <Badge tone="gold">★ PRO</Badge>}
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-500">
                {KATEGORI_EMOJI[user.category] ?? "✨"} {KATEGORI_LABEL[user.category] ?? "Lainnya"}
              </span>
            </h1>
            <p className="text-sm font-medium text-slate-500">@{user.username}</p>
            {user.bio && <p className="mt-3 text-sm leading-relaxed text-slate-700 sm:max-w-xl">{user.bio}</p>}
          </div>
        </div>
      </header>

      {/* Kartu statistik */}
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat icon="✅" nilai={repliedCount} label="Dibalas" title="Jumlah support yang sudah dibalas" />
        <Stat icon="💌" nilai={receivedCount} label="Support Masuk" title="Total support masuk" />
        <Stat icon="💰" nilai={rupiahSingkat(user.totalEarned)} label="Pendapatan" title="Total pendapatan creator" />
        <Stat icon="⭐" nilai={`${user.rating.toFixed(1)} (${user.ratingCount})`} label="Rating" title="Rating creator" />
      </div>

      {/* Kartu info */}
      <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <InfoCard icon="📈" title={`${user.responseRate}%`} text="Response Rate" />
        <InfoCard icon="⚡" title={`±${user.avgResponseMinutes} mnt`} text="Rata-rata balas" />
        <InfoCard icon="🛡" title="Refund 100%" text="Jika tidak dibalas" />
        <InfoCard icon="📅" title={formatTanggal(user.createdAt)} text="Bergabung" gold={user.isPro} />
      </div>

      {/* Tab */}
      <nav className="card mt-6 flex gap-1 p-1.5">
        <TabLink href={base} active={tab === "post"} icon="▦" label="Post" />
        <TabLink href={`${base}?tab=chat`} active={tab === "chat"} icon="💬" label="Chat" />
      </nav>

      {tab === "post" ? (
        <section className="mt-4">
          {replied.length === 0 ? (
            <div className="card py-16 text-center">
              <div className="text-5xl">📷</div>
              <p className="mt-3 text-lg font-bold">Belum ada postingan</p>
              <p className="text-sm text-slate-400">
                Support yang sudah dibalas akan tampil di sini sebagai feed.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 sm:grid-cols-3">
              {replied.map((s) => (
                <article key={s.id} className="card card-hover overflow-hidden">
                  {/* Banner gradient dengan nominal */}
                  <div
                    className="relative aspect-[16/9]"
                    style={{ background: `linear-gradient(135deg, ${accent} 0%, #0b3d91 130%)` }}
                  >
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-white">
                      <span className="text-2xl font-extrabold">{formatRupiah(s.amount)}</span>
                      <span className="mt-1 text-[11px] font-semibold uppercase tracking-wider opacity-90">
                        ✓ Sudah Dibalas
                      </span>
                    </div>
                  </div>
                  {/* Isi kartu */}
                  <div className="p-4">
                    <p className="text-xs font-bold">@{s.sender.username}</p>
                    <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">{s.message}</p>
                    <p className="mt-1 line-clamp-2 text-xs text-emerald-700">💬 {s.replyMessage}</p>
                    <p className="mt-1 text-[10px] text-slate-400">
                      {formatTanggalWaktu(s.repliedAt ?? s.createdAt)}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          )}
          {repliedCount > replied.length && (
            <p className="py-4 text-center text-xs text-slate-400">
              Menampilkan {replied.length} dari {repliedCount} postingan.
            </p>
          )}
        </section>
      ) : (
        <section id="chat" className="card mt-4 p-5 sm:p-6">
          <h2 className="mb-1 text-lg font-bold">Kirim Personal Chat ke @{user.username}</h2>
          <p className="mb-4 text-sm text-slate-500">
            Dibalas dalam 24 jam atau uang kembali 100%.
          </p>
          <SupportForm
            receiverUsername={user.username}
            type="PERSONAL_CHAT"
            price={user.chatPrice}
            myBalance={myBalance}
            isLoggedIn={!!session}
            isSelf={isSelf}
          />
        </section>
      )}
    </div>
  );
}
