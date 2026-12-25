import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { WalletCard } from "@/components/WalletCard";
import { TopUpForm, WithdrawForm } from "./wallet-forms";
import { formatLedgerAmount, cn, formatTanggalWaktu, ledgerText, formatRupiah } from "@/lib/utils";

import { payoutProvider, syncPayout } from "@/lib/payouts";
import { getSettings, withdrawFeeConfig } from "@/lib/settings";
import { gatewayEnabled, syncOrder } from "@/lib/payments";
import { CheckOrderButton } from "@/components/wallet-order-check";

export const dynamic = "force-dynamic";

export default async function WalletPage({ searchParams }: { searchParams: { order?: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");

  // Kembali dari halaman pembayaran: cek status order itu dulu supaya saldo langsung terbarui.
  if (searchParams.order) await syncOrder(session.user.id, searchParams.order).catch(() => null);

  const me0 = await db.user.findUnique({ where: { id: session.user.id } });
  if (!me0) redirect("/login");
  // Withdraw yang masih diproses: tanya Iris sekarang supaya status/saldo langsung terbarui.
  const provider = await payoutProvider();
  const payoutLive = provider !== "MOCK";
  if (payoutLive) {
    const open = await db.payout.findMany({ where: { userId: me0.id, status: "PROCESSING", irisRef: { not: null } }, take: 3, select: { id: true } });
    for (const p of open) await syncPayout(p.id, me0.id).catch(() => null);
  }
  const me = (await db.user.findUnique({ where: { id: session.user.id } }))!;

  const [waitingCount, ledgers, orders, payouts] = await Promise.all([
    db.support.count({ where: { senderId: me.id, status: "WAITING" } }),
    db.ledger.findMany({ where: { userId: me.id }, orderBy: { createdAt: "desc" }, take: 100 }),
    db.paymentOrder.findMany({ where: { userId: me.id }, orderBy: { createdAt: "desc" }, take: 5 }),
    db.payout.findMany({ where: { userId: me.id }, orderBy: { createdAt: "desc" }, take: 5 }),
  ]);
  const live = await gatewayEnabled();
  const cfg = await getSettings();
  const minTopup = cfg.minTopup;
  const bank = me.bankName && me.bankAccount ? { name: me.bankName, masked: `••••${me.bankAccount.slice(-4)}`, holder: me.bankHolder ?? "-" } : null;
  const PAYOUT_LABEL: Record<string, { text: string; cls: string }> = {
    REQUESTED: { text: "Diproses", cls: "bg-warning-soft text-warning" },
    PROCESSING: { text: "Diproses bank", cls: "bg-warning-soft text-warning" },
    UNKNOWN: { text: "Sedang dicek admin", cls: "bg-warning-soft text-warning" },
    COMPLETED: { text: "Berhasil", cls: "bg-success-soft text-success" },
    FAILED: { text: "Gagal, Kredit dikembalikan", cls: "bg-danger-soft text-danger" },
  };
  const ORDER_LABEL: Record<string, { text: string; cls: string }> = {
    PENDING: { text: "Menunggu pembayaran", cls: "bg-warning-soft text-warning" },
    PAID: { text: "Berhasil", cls: "bg-success-soft text-success" },
    FAILED: { text: "Gagal", cls: "bg-danger-soft text-danger" },
    EXPIRED: { text: "Kedaluwarsa", cls: "bg-surface-sunken text-ink-muted" },
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 md:px-6 py-8">
      <WalletCard tersedia={me.kreditTersedia} terkunci={me.kreditTerkunci} waitingCount={waitingCount} />

      <div className="grid gap-6 lg:grid-cols-2">
        <TopUpForm live={live} min={minTopup} />
        <WithdrawForm
          tersedia={me.kreditTersedia}
          isVerified={me.kycStatus === "VERIFIED"}
          isPro={me.isPro}
          minWithdraw={cfg.minWithdraw}
          feeConfig={withdrawFeeConfig(cfg, provider, me.isPro)}
          bank={bank}
          live={payoutLive}
        />
      </div>

      {orders.length > 0 && (
        <section className="card overflow-hidden" aria-label="Pembayaran Top Up terakhir">
          <div className="border-b border-border bg-surface-sunken px-4 py-3 text-xs font-bold uppercase tracking-wide text-ink-muted md:px-6">
            Pembayaran Top Up terakhir
          </div>
          <ul className="divide-y divide-border">
            {orders.map((o) => {
              const l = ORDER_LABEL[o.status] ?? ORDER_LABEL.PENDING;
              return (
                <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 md:px-6">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-ink">{formatRupiah(o.amount)}</div>
                    <div className="text-xs text-ink-muted">{formatTanggalWaktu(o.createdAt)}{o.method ? ` · ${o.method}` : ""}</div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={cn("rounded-full px-2.5 py-1 text-xs font-bold", l.cls)}>{l.text}</span>
                    {o.status === "PENDING" && o.redirectUrl && (
                      <a href={o.redirectUrl} className="flex h-11 items-center rounded-full border border-border-strong px-4 text-sm font-bold text-ink hover:bg-surface-sunken">
                        Lanjutkan bayar
                      </a>
                    )}
                    {o.status === "PENDING" && <CheckOrderButton orderId={o.id} />}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {payouts.length > 0 && (
        <section className="card overflow-hidden" aria-label="Withdraw terakhir">
          <div className="border-b border-border bg-surface-sunken px-4 py-3 text-xs font-bold uppercase tracking-wide text-ink-muted md:px-6">
            Withdraw terakhir
          </div>
          <ul className="divide-y divide-border">
            {payouts.map((p) => {
              const l = PAYOUT_LABEL[p.status] ?? PAYOUT_LABEL.PROCESSING;
              return (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 md:px-6">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-ink">{formatRupiah(p.net)}</div>
                    <div className="text-xs text-ink-muted">
                      {formatTanggalWaktu(p.createdAt)} · {p.bankName} ••••{p.bankAccount.slice(-4)}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={cn("rounded-full px-2.5 py-1 text-xs font-bold", l.cls)}>{l.text}</span>
                    {p.status === "PROCESSING" && <CheckOrderButton orderId={p.id} kind="payout" />}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* Riwayat Ledger lengkap */}
      <div className="overflow-hidden card">
        <div className="border-b border-border bg-surface-sunken px-4 md:px-6 py-3 text-xs font-bold uppercase tracking-wide text-ink-muted">
          Riwayat Kredit Lengkap (Ledger)
        </div>
        {ledgers.length === 0 ? (
          <p className="p-8 text-center text-sm text-ink-muted">Belum ada transaksi Kredit.</p>
        ) : (
          <ul className="divide-y divide-border">
            {ledgers.map((l) => (
              <li key={l.id} className="flex items-center justify-between gap-3 px-4 md:px-6 py-3">
                <div className="min-w-0">
                  <div className={cn("text-sm font-semibold", l.amount >= 0 ? "text-success" : "text-danger")}>
                    {formatLedgerAmount(l.amount)}
                  </div>
                  <div className="truncate text-sm text-ink-muted">{ledgerText(l.description)}</div>
                  <div className="text-xs text-ink-muted">{formatTanggalWaktu(l.createdAt)}</div>
                </div>
                <div className="shrink-0 text-right text-xs text-ink-muted">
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
