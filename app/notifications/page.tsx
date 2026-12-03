import { CircleDollarSign } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { Avatar } from "@/components/Avatar";
import { Tabs, PageTitle } from "@/components/social/Tabs";
import { timeAgo } from "@/components/social/StatusCard";
import { MarkRead } from "./mark-read";
import { getT } from "@/lib/i18n/server";
import { formatRupiah, cn } from "@/lib/utils";
import type { Key } from "@/lib/i18n/dict";

export const dynamic = "force-dynamic";

const TEXT: Record<string, Key> = {
  FOLLOW: "n.follow.text",
  CLAIM: "n.claim.text",
  MENTION: "n.mention.text",
  MESSAGE: "n.message.text",
  DONATION: "n.support.text",
};

export default async function NotificationsPage({ searchParams }: { searchParams: { tab?: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect("/login");
  const me = session.user.id;
  const t = getT();
  const tab = ["earn", "follow", "mention"].includes(searchParams.tab ?? "") ? (searchParams.tab as string) : "all";
  const where: any = { userId: me };
  if (tab === "earn") where.amount = { gt: 0 };
  if (tab === "follow") where.type = "FOLLOW";
  if (tab === "mention") where.type = "MENTION";
  const items = await db.notification.findMany({ where, orderBy: { createdAt: "desc" }, take: 100 });
  const actorIds = [...new Set(items.map((i) => i.actorId).filter(Boolean) as string[])];
  const actors = await db.user.findMany({ where: { id: { in: actorIds } }, select: { id: true, username: true, name: true, avatarUrl: true } });
  const am = new Map(actors.map((a) => [a.id, a]));

  return (
    <div className="mx-auto max-w-[640px]">
      <PageTitle>{t("t.notif")}</PageTitle>
      <div className="mt-2" />
      <Tabs
        items={[
          { href: "/notifications", label: t("n.all"), active: tab === "all" },
          { href: "/notifications?tab=earn", label: <CircleDollarSign size={20} aria-hidden />, ariaLabel: t("n.earn"), active: tab === "earn" },
          { href: "/notifications?tab=follow", label: t("n.follow"), active: tab === "follow" },
          { href: "/notifications?tab=mention", label: t("n.mention"), active: tab === "mention" },
        ]}
      />
      {items.length === 0 ? (
        <p className="px-6 py-16 text-center text-sm text-ink-muted">{t("n.none")}</p>
      ) : (
        items.map((n) => {
          const a = n.actorId ? am.get(n.actorId) : null;
          const label = TEXT[n.type] ? t(TEXT[n.type]) : n.text;
          const target = n.statusId && ["LIKE", "COMMENT", "REPOST"].includes(n.type) ? `/status/${n.statusId}` : n.type === "FOLLOW" && a ? `/profile/${a.username}` : n.type === "MESSAGE" ? "/messages?tab=vip" : n.type === "DONATION" && a ? `/profile/${a.username}` : "/";
          return (
            <Link key={n.id} href={target} className={cn("flex gap-3 border-b border-border px-4 py-3 md:px-6", !n.readAt && "bg-primary-soft")}>
              <Avatar name={a?.name ?? "S"} username={a?.username ?? "platform"} src={a?.avatarUrl} size={40} />
              <div className="min-w-0 flex-1">
                <p className="text-sm md:text-[15px] text-ink">
                  <b>{a?.username ?? "Superpowerchat"}</b> {label} <span className="text-ink-subtle">{timeAgo(n.createdAt)}</span>
                </p>
                {n.text && TEXT[n.type] && n.type !== "FOLLOW" && <p className="mt-0.5 truncate text-sm text-ink-muted">{n.text}</p>}
              </div>
              {n.amount > 0 && <span className="text-sm font-bold text-success">{formatRupiah(n.amount)}</span>}
            </Link>
          );
        })
      )}
      <MarkRead />
    </div>
  );
}
