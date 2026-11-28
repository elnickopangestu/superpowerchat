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

// Komponen kecil ala Instagram ----------------------------------------------

/** Statistik kolom di samping avatar (Post / Support / Pendapatan). */
function Stat({
  nilai,
  label,
  title,
}: {
  nilai: string | number;
  label: string;
  title?: string;
}) {
  return (
    <div className="text-center sm:text-left" title={title}>
      <div className="text-lg font-extrabold leading-tight sm:text-xl">{nilai}</div>
      <div className="text-xs text-slate-400">{label}</div>
    </div>
  );
}

/** Lingkaran highlight di bawah bio. */
function Highlight({ emoji, label, gold }: { emoji: string; label: string; gold?: boolean }) {
  return (
    <div className="flex shrink-0 flex-col items-center gap-1">
      <div
        className={
          "flex h-16 w-16 items-center justify-center rounded-full text-2xl " +
          (gold ? "bg-amber-50 ring-2 ring-amber-400" : "bg-slate-100 ring-1 ring-slate-200")
        }
      >
        {emoji}
      </div>
      <span className="max-w-[76px] truncate text-[11px] font-medium text-slate-600">{label}</span>
    </div>
  );
}

/** Tab bar ala IG (POST / CHAT), server-side lewat searchParams. */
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
        "flex flex-1 items-center justify-center gap-1.5 border-t-2 py-3 text-[11px] font-bold uppercase tracking-widest " +
        (active
          ? "-mt-px border-slate-900 text-slate-900"
          : "border-transparent text-slate-400 hover:text-slate-600")
      }
    >
      <span className="text-sm">{icon}</span>
      {label}
    </Link>
  );
}

// Halaman profil ala Instagram ----------------------------------------------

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
      {/* Header profil ala Instagram */}
      <header className="pt-6">
        <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-start sm:gap-10">
          {/* Avatar + ring cerita ala IG */}
          <div
            className="shrink-0 rounded-full p-[3px]"
            style={{ background: "linear-gradient(45deg, #f9ce34, #ee2a7b, #6228d7)" }}
          >
            <div className="rounded-full bg-white p-[2px]">
              <Avatar name={user.name} username={user.username} size={84} />
            </div>
          </div>

          {/* Statistik */}
          <div className="grid w-full grid-cols-3 sm:flex-1">
            <Stat nilai={repliedCount} label="Post" title="Jumlah support yang sudah dibalas" />
            <Stat nilai={receivedCount} label="Support" title="Total support masuk" />
            <Stat nilai={rupiahSingkat(user.totalEarned)} label="Pendapatan" title="Total pendapatan creator" />
          </div>
        </div>

        {/* Nama, bio, meta */}
        <div className="mt-4 text-center sm:mt-5 sm:text-left">
          <h1 className="flex flex-wrap items-center justify-center gap-2 text-xl font-bold sm:justify-start">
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
            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-500">
              {KATEGORI_EMOJI[user.category] ?? "✨"} {KATEGORI_LABEL[user.category] ?? "Lainnya"}
            </span>
          </h1>
          <p className="text-sm font-medium text-slate-500">@{user.username}</p>
          {user.bio && <p className="mt-2 text-sm text-slate-700 sm:max-w-xl">{user.bio}</p>}
          <div className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1 text-sm text-slate-500 sm:justify-start">
            <span title="Rating creator">★ {user.rating.toFixed(1)} ({user.ratingCount})</span>
            <span title="Response Rate">RR {user.responseRate}%</span>
            <span title="Rata-rata waktu balas">Balas ±{user.avgResponseMinutes} mnt</span>
            <span>Gabung {formatTanggal(user.createdAt)}</span>
          </div>
        </div>

        {/* Tombol aksi ala IG */}
        <div className="mt-4 flex flex-wrap justify-center gap-2 sm:justify-start">
          {isSelf ? (
            <>
              <Link
                href="/settings"
                className="rounded-lg bg-primary px-4 py-2 text-sm font-bold text-white hover:opacity-90"
              >
                Edit Profil
              </Link>
              <Link
                href="/settings/price"
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50"
              >
                Atur Harga
              </Link>
            </>
          ) : (
            <Link
              href={`${base}?tab=chat`}
              className="rounded-lg bg-primary px-4 py-2 text-sm font-bold text-white hover:opacity-90"
            >
              💬 Kirim Chat · {formatRupiah(user.chatPrice)}
            </Link>
          )}
          <Link
            href={`/support/${user.username}`}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50"
          >
            Support Page →
          </Link>
        </div>

        {/* Highlight ala IG */}
        <div className="mt-6 flex justify-center gap-5 overflow-x-auto pb-1 sm:justify-start">
          <Highlight emoji={KATEGORI_EMOJI[user.category] ?? "✨"} label={KATEGORI_LABEL[user.category] ?? "Lainnya"} />
          <Highlight emoji="⚡" label={`±${user.avgResponseMinutes} mnt`} />
          <Highlight emoji="🛡" label="Refund 100%" />
          {user.isPro && <Highlight emoji="★" label="PRO" gold />}
        </div>
      </header>

      {/* Tab bar ala IG */}
      <nav className="mt-6 flex border-t border-slate-200">
        <TabLink href={base} active={tab === "post"} icon="▦" label="Post" />
        <TabLink href={`${base}?tab=chat`} active={tab === "chat"} icon="💬" label="Chat" />
      </nav>

      {tab === "post" ? (
        <section>
          {replied.length === 0 ? (
            <div className="py-16 text-center">
              <div className="text-5xl">📷</div>
              <p className="mt-3 text-lg font-bold">Belum ada postingan</p>
              <p className="text-sm text-slate-400">
                Support yang sudah dibalas akan tampil di sini sebagai feed.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-[3px] pt-[3px] sm:grid-cols-3">
              {replied.map((s) => (
                <article key={s.id}>
                  {/* "Foto" ala IG: tile gradient dengan nominal */}
                  <div
                    className="relative aspect-square"
                    style={{ background: `linear-gradient(135deg, ${accent} 0%, #0b3d91 130%)` }}
                  >
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-white">
                      <span className="text-2xl font-extrabold">{formatRupiah(s.amount)}</span>
                      <span className="mt-1 text-[11px] font-semibold uppercase tracking-wider opacity-90">
                        ✓ Sudah Dibalas
                      </span>
                    </div>
                  </div>
                  {/* Caption ala IG */}
                  <div className="px-2.5 pb-3 pt-2">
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
        <section id="chat" className="mt-6">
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
