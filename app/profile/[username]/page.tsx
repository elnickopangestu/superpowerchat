import Link from "next/link";
import { notFound } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { Avatar } from "@/components/Avatar";
import { Badge } from "@/components/ui/form";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { buttonClasses } from "@/components/ui/button";
import { Clock, ShieldCheck, CalendarDays, TrendingUp, MessageSquare, LayoutGrid, Star, Zap } from "lucide-react";
import { getT } from "@/lib/i18n/server";
import { SupportForm } from "@/components/SupportForm";
import {
  formatRupiah,
  formatTanggal,
  formatTanggalWaktu,
  rupiahSingkat,
  KATEGORI_LABEL,
} from "@/lib/utils";

export const dynamic = "force-dynamic";

/** Statistik kolom di kartu profil. */
function Stat({ nilai, label, title }: { nilai: string | number; label: string; title?: string }) {
  return (
    <div className="text-center" title={title}>
      <dd className="font-mono text-base font-bold leading-tight">{nilai}</dd>
      <dt className="text-xs font-semibold text-ink-muted">{label}</dt>
    </div>
  );
}

/** Kartu info mini (ikon + teks). */
function InfoCard({ icon: Icon, title, text }: { icon: typeof Clock; title: string; text: string }) {
  return (
    <div className="card flex items-center gap-3 p-4">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm bg-surface-sunken text-ink-muted">
        <Icon size={20} />
      </span>
      <div className="min-w-0 leading-tight">
        <div className="text-sm font-bold text-ink">{title}</div>
        <div className="text-xs text-ink-muted">{text}</div>
      </div>
    </div>
  );
}

/** Tab pill, server-side lewat searchParams. */
function TabLink({ href, active, icon: Icon, label }: { href: string; active: boolean; icon: typeof Clock; label: string }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={
        "flex h-11 flex-1 items-center justify-center gap-2 rounded-full text-sm font-bold transition-colors " +
        (active ? "bg-primary text-on-primary" : "text-ink-muted hover:bg-surface-sunken hover:text-ink")
      }
    >
      <Icon size={16} />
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
  const t = getT();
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

  return (
    <div className="mx-auto max-w-content px-4 py-6 md:px-6">
      <div className="grid gap-6 lg:grid-cols-[360px_1fr] lg:items-start">
        {/* Kartu profil (desain sistem: pita kobalt, avatar bercincin koral, tiga statistik, dua tombol) */}
        <aside className="card overflow-hidden lg:sticky lg:top-24">
          <div className="stage h-24" aria-hidden />
          <div className="px-5 pb-6 text-center">
            <div className="relative z-10 -mt-12 inline-flex rounded-full bg-surface p-1.5">
              <Avatar name={user.name} username={user.username} size={88} live />
            </div>
            <h1 className="mt-3 flex flex-wrap items-center justify-center gap-2 text-[22px] font-bold leading-7 tracking-[-0.01em]">
              {user.name}
              {user.isVerified && <VerifiedBadge size={20} />}
            </h1>
            <p className="text-sm font-medium text-ink-muted">@{user.username}</p>
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              <Badge tone="slate">{(KATEGORI_LABEL[user.category] ?? "Lainnya")}</Badge>
              {user.isPro && <Badge tone="gold">PRO</Badge>}
            </div>
            {user.bio && <p className="mt-4 text-sm leading-5 text-ink">{user.bio}</p>}

            <dl className="mt-5 grid grid-cols-3 gap-2 border-t border-border pt-4">
              <Stat nilai={repliedCount} label={t("profile.replied")} title={t("profile.replied")} />
              <Stat nilai={receivedCount} label={t("profile.support")} title={t("profile.support")} />
              <Stat nilai={rupiahSingkat(user.totalEarned)} label={t("profile.earned")} title={t("profile.earned")} />
            </dl>

            <div className="mt-5 grid gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              {isSelf ? (
                <>
                  <Link href="/settings/price" className={buttonClasses("outline", "md") + " w-full"}>
                    {t("profile.setPrice")}
                  </Link>
                  <Link href={`/support/${user.username}`} className={buttonClasses("default", "md") + " w-full"}>
                    <Zap size={16} /> {t("profile.supportPage")}
                  </Link>
                </>
              ) : (
                <>
                  <Link href={`/support/${user.username}`} className={buttonClasses("outline", "md") + " w-full"}>
                    {t("profile.supportPage")}
                  </Link>
                  <Link href={`${base}?tab=chat`} className={buttonClasses("default", "md") + " w-full"}>
                    <MessageSquare size={16} /> {t("profile.sendChat")}
                  </Link>
                </>
              )}
            </div>
            {!isSelf && (
              <p className="mt-3 font-mono text-xs font-semibold text-ink-muted">
                {t("profile.chatFrom")} {formatRupiah(user.chatPrice)}
              </p>
            )}
          </div>
        </aside>

        <div className="min-w-0 space-y-4">
          {/* Kartu info */}
          <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2">
            <InfoCard icon={Star} title={`${user.rating.toFixed(1)} (${user.ratingCount})`} text={t("profile.rating")} />
            <InfoCard icon={TrendingUp} title={`${user.responseRate}%`} text={t("profile.rr")} />
            <InfoCard icon={Clock} title={`±${user.avgResponseMinutes} ${t("profile.min")}`} text={t("profile.avg")} />
            <InfoCard icon={CalendarDays} title={formatTanggal(user.createdAt)} text={t("profile.joined")} />
          </div>
          <div className="card flex items-center gap-3 p-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm bg-success-soft text-success">
              <ShieldCheck size={20} />
            </span>
            <div className="text-sm">
              <div className="font-bold text-ink">{t("profile.refund")}</div>
              <div className="text-ink-muted">{t("profile.refundDesc")}</div>
            </div>
          </div>

          {/* Tab */}
          <nav className="card flex gap-1 p-1.5" aria-label={t("profile.view")}>
            <TabLink href={base} active={tab === "post"} icon={LayoutGrid} label={t("profile.tabReplied")} />
            <TabLink href={`${base}?tab=chat`} active={tab === "chat"} icon={MessageSquare} label={t("profile.tabChat")} />
          </nav>

          {tab === "post" ? (
            <section aria-label={t("profile.repliedAria")}>
              {replied.length === 0 ? (
                <div className="card p-12 text-center">
                  <p className="text-lg font-bold">{t("profile.none")}</p>
                  <p className="mt-1 text-sm text-ink-muted">
                    {t("profile.noneDesc")}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {replied.map((s) => (
                    <article key={s.id} className="card p-4">
                      <div className="flex items-center gap-3">
                        <Avatar name={s.sender.name} username={s.sender.username} size={36} />
                        <div className="min-w-0 flex-1 leading-tight">
                          <div className="truncate text-sm font-bold">{s.sender.name}</div>
                          <div className="text-xs text-ink-muted">{formatTanggalWaktu(s.repliedAt ?? s.createdAt)}</div>
                        </div>
                        <span className="font-mono text-[15px] font-semibold">{formatRupiah(s.amount)}</span>
                      </div>
                      <p className="mt-3 line-clamp-3 text-sm text-ink">{s.message}</p>
                      <div className="mt-3 rounded-md bg-surface-sunken p-3">
                        <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-success">
                          {t("profile.replyBy")} @{user.username}
                        </div>
                        <p className="mt-1 line-clamp-3 text-sm text-ink">{s.replyMessage}</p>
                      </div>
                    </article>
                  ))}
                </div>
              )}
              {repliedCount > replied.length && (
                <p className="py-4 text-center text-xs text-ink-muted">
                  {t("profile.showing", { n: replied.length, total: repliedCount })}
                </p>
              )}
            </section>
          ) : (
            <section id="chat" className="card p-5 md:p-6">
              <h2 className="text-lg font-bold">{t("profile.chatTitle", { u: user.username })}</h2>
              <p className="mb-4 mt-1 text-sm text-ink-muted">{t("profile.chatDesc")}</p>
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
      </div>
    </div>
  );
}
