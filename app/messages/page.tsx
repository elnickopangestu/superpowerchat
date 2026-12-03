import Link from "next/link";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { Avatar } from "@/components/Avatar";
import { Tabs, SearchBar, PageTitle } from "@/components/social/Tabs";
import { timeAgo } from "@/components/social/StatusCard";
import { lazyExpire } from "@/lib/feed";
import { getT } from "@/lib/i18n/server";
import { formatRupiah } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function MessagesPage({ searchParams }: { searchParams: { tab?: string; q?: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect("/login");
  const me = session.user.id;
  const t = getT();
  await lazyExpire();
  const tab = ["vip", "expired"].includes(searchParams.tab ?? "") ? (searchParams.tab as string) : "request";
  const q = (searchParams.q ?? "").trim().slice(0, 60);
  const state = tab === "vip" ? "VIP" : tab === "expired" ? "EXPIRED" : "REQUEST";

  // Request/Expired: yang masuk ke kita. VIP: dua arah.
  const who = tab === "vip" ? { OR: [{ initiatorId: me }, { recipientId: me }] } : { recipientId: me };
  const nameFilter = q ? { OR: [{ initiator: { username: { contains: q } } }, { recipient: { username: { contains: q } } }, { messages: { some: { body: { contains: q } } } }] } : {};
  const convs = await db.conversation.findMany({
    where: { state, ...who, ...nameFilter },
    orderBy: { lastMessageAt: "desc" },
    take: 50,
    include: {
      initiator: { select: { username: true, name: true, avatarUrl: true } },
      recipient: { select: { username: true, name: true, avatarUrl: true } },
      messages: { orderBy: { createdAt: "desc" }, take: 1 },
    },
  });
  const href = (tb: string) => `/messages?tab=${tb}${q ? `&q=${encodeURIComponent(q)}` : ""}`;

  return (
    <div className="mx-auto max-w-[640px]">
      <PageTitle>{t("t.messages")}</PageTitle>
      <SearchBar placeholder={t("msg.search")} q={q} hidden={{ tab }} />
      <Tabs
        items={[
          { href: href("request"), label: t("m.request"), active: tab === "request" },
          { href: href("vip"), label: t("m.vip"), active: tab === "vip" },
          { href: href("expired"), label: t("m.expired"), active: tab === "expired" },
        ]}
      />
      {convs.length === 0 ? (
        <p className="px-6 py-16 text-center text-sm text-ink-muted">{t("msg.none")}</p>
      ) : (
        convs.map((c) => {
          const other = c.initiatorId === me ? c.recipient : c.initiator;
          const last = c.messages[0];
          return (
            <Link key={c.id} href={`/messages/${c.id}`} className="flex items-center gap-3 border-b border-border px-4 py-3 hover:bg-surface-sunken md:px-6">
              <Avatar name={other.name} username={other.username} src={other.avatarUrl} size={44} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="truncate text-sm md:text-[15px] font-bold text-ink">{other.username}</span>
                  <span className="text-xs text-ink-subtle">{timeAgo(c.lastMessageAt)}</span>
                  {c.state === "REQUEST" && last?.amount ? (
                    <span className="ml-auto text-xs font-bold text-success">{formatRupiah(last.amount)}</span>
                  ) : null}
                </div>
                <p className="truncate text-sm text-ink-muted">{last?.body}</p>
              </div>
            </Link>
          );
        })
      )}
    </div>
  );
}
