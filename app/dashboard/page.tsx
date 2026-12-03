import Link from "next/link";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { WalletCard } from "@/components/WalletCard";
import { ChatCard, type SupportCardData } from "@/components/ChatCard";
import { formatLedgerAmount, cn, ledgerText } from "@/lib/utils";
import { getT } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

const TABS = [
  { key: "masuk", label: "dash.in" as const },
  { key: "terkirim", label: "dash.sent" as const },
  { key: "kredit", label: "dash.credit" as const },
];

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: { tab?: string };
}) {
  const t = getT();
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");

  const me = await db.user.findUnique({ where: { id: session.user.id } });
  if (!me) redirect("/login");

  const tab = TABS.some((x) => x.key === searchParams.tab) ? searchParams.tab! : "masuk";

  const [inboxRaw, sentRaw, ledgers] = await Promise.all([
    db.support.findMany({
      where: { receiverId: me.id, status: "WAITING" },
      orderBy: { createdAt: "desc" },
      include: {
        sender: { select: { username: true, name: true, avatarUrl: true } },
        receiver: { select: { username: true, name: true, avatarUrl: true } },
      },
      take: 100,
    }),
    db.support.findMany({
      where: { senderId: me.id },
      orderBy: { createdAt: "desc" },
      include: {
        sender: { select: { username: true, name: true, avatarUrl: true } },
        receiver: { select: { username: true, name: true, avatarUrl: true } },
      },
      take: 50,
    }),
    db.ledger.findMany({
      where: { userId: me.id },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
  ]);

  const inbox: SupportCardData[] = inboxRaw.map((s) => ({
    id: s.id,
    type: s.type,
    message: s.message,
    amount: s.amount,
    status: s.status,
    createdAt: s.createdAt.toISOString(),
    expiresAt: s.expiresAt.toISOString(),
    replyMessage: s.replyMessage,
    globalSupportId: s.globalSupportId,
    sender: s.sender,
    receiver: s.receiver,
  }));
  const sent: SupportCardData[] = sentRaw.map((s) => ({
    id: s.id,
    type: s.type,
    message: s.message,
    amount: s.amount,
    status: s.status,
    createdAt: s.createdAt.toISOString(),
    expiresAt: s.expiresAt.toISOString(),
    replyMessage: s.replyMessage,
    globalSupportId: s.globalSupportId,
    sender: s.sender,
    receiver: s.receiver,
  }));

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 md:px-6 py-8">
      {/* Wallet Card paling atas */}
      <WalletCard tersedia={me.kreditTersedia} terkunci={me.kreditTerkunci} waitingCount={inbox.length} />

      <div>
        <h1 className="text-[22px] md:text-[28px] font-extrabold leading-7 md:leading-[34px] tracking-[-0.015em]">{t("dash.hello", { name: me.name })}</h1>
        <p className="mt-1 text-sm text-ink-muted">
          @{me.username} ·{" "}
          <Link href={`/support/${me.username}`} className="font-semibold text-primary-ink hover:underline">
            {t("dash.page")}
          </Link>
        </p>
      </div>

      {/* Tab */}
      <div className="flex flex-wrap gap-2">
        {TABS.map((tb) => {
          const count = tb.key === "masuk" ? inbox.length : tb.key === "terkirim" ? sent.length : ledgers.length;
          return (
            <Link
              key={tb.key}
              href={`/dashboard?tab=${tb.key}`}
              className={cn("tab-link", tab === tb.key && "tab-link-active")}
            >
              {t(tb.label)} <span className="opacity-70">({count})</span>
            </Link>
          );
        })}
      </div>

      {tab === "masuk" && (
        <div className="space-y-3">
          {inbox.length === 0 ? (
            <p className="card p-8 text-center text-sm text-ink-muted">
              {t("dash.emptyIn")}
            </p>
          ) : (
            inbox.map((s) => <ChatCard key={s.id} support={s} context="inbox" />)
          )}
        </div>
      )}

      {tab === "terkirim" && (
        <div className="space-y-3">
          {sent.length === 0 ? (
            <p className="card p-8 text-center text-sm text-ink-muted">
              {t("dash.emptySent")}
            </p>
          ) : (
            sent.map((s) => <ChatCard key={s.id} support={s} context="sent" />)
          )}
        </div>
      )}

      {tab === "kredit" && (
        <div className="overflow-hidden card">
          <div className="border-b border-border bg-surface-sunken px-4 md:px-6 py-3 text-xs font-bold uppercase tracking-wide text-ink-muted">
            {t("dash.ledger")}
          </div>
          {ledgers.length === 0 ? (
            <p className="p-8 text-center text-sm text-ink-muted">{t("dash.ledgerEmpty")}</p>
          ) : (
            <ul className="divide-y divide-border">
              {ledgers.map((l) => (
                <li key={l.id} className="flex items-center justify-between gap-3 px-4 md:px-6 py-3">
                  <div className="min-w-0">
                    <div className={cn("text-sm font-semibold", l.amount >= 0 ? "text-success" : "text-danger")}>
                      {formatLedgerAmount(l.amount)}
                    </div>
                    <div className="truncate text-sm text-ink-muted">{ledgerText(l.description)}</div>
                    <div className="text-xs text-ink-muted">
                      {new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(l.createdAt)}
                    </div>
                  </div>
                  <div className="shrink-0 text-right text-xs text-ink-muted">
                    <div>Saldo: {formatLedgerAmount(l.balanceAfter).replace("+ ", "")}</div>
                    <div className="uppercase">{l.type}</div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
