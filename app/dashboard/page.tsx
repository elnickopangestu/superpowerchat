import Link from "next/link";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { WalletCard } from "@/components/WalletCard";
import { ChatCard, type SupportCardData } from "@/components/ChatCard";
import { formatLedgerAmount, cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

const TABS = [
  { key: "masuk", label: "Support Masuk" },
  { key: "terkirim", label: "Support Terkirim" },
  { key: "kredit", label: "Riwayat Kredit" },
];

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: { tab?: string };
}) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");

  const me = await db.user.findUnique({ where: { id: session.user.id } });
  if (!me) redirect("/login");

  const tab = TABS.some((t) => t.key === searchParams.tab) ? searchParams.tab! : "masuk";

  const [inboxRaw, sentRaw, ledgers] = await Promise.all([
    db.support.findMany({
      where: { receiverId: me.id, status: "WAITING" },
      orderBy: { createdAt: "desc" },
      include: {
        sender: { select: { username: true, name: true } },
        receiver: { select: { username: true, name: true } },
      },
      take: 100,
    }),
    db.support.findMany({
      where: { senderId: me.id },
      orderBy: { createdAt: "desc" },
      include: {
        sender: { select: { username: true, name: true } },
        receiver: { select: { username: true, name: true } },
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
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8">
      {/* Wallet Card paling atas */}
      <WalletCard tersedia={me.kreditTersedia} terkunci={me.kreditTerkunci} waitingCount={inbox.length} />

      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Halo, {me.name} 👋</h1>
        <p className="mt-1 text-sm text-slate-500">
          @{me.username} ·{" "}
          <Link href={`/support/${me.username}`} className="font-semibold text-primary hover:underline">
            Support Page kamu
          </Link>
        </p>
      </div>

      {/* Tab */}
      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => {
          const count = t.key === "masuk" ? inbox.length : t.key === "terkirim" ? sent.length : ledgers.length;
          return (
            <Link
              key={t.key}
              href={`/dashboard?tab=${t.key}`}
              className={cn("tab-link", tab === t.key && "tab-link-active")}
            >
              {t.label} <span className="opacity-70">({count})</span>
            </Link>
          );
        })}
      </div>

      {tab === "masuk" && (
        <div className="space-y-3">
          {inbox.length === 0 ? (
            <p className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              Tidak ada Support yang harus dibalas. Bagikan Support Page kamu untuk dapat Support! 🚀
            </p>
          ) : (
            inbox.map((s) => <ChatCard key={s.id} support={s} context="inbox" />)
          )}
        </div>
      )}

      {tab === "terkirim" && (
        <div className="space-y-3">
          {sent.length === 0 ? (
            <p className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              Belum ada Support terkirim. Cari Creator di Leaderboard dan kirim Support pertamamu!
            </p>
          ) : (
            sent.map((s) => <ChatCard key={s.id} support={s} context="sent" />)
          )}
        </div>
      )}

      {tab === "kredit" && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="border-b border-slate-100 bg-slate-50 px-4 py-3 text-xs font-bold uppercase tracking-wide text-slate-500">
            Riwayat Kredit (Ledger)
          </div>
          {ledgers.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-500">Belum ada transaksi Kredit.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {ledgers.map((l) => (
                <li key={l.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <div className={cn("text-sm font-semibold", l.amount >= 0 ? "text-emerald-700" : "text-red-600")}>
                      {formatLedgerAmount(l.amount)}
                    </div>
                    <div className="truncate text-sm text-slate-600">{l.description}</div>
                    <div className="text-xs text-slate-400">
                      {new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(l.createdAt)}
                    </div>
                  </div>
                  <div className="shrink-0 text-right text-xs text-slate-400">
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
