import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { WalletCard } from "@/components/WalletCard";
import { TopUpForm, WithdrawForm } from "./wallet-forms";
import { formatLedgerAmount, cn, formatTanggalWaktu } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function WalletPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");

  const me = await db.user.findUnique({ where: { id: session.user.id } });
  if (!me) redirect("/login");

  const [waitingCount, ledgers] = await Promise.all([
    db.support.count({ where: { senderId: me.id, status: "WAITING" } }),
    db.ledger.findMany({ where: { userId: me.id }, orderBy: { createdAt: "desc" }, take: 100 }),
  ]);

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8">
      <WalletCard tersedia={me.kreditTersedia} terkunci={me.kreditTerkunci} waitingCount={waitingCount} />

      <div className="grid gap-6 lg:grid-cols-2">
        <TopUpForm />
        <WithdrawForm tersedia={me.kreditTersedia} isVerified={me.kycStatus === "VERIFIED"} isPro={me.isPro} />
      </div>

      {/* Riwayat Ledger lengkap */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="border-b border-slate-100 bg-slate-50 px-4 py-3 text-xs font-bold uppercase tracking-wide text-slate-500">
          Riwayat Kredit Lengkap (Ledger)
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
                  <div className="text-xs text-slate-400">{formatTanggalWaktu(l.createdAt)}</div>
                </div>
                <div className="shrink-0 text-right text-xs text-slate-400">
                  <div>Saldo: {l.balanceAfter.toLocaleString("id-ID")}</div>
                  <div className="uppercase">{l.type}</div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
