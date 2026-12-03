import Link from "next/link";
import { Lock, Wallet, ArrowDownCircle, ArrowUpCircle } from "lucide-react";
import { buttonClasses } from "@/components/ui/button";
import { formatRupiah } from "@/lib/utils";
import { getT } from "@/lib/i18n/server";

// Kartu saldo (PRD 5.3): Saldo, Tersedia, Terkunci, tombol [Beli Kredit] [Cairkan Kredit].
// Desain sistem: nominal pakai font mono, satu tombol primary, tanpa gradien.
export function WalletCard({
  tersedia,
  terkunci,
  waitingCount,
}: {
  tersedia: number;
  terkunci: number;
  waitingCount: number;
}) {
  const t = getT();
  return (
    <div className="card bg-surface-raised p-5 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-ink-muted">
            <Wallet size={16} /> {t("wallet.balance")}
          </div>
          <div className="mt-1 font-mono text-[32px] font-bold leading-9 tracking-[-0.02em] text-ink">
            {formatRupiah(tersedia + terkunci)}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/wallet#beli" className={buttonClasses("default", "sm")}>
            <ArrowDownCircle size={16} /> {t("wallet.buy")}
          </Link>
          <Link href="/wallet#cairkan" className={buttonClasses("outline", "sm")}>
            <ArrowUpCircle size={16} /> {t("wallet.cash")}
          </Link>
        </div>
      </div>
      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-md bg-surface-sunken p-4">
          <div className="text-xs font-semibold text-ink-muted">{t("wallet.available")}</div>
          <div className="font-mono text-[22px] font-bold leading-7 text-ink">{formatRupiah(tersedia)}</div>
        </div>
        <div className="rounded-md bg-surface-sunken p-4">
          <div className="flex items-center gap-1 text-xs font-semibold text-ink-muted">
            <Lock size={12} /> {t("wallet.locked")}
          </div>
          <div className="font-mono text-[22px] font-bold leading-7 text-ink">{formatRupiah(terkunci)}</div>
          <div className="mt-0.5 text-xs text-ink-muted">{t("wallet.waiting", { n: waitingCount })}</div>
        </div>
      </div>
    </div>
  );
}
